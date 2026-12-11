import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
import {
  CONNECTOR_FIELD_REGISTRIES,
  UnknownFieldError,
  computeFieldMaskVector,
  fieldMaskVectorToBigInt,
  fieldsToMaskBigInt,
  fieldsToMaskVector,
  isSubsetVector,
  maskVectorToBigInt
} from './shared/field-masks.js';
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
} from './src/proof-helper.js';

function randomHex32(): string {
  return `0x${crypto.randomBytes(32).toString('hex')}`;
}

function testFieldMaskRegistryAndSubsetRegression(): void {
  console.log('[unit] Testing field mask registry aliases & 3 <= 4 bitmask subset regression...');

  assert.equal(fieldsToMaskVector, computeFieldMaskVector);
  assert.equal(maskVectorToBigInt, fieldMaskVectorToBigInt);

  // Classic integer-comparison trap: allowed = ['sender'] -> bit 2 -> 0b0100 = 4n
  // requested = ['id', 'thread_id'] -> bits 0,1 -> 0b0011 = 3n
  // Integer compare 3 <= 4 wrongly passes, bitwise subset (3 & ~4) !== 0 MUST reject!
  const allowedVec = fieldsToMaskVector('gmail', ['sender']);
  const requestedVec = fieldsToMaskVector('gmail', ['id', 'thread_id']);
  const allowedInt = fieldsToMaskBigInt('gmail', ['sender']);
  const requestedInt = fieldsToMaskBigInt('gmail', ['id', 'thread_id']);

  assert.equal(allowedInt, 4n);
  assert.equal(requestedInt, 3n);
  assert.equal(isSubsetVector(requestedVec, allowedVec), false, '0b0011 MUST NOT be a subset of 0b0100');

  const validReqVec = fieldsToMaskVector('gmail', ['sender']);
  assert.equal(isSubsetVector(validReqVec, allowedVec), true);

  assert.throws(
    () => computeFieldMaskVector('gmail', ['nonexistent_field']),
    UnknownFieldError
  );
  assert.ok(CONNECTOR_FIELD_REGISTRIES.gmail);
  assert.ok(CONNECTOR_FIELD_REGISTRIES.sqlite_enterprise);
}

interface SimState {
  contract: Contract<KeyholePrivateState>;
  contractAddress: string;
  coinPublicKey: string;
  contractState: __compactRuntime.ContractState | __compactRuntime.ChargedState;
  privateState: KeyholePrivateState;
  slot: KeyholeWitnessSlot;
  tree: CompactPolicyMerkleTree;
}

async function createSimulator(adminSecret: string): Promise<SimState> {
  const slot: KeyholeWitnessSlot = {};
  const witnesses = createKeyholeWitnesses(slot);
  const contract = new Contract<KeyholePrivateState>(witnesses);
  const adminCommitment = hexToBytes32(computeCompactAdminCommitment(adminSecret));
  const coinPublicKey = '0'.repeat(64);
  const ctorCtx = __compactRuntime.createConstructorContext(
    { initialized: true },
    coinPublicKey
  );
  const initResult = await contract.initialState(ctorCtx, adminCommitment);
  return {
    contract,
    contractAddress: __compactRuntime.sampleContractAddress(),
    coinPublicKey,
    contractState: initResult.currentContractState,
    privateState: initResult.currentPrivateState,
    slot,
    tree: new CompactPolicyMerkleTree()
  };
}

function makeCallContext(sim: SimState, circuitId: string): __compactRuntime.CircuitContext<KeyholePrivateState> {
  return __compactRuntime.createCircuitContext({
    circuitId,
    contractAddress: sim.contractAddress,
    coinPublicKeyOrZswapState: sim.coinPublicKey,
    contractState: sim.contractState,
    privateState: sim.privateState
  });
}

function currentLedger(sim: SimState) {
  const stateVal =
    sim.contractState instanceof __compactRuntime.ContractState
      ? sim.contractState.data
      : sim.contractState;
  return ledger(stateVal);
}

async function invokeCircuit<T>(
  sim: SimState,
  circuitId: string,
  setup: () => void,
  fn: (
    ctx: __compactRuntime.CircuitContext<KeyholePrivateState>
  ) => Promise<__compactRuntime.CircuitResults<KeyholePrivateState, T>> | __compactRuntime.CircuitResults<KeyholePrivateState, T>
): Promise<T> {
  setup();
  try {
    const ctx = makeCallContext(sim, circuitId);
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

async function expectCircuitRejects(
  sim: SimState,
  circuitId: string,
  setup: () => void,
  fn: (ctx: __compactRuntime.CircuitContext<KeyholePrivateState>) => Promise<unknown> | unknown,
  label: string
): Promise<void> {
  const ctx = makeCallContext(sim, circuitId);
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

export async function runAllCompactCircuitUnitTests(): Promise<void> {
  testFieldMaskRegistryAndSubsetRegression();

  console.log('[unit] Testing all 5 security capabilities on compiled KeyholeEnforcer Compact circuits...');

  const adminSecret = 'super-strong-keyhole-admin-secret';
  const wrongAdminSecret = 'wrong-admin-secret';
  const sim = await createSimulator(adminSecret);

  // Policy: allow ONLY ['sender'] (0b0100 = 4n), max 5 records, min timestamp 1700000000, budget 100, read-only
  const policyId = randomHex32();
  const connectorIdHash = randomHex32();
  const leafData: PolicyLeafData = {
    policyId,
    connectorIdHash,
    allowedMask: fieldsToMaskVector('gmail', ['sender']),
    maxRecords: 5,
    minAllowedTimestamp: 1_700_000_000n,
    budgetCap: 100n,
    allowMutation: false
  };
  const compactLeaf = toCompactPolicyLeaf(leafData);
  const leafHashHex = computeCompactPolicyLeafHash(leafData);

  // Wrong admin secret rejected on register_policy
  await expectCircuitRejects(
    sim,
    'register_policy',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(wrongAdminSecret);
      sim.slot.policyLeaf = compactLeaf;
    },
    (ctx) => sim.contract.circuits.register_policy(ctx, compactLeaf),
    'wrong admin secret on register_policy'
  );

  // Valid policy registration
  const regLeafHashBytes = await invokeCircuit(
    sim,
    'register_policy',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
      sim.slot.policyLeaf = compactLeaf;
    },
    (ctx) => sim.contract.circuits.register_policy(ctx, compactLeaf)
  );
  assert.equal(
    `0x${Buffer.from(regLeafHashBytes).toString('hex')}`,
    leafHashHex,
    'computeCompactPolicyLeafHash MUST match register_policy return bit-for-bit'
  );
  const leafIndex = sim.tree.insert(leafHashHex);

  const onChainAfterReg = currentLedger(sim);
  assert.equal(
    onChainAfterReg.policy_tree.root().field,
    sim.tree.getRootBigInt(),
    'CompactPolicyMerkleTree root MUST match on-chain policy_tree.root() bit-for-bit'
  );

  const merklePath = sim.tree.getPath(leafIndex);
  assert.equal(onChainAfterReg.policy_tree.checkRoot(sim.tree.getRootDigest()), true);

  const agentSecret = randomHex32();
  const agentIdHex = deriveCompactAgentId(agentSecret);

  // Capability 1 regression: 3 <= 4 trap inside ZK circuit (allowed=['sender'], requested=['id','thread_id'])
  const trapNonce = randomHex32();
  const trapNullifier = deriveCompactNullifier(agentSecret, policyId, trapNonce);
  const trapActionParams = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: trapNonce,
        requestedMask: fieldsToMaskVector('gmail', ['id', 'thread_id']),
        requestedRecords: 2,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 10n,
        isMutation: false,
        actionParamsHash: trapActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(trapNullifier),
        10n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'bitmask 3 <= 4 subset violation inside circuit'
  );

  // Capability 1: Exceed max_records
  const recNonce = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: recNonce,
        requestedMask: fieldsToMaskVector('gmail', ['sender']),
        requestedRecords: 6,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 10n,
        isMutation: false,
        actionParamsHash: trapActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, recNonce)),
        10n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'requested_records > max_records'
  );

  // Capability 1: Timestamp below min_allowed_timestamp
  const tsNonce = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: tsNonce,
        requestedMask: fieldsToMaskVector('gmail', ['sender']),
        requestedRecords: 2,
        oldestRecordTimestamp: 1_699_999_999n,
        actionCost: 10n,
        isMutation: false,
        actionParamsHash: trapActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, tsNonce)),
        10n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'oldest_record_timestamp < min_allowed_timestamp'
  );

  // Capability 1: Mutation denied
  const mutNonce = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: mutNonce,
        requestedMask: fieldsToMaskVector('gmail', ['sender']),
        requestedRecords: 2,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 10n,
        isMutation: true,
        actionParamsHash: trapActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, mutNonce)),
        10n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'mutation when allow_mutation=false'
  );

  // Valid authorization (cost 60)
  const validNonce = randomHex32();
  const validNullifier = deriveCompactNullifier(agentSecret, policyId, validNonce);
  const validActionParams = randomHex32();
  const requestedMask = fieldsToMaskVector('gmail', ['sender']);

  const commitBytes = await invokeCircuit(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: validNonce,
        requestedMask,
        requestedRecords: 3,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 60n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(validNullifier),
        60n,
        1n,
        hexToBytes32(connectorIdHash)
      )
  );

  const expectedCommit = computeCompactActionCommitHash({
    policyId,
    leafHash: leafHashHex,
    requestedMask,
    requestedRecords: 3,
    isMutation: false,
    actionParamsHash: validActionParams,
    nullifier: validNullifier
  });
  assert.equal(
    `0x${Buffer.from(commitBytes).toString('hex')}`,
    expectedCommit,
    'computeCompactActionCommitHash MUST match circuit return bit-for-bit'
  );

  // Capability 2: Replay of same nullifier MUST reject
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: validNonce,
        requestedMask,
        requestedRecords: 3,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 10n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(validNullifier),
        10n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'nullifier replay protection'
  );

  // Capability 5: Phase 4 Selective Disclosure Audit + PolicyLeaf Tampering Rejection
  const rawUpstreamHash = randomHex32();
  const redactedPayloadHash = randomHex32();
  const complianceTag = randomHex32();
  const auditorSalt = randomHex32();

  const auditWitness = {
    rawUpstreamHash,
    redactedPayloadHash,
    deliveredMask: fieldsToMaskVector('gmail', ['sender']),
    deliveredRecords: 3,
    actualOldestRecordTimestamp: 1_700_000_500n,
    requestedMask,
    requestedRecords: 3,
    isMutation: false,
    actionParamsHash: validActionParams,
    complianceTag,
    auditorSalt
  };
  const disclosureClaim = computeCompactDisclosureClaimHash({
    nullifier: validNullifier,
    complianceTag,
    redactedPayloadHash
  });
  const auditCommitment = computeCompactAuditCommitmentHash(auditWitness);

  // Phase 4 Tampered PolicyLeaf (attacker widens allowedMask or maxRecords) MUST reject!
  const tamperedLeaf = toCompactPolicyLeaf({
    ...leafData,
    allowedMask: fieldsToMaskVector('gmail', ['id', 'sender', 'body']),
    maxRecords: 999
  });
  await expectCircuitRejects(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = tamperedLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(auditWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(validNullifier),
        hexToBytes32(disclosureClaim),
        hexToBytes32(auditCommitment)
      ),
    'Phase 4 PolicyLeaf tampering rejection'
  );

  // Phase 4 Overshared field delivery rejected
  const leakyAudit = {
    ...auditWitness,
    deliveredMask: fieldsToMaskVector('gmail', ['sender', 'body'])
  };
  await expectCircuitRejects(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(leakyAudit);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(validNullifier),
        hexToBytes32(disclosureClaim),
        hexToBytes32(computeCompactAuditCommitmentHash(leakyAudit))
      ),
    'Phase 4 delivered_mask exceeds allowed_mask'
  );

  // Valid Phase 4 Audit
  await invokeCircuit(
    sim,
    'record_selective_disclosure_audit',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.auditWitness = toCompactAuditWitness(auditWitness);
    },
    (ctx) =>
      sim.contract.circuits.record_selective_disclosure_audit(
        ctx,
        hexToBytes32(validNullifier),
        hexToBytes32(disclosureClaim),
        hexToBytes32(auditCommitment)
      )
  );
  const stateAfterAudit = currentLedger(sim);
  assert.equal(stateAfterAudit.disclosure_claims.member(hexToBytes32(validNullifier)), true);
  assert.equal(
    `0x${Buffer.from(stateAfterAudit.disclosure_claims.lookup(hexToBytes32(validNullifier))).toString('hex')}`,
    disclosureClaim
  );

  // Capability 3: Budget cap enforcement (60 spent out of 100 -> +41 fails, +40 succeeds)
  const overBudgetNonce = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: overBudgetNonce,
        requestedMask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 41n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, overBudgetNonce)),
        41n,
        1n,
        hexToBytes32(connectorIdHash)
      ),
    'budget cap exceeded (60 + 41 > 100)'
  );

  // Epoch advance resets budget!
  await invokeCircuit(
    sim,
    'advance_epoch',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
    },
    (ctx) => sim.contract.circuits.advance_epoch(ctx)
  );
  const stateEpoch2 = currentLedger(sim);
  assert.equal(stateEpoch2.current_epoch, 2n);

  const epoch2Nonce = randomHex32();
  await invokeCircuit(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: epoch2Nonce,
        requestedMask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 80n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, epoch2Nonce)),
        80n,
        2n,
        hexToBytes32(connectorIdHash)
      )
  );

  // Capability 4: Admin Kill-Switch & Policy/Agent Revocation
  await expectCircuitRejects(
    sim,
    'trip_kill_switch',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(wrongAdminSecret);
    },
    (ctx) => sim.contract.circuits.trip_kill_switch(ctx),
    'wrong admin secret on trip_kill_switch'
  );

  await invokeCircuit(
    sim,
    'trip_kill_switch',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
    },
    (ctx) => sim.contract.circuits.trip_kill_switch(ctx)
  );
  assert.equal(currentLedger(sim).global_kill_switch, true);

  const blockedNonce = randomHex32();
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: blockedNonce,
        requestedMask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 5n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, blockedNonce)),
        5n,
        2n,
        hexToBytes32(connectorIdHash)
      ),
    'global kill switch blocks authorization'
  );

  await invokeCircuit(
    sim,
    'restore_kill_switch',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
    },
    (ctx) => sim.contract.circuits.restore_kill_switch(ctx)
  );
  assert.equal(currentLedger(sim).global_kill_switch, false);

  // Revoke agent -> blocked
  await invokeCircuit(
    sim,
    'revoke_agent',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
    },
    (ctx) => sim.contract.circuits.revoke_agent(ctx, hexToBytes32(agentIdHex))
  );
  await expectCircuitRejects(
    sim,
    'authorize_and_consume_action',
    () => {
      sim.slot.policyLeaf = compactLeaf;
      sim.slot.merklePath = sim.tree.getCompactPath(leafIndex);
      sim.slot.actionWitness = toCompactActionRequestWitness({
        agentSecret,
        nonce: blockedNonce,
        requestedMask,
        requestedRecords: 1,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 5n,
        isMutation: false,
        actionParamsHash: validActionParams
      });
    },
    (ctx) =>
      sim.contract.circuits.authorize_and_consume_action(
        ctx,
        hexToBytes32(policyId),
        hexToBytes32(agentIdHex),
        hexToBytes32(deriveCompactNullifier(agentSecret, policyId, blockedNonce)),
        5n,
        2n,
        hexToBytes32(connectorIdHash)
      ),
    'revoked agent blocks authorization'
  );

  // Revoke policy -> recorded in revoked_policies
  await invokeCircuit(
    sim,
    'revoke_policy',
    () => {
      sim.slot.adminSecret = secretInputToBytes32(adminSecret);
    },
    (ctx) => sim.contract.circuits.revoke_policy(ctx, hexToBytes32(policyId))
  );
  assert.equal(
    currentLedger(sim).revoked_policies.member(hexToBytes32(policyId)),
    true
  );

  assert.ok(merklePath.path.length === 16);
  console.log('[unit] ALL Compact circuit & regression tests PASSED!');
}

const isDirectRun =
  process.argv[1]?.endsWith('test-contract.ts') || process.argv[1]?.endsWith('test-contract.js');
if (isDirectRun) {
  runAllCompactCircuitUnitTests().catch((err) => {
    console.error('[unit] FAILED:', err);
    process.exit(1);
  });
}
