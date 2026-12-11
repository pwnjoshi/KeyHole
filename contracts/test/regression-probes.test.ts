import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
import { fieldsToMaskVector } from '../shared/field-masks.js';
import {
  CompactPolicyMerkleTree,
  Contract,
  computeCompactActionCommitHash,
  computeCompactAdminCommitment,
  computeCompactAuditCommitmentHash,
  computeCompactDisclosureClaimHash,
  computeCompactPolicyLeafHash,
  createKeyholeWitnesses,
  deriveCompactAgentId,
  deriveCompactNullifier,
  hexToBytes32,
  ledger,
  secretInputToBytes32,
  toCompactActionRequestWitness,
  toCompactAuditWitness,
  toCompactPolicyLeaf,
  type KeyholePrivateState,
  type KeyholeWitnessSlot,
  type PolicyLeafData
} from '../src/proof-helper.js';

function randomHex32(): string {
  return `0x${crypto.randomBytes(32).toString('hex')}`;
}

async function createSim(adminSecret: string) {
  const slot: KeyholeWitnessSlot = {};
  const witnesses = createKeyholeWitnesses(slot);
  const contract = new Contract<KeyholePrivateState>(witnesses);
  const adminCommitment = hexToBytes32(computeCompactAdminCommitment(adminSecret));
  const coinPublicKey = '0'.repeat(64);
  const ctorCtx = __compactRuntime.createConstructorContext({ initialized: true }, coinPublicKey);
  const initResult = await contract.initialState(ctorCtx, adminCommitment);
  return {
    contract,
    contractAddress: __compactRuntime.sampleContractAddress(),
    coinPublicKey,
    contractState: initResult.currentContractState as __compactRuntime.ContractState | __compactRuntime.ChargedState,
    privateState: initResult.currentPrivateState,
    slot,
    tree: new CompactPolicyMerkleTree()
  };
}

type Sim = Awaited<ReturnType<typeof createSim>>;

function currentLedger(sim: Sim) {
  const stateVal =
    sim.contractState instanceof __compactRuntime.ContractState
      ? sim.contractState.data
      : sim.contractState;
  return ledger(stateVal);
}

async function invoke<T>(
  sim: Sim,
  circuitId: string,
  setup: () => void,
  fn: (
    ctx: __compactRuntime.CircuitContext<KeyholePrivateState>
  ) => Promise<__compactRuntime.CircuitResults<KeyholePrivateState, T>> | __compactRuntime.CircuitResults<KeyholePrivateState, T>
): Promise<T> {
  setup();
  try {
    const ctx = __compactRuntime.createCircuitContext({
      circuitId,
      contractAddress: sim.contractAddress,
      coinPublicKeyOrZswapState: sim.coinPublicKey,
      contractState: sim.contractState,
      privateState: sim.privateState
    });
    const res = await fn(ctx);
    sim.contractState = res.context.callContext.currentQueryContext.state;
    sim.privateState = res.context.callContext.currentPrivateState;
    return res.result;
  } finally {
    sim.slot.adminSecret = undefined;
    sim.slot.policyLeaf = undefined;
    sim.slot.merklePath = undefined;
    sim.slot.actionWitness = undefined;
    sim.slot.auditWitness = undefined;
  }
}

async function expectReject(
  sim: Sim,
  circuitId: string,
  setup: () => void,
  fn: (ctx: __compactRuntime.CircuitContext<KeyholePrivateState>) => unknown,
  label: string
) {
  const ctx = __compactRuntime.createCircuitContext({
    circuitId,
    contractAddress: sim.contractAddress,
    coinPublicKeyOrZswapState: sim.coinPublicKey,
    contractState: sim.contractState,
    privateState: sim.privateState
  });
  let threw = false;
  try {
    setup();
    await fn(ctx);
  } catch {
    threw = true;
  } finally {
    sim.slot.adminSecret = undefined;
    sim.slot.policyLeaf = undefined;
    sim.slot.merklePath = undefined;
    sim.slot.actionWitness = undefined;
    sim.slot.auditWitness = undefined;
  }
  assert.equal(threw, true, `Expected circuit rejection for: ${label}`);
}

async function runRegressionProbes() {
  const adminSecret = 'probe-admin-secret-32-chars-minimum-xyz';
  const wrongAdmin = 'wrong-admin-secret-32-chars-minimum-xyz';
  const sim = await createSim(adminSecret);

  // 1. Admin commitment parity check
  const initLedger = currentLedger(sim);
  assert.equal(
    `0x${Buffer.from(initLedger.admin_commitment).toString('hex')}`,
    computeCompactAdminCommitment(adminSecret),
    'admin_commitment parity'
  );

  // 2. Multi-leaf Merkle tree parity across indices 0..10
  console.log('[probe] Testing CompactPolicyMerkleTree parity across 11 leaf insertions (0..10)...');
  const leaves: Array<{ leafData: PolicyLeafData; compactLeaf: any; leafHash: string; index: number }> = [];
  for (let i = 0; i <= 10; i++) {
    const allowedMask = new Array<boolean>(32).fill(false);
    allowedMask[2] = true; // sender
    allowedMask[4] = true; // subject
    if (i === 5) {
      allowedMask[31] = true;
    }
    const leafData: PolicyLeafData = {
      policyId: randomHex32(),
      connectorIdHash: randomHex32(),
      allowedMask,
      maxRecords: 5,
      minAllowedTimestamp: 1_700_000_000n,
      budgetCap: 50n,
      allowMutation: false
    };
    const compactLeaf = toCompactPolicyLeaf(leafData);
    const leafHash = computeCompactPolicyLeafHash(leafData);
    const retBytes = await invoke(
      sim,
      'register_policy',
      () => {
        sim.slot.adminSecret = secretInputToBytes32(adminSecret);
        sim.slot.policyLeaf = compactLeaf;
      },
      (ctx) => sim.contract.circuits.register_policy(ctx, compactLeaf)
    );
    assert.equal(`0x${Buffer.from(retBytes).toString('hex')}`, leafHash, `leafHash parity at index ${i}`);
    const idx = sim.tree.insert(leafHash);
    assert.equal(idx, i);
    const onChain = currentLedger(sim);
    assert.equal(
      onChain.policy_tree.root().field,
      sim.tree.getRootBigInt(),
      `Merkle root parity at insertion index ${i}`
    );
    leaves.push({ leafData, compactLeaf, leafHash, index: idx });
  }

  // Verify authorize_and_consume_action succeeds for leaves at indices 0, 1, 2, 5, 10
  const agentSecret = randomHex32();
  const agentId = deriveCompactAgentId(agentSecret);
  for (const targetIdx of [0, 1, 2, 5, 10]) {
    const entry = leaves[targetIdx];
    const nonce = randomHex32();
    const nullifier = deriveCompactNullifier(agentSecret, entry.leafData.policyId, nonce);
    const paramsHash = randomHex32();
    const reqMask = fieldsToMaskVector('gmail', ['sender']);
    const commitBytes = await invoke(
      sim,
      'authorize_and_consume_action',
      () => {
        sim.slot.policyLeaf = entry.compactLeaf;
        sim.slot.merklePath = sim.tree.getCompactPath(targetIdx);
        sim.slot.actionWitness = toCompactActionRequestWitness({
          agentSecret,
          nonce,
          requestedMask: reqMask,
          requestedRecords: 2,
          oldestRecordTimestamp: 1_700_000_100n,
          actionCost: 10n,
          isMutation: false,
          actionParamsHash: paramsHash
        });
      },
      (ctx) =>
        sim.contract.circuits.authorize_and_consume_action(
          ctx,
          hexToBytes32(entry.leafData.policyId),
          hexToBytes32(agentId),
          hexToBytes32(nullifier),
          10n,
          1n,
          hexToBytes32(entry.leafData.connectorIdHash)
        )
    );
    const expectedCommit = computeCompactActionCommitHash({
      policyId: entry.leafData.policyId,
      leafHash: entry.leafHash,
      requestedMask: reqMask,
      requestedRecords: 2,
      isMutation: false,
      actionParamsHash: paramsHash,
      nullifier
    });
    assert.equal(`0x${Buffer.from(commitBytes).toString('hex')}`, expectedCommit, `ActionCommit parity at leaf ${targetIdx}`);
    assert.equal(currentLedger(sim).used_nullifiers.member(hexToBytes32(nullifier)), true, `Nullifier stored on-chain at leaf ${targetIdx}`);
  }
  console.log('[probe] Multi-leaf Merkle root & circuit verification (indices 0,1,2,5,10): PASS');

  // 3. Explicit 3 <= 4 & bit-31 subset regressions
  console.log('[probe] Testing 3<=4 and bit-31 subset regressions...');
  const narrowLeafData: PolicyLeafData = {
    policyId: randomHex32(),
    connectorIdHash: randomHex32(),
    allowedMask: [false, false, true, ...new Array(29).fill(false)],
    maxRecords: 5,
    minAllowedTimestamp: 1_700_000_000n,
    budgetCap: 50n,
    allowMutation: false
  };
  const narrowLeaf = toCompactPolicyLeaf(narrowLeafData);
  const narrowHash = computeCompactPolicyLeafHash(narrowLeafData);
  await invoke(
    sim,
    'register_policy',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
      sim.slot.policyLeaf = narrowLeaf;
    },
    (ctx) => sim.contract.circuits.register_policy(ctx, narrowLeaf)
  );
  const narrowIdx = sim.tree.insert(narrowHash);

  const trapNonce = randomHex32();
  await expectReject(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = narrowLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(narrowIdx);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: trapNonce,
        requestedMask: [true, true, false, ...new Array(29).fill(false)],
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_100n,
        actionCost: 1n,
        isMutation: false,
        actionParamsHash: randomHex32()
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(narrowLeafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(deriveCompactNullifier(agentSecret, narrowLeafData.policyId, trapNonce)),
        1n,
        1n,
        hexToBytes32(narrowLeafData.connectorIdHash)
      ),
    '3<=4 bitmask bypass'
  );

  const bit31Mask = new Array(32).fill(false);
  bit31Mask[31] = true;
  const b31Nonce = randomHex32();
  await expectReject(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = narrowLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(narrowIdx);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: b31Nonce,
        requestedMask: bit31Mask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_100n,
        actionCost: 1n,
        isMutation: false,
        actionParamsHash: randomHex32()
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(narrowLeafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(deriveCompactNullifier(agentSecret, narrowLeafData.policyId, b31Nonce)),
        1n,
        1n,
        hexToBytes32(narrowLeafData.connectorIdHash)
      ),
    'bit 31 violation'
  );
  console.log('[probe] 3<=4 and bit-31 regressions: PASS');

  // 4. Phase 4 record_selective_disclosure_audit comprehensive tamper & double-audit probes
  console.log('[probe] Testing Phase 4 audit witness tampering, recency, delivered-vs-requested, and double-audit replay...');
  const p0 = leaves[0];
  const p0Nonce = randomHex32();
  const p0Nullifier = deriveCompactNullifier(agentSecret, p0.leafData.policyId, p0Nonce);
  const p0Params = randomHex32();
  const p0ReqMask = fieldsToMaskVector('gmail', ['sender']);

  await invoke(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(0);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: p0Nonce,
        requestedMask: p0ReqMask,
        requestedRecords: 2,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 15n,
        isMutation: false,
        actionParamsHash: p0Params
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(p0.leafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(p0Nullifier),
        15n,
        1n,
        hexToBytes32(p0.leafData.connectorIdHash)
      )
  );

  const validAuditWitness = {
    rawUpstreamHash: randomHex32(),
    redactedPayloadHash: randomHex32(),
    deliveredMask: fieldsToMaskVector('gmail', ['sender']),
    deliveredRecords: 2,
    actualOldestRecordTimestamp: 1_700_000_500n,
    requestedMask: p0ReqMask,
    requestedRecords: 2,
    isMutation: false,
    actionParamsHash: p0Params,
    complianceTag: randomHex32(),
    auditorSalt: randomHex32()
  };
  const validClaim = computeCompactDisclosureClaimHash({
    nullifier: p0Nullifier,
    complianceTag: validAuditWitness.complianceTag,
    redactedPayloadHash: validAuditWitness.redactedPayloadHash
  });
  const validAuditCommit = computeCompactAuditCommitmentHash(validAuditWitness);

  const tamperedReqMaskWitness = {
    ...validAuditWitness,
    requestedMask: fieldsToMaskVector('gmail', ['sender', 'subject'])
  };
  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(tamperedReqMaskWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(computeCompactAuditCommitmentHash(tamperedReqMaskWitness))
      ),
    'tampered requested_mask in Phase 4'
  );

  const unrequestedDeliveredWitness = {
    ...validAuditWitness,
    deliveredMask: fieldsToMaskVector('gmail', ['sender', 'subject'])
  };
  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(unrequestedDeliveredWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(computeCompactAuditCommitmentHash(unrequestedDeliveredWitness))
      ),
    'delivered field not requested in Phase 2'
  );

  const stalePostFetchWitness = {
    ...validAuditWitness,
    actualOldestRecordTimestamp: 1_699_999_999n
  };
  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(stalePostFetchWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(computeCompactAuditCommitmentHash(stalePostFetchWitness))
      ),
    'stale actual_oldest_record_timestamp in Phase 4'
  );

  const excessRecordsWitness = {
    ...validAuditWitness,
    deliveredRecords: 3
  };
  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(excessRecordsWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(computeCompactAuditCommitmentHash(excessRecordsWitness))
      ),
    'delivered_records > requested_records in Phase 4'
  );

  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(validAuditWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(randomHex32()),
        hexToBytes32(validClaim),
        hexToBytes32(validAuditCommit)
      ),
    'unknown nullifier in Phase 4'
  );

  await invoke(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(validAuditWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(validAuditCommit)
      )
  );
  const ledgerAfterAudit = currentLedger(sim);
  assert.equal(
    `0x${Buffer.from(ledgerAfterAudit.audit_commitments.lookup(hexToBytes32(p0Nullifier))).toString('hex')}`,
    validAuditCommit,
    'audit_commitments parity'
  );
  assert.equal(
    `0x${Buffer.from(ledgerAfterAudit.disclosure_claims.lookup(hexToBytes32(p0Nullifier))).toString('hex')}`,
    validClaim,
    'disclosure_claims parity'
  );

  await expectReject(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(validAuditWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(p0Nullifier),
        hexToBytes32(validClaim),
        hexToBytes32(validAuditCommit)
      ),
    'double-audit replay'
  );
  console.log('[probe] Phase 4 audit resistance & double-audit replay: PASS');

  // 5. Non-admin caller rejection on ALL 6 admin circuits + revoke_policy enforcement + exact budget boundary
  console.log('[probe] Testing non-admin rejection on all 6 admin circuits + revoke_policy + exact budget boundary...');
  await expectReject(
    sim,
    'register_policy',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(wrongAdmin);
      sim.slot.policyLeaf = p0.compactLeaf;
    },
    (ctx) => sim.contract.circuits.register_policy(ctx, p0.compactLeaf),
    'non-admin register_policy'
  );
  await expectReject(
    sim,
    'trip_kill_switch',
    () => { sim.slot.adminSecret = secretInputToBytes32(wrongAdmin); },
    (ctx) => sim.contract.circuits.trip_kill_switch(ctx),
    'non-admin trip_kill_switch'
  );
  await expectReject(
    sim,
    'restore_kill_switch',
    () => { sim.slot.adminSecret = secretInputToBytes32(wrongAdmin); },
    (ctx) => sim.contract.circuits.restore_kill_switch(ctx),
    'non-admin restore_kill_switch'
  );
  await expectReject(
    sim,
    'revoke_policy',
    () => { sim.slot.adminSecret = secretInputToBytes32(wrongAdmin); },
    (ctx) => sim.contract.circuits.revoke_policy(ctx, hexToBytes32(p0.leafData.policyId)),
    'non-admin revoke_policy'
  );
  await expectReject(
    sim,
    'revoke_agent',
    () => { sim.slot.adminSecret = secretInputToBytes32(wrongAdmin); },
    (ctx) => sim.contract.circuits.revoke_agent(ctx, hexToBytes32(agentId)),
    'non-admin revoke_agent'
  );
  await expectReject(
    sim,
    'advance_epoch',
    () => { sim.slot.adminSecret = secretInputToBytes32(wrongAdmin); },
    (ctx) => sim.contract.circuits.advance_epoch(ctx),
    'non-admin advance_epoch'
  );

  await invoke(
    sim,
    'revoke_policy',
    () => { sim.slot.adminSecret = secretInputToBytes32(adminSecret); },
    (ctx) => sim.contract.circuits.revoke_policy(ctx, hexToBytes32(p0.leafData.policyId))
  );
  const revNonce = randomHex32();
  await expectReject(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = p0.compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(0);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: revNonce,
        requestedMask: p0ReqMask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 1n,
        isMutation: false,
        actionParamsHash: randomHex32()
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(p0.leafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(deriveCompactNullifier(agentSecret, p0.leafData.policyId, revNonce)),
        1n,
        1n,
        hexToBytes32(p0.leafData.connectorIdHash)
      ),
    'authorize after revoke_policy'
  );

  const p1 = leaves[1];
  const exactNonce = randomHex32();
  await invoke(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = p1.compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(1);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: exactNonce,
        requestedMask: fieldsToMaskVector('gmail', ['sender']),
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 40n,
        isMutation: false,
        actionParamsHash: randomHex32()
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(p1.leafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(deriveCompactNullifier(agentSecret, p1.leafData.policyId, exactNonce)),
        40n,
        1n,
        hexToBytes32(p1.leafData.connectorIdHash)
      )
  );
  const overNonce = randomHex32();
  await expectReject(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = p1.compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(1);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: overNonce,
        requestedMask: fieldsToMaskVector('gmail', ['sender']),
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 1n,
        isMutation: false,
        actionParamsHash: randomHex32()
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(p1.leafData.policyId),
        hexToBytes32(agentId),
        hexToBytes32(deriveCompactNullifier(agentSecret, p1.leafData.policyId, overNonce)),
        1n,
        1n,
        hexToBytes32(p1.leafData.connectorIdHash)
      ),
    'budget boundary 50+1 > 50'
  );

  console.log('[probe] ALL Compact circuit & cryptography differential regression probes PASSED!');
}

runRegressionProbes().catch((err) => {
  console.error('[probe] FAILED:', err);
  process.exit(1);
});
