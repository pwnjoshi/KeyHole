import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAllCompactCircuitUnitTests } from '../test-contract.js';
import { fieldsToMaskVector } from '../shared/field-masks.js';
import {
  CompactPolicyMerkleTree,
  computeCompactAuditCommitmentHash,
  computeCompactDisclosureClaimHash,
  computeCompactPolicyLeafHash,
  createDeployedContractSession,
  deployKeyholeEnforcer,
  deriveCompactAgentId,
  deriveCompactNullifier,
  type PolicyLeafData
} from '../src/proof-helper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function randomHex32(): string {
  return `0x${crypto.randomBytes(32).toString('hex')}`;
}

async function runLiveDevnetE2E(): Promise<void> {
  const deploymentPath = path.resolve(__dirname, '..', 'deployment.devnet.json');
  assert.equal(
    fs.existsSync(deploymentPath),
    true,
    `Missing ${deploymentPath}. Run "npm run deploy:devnet --prefix contracts" first.`
  );

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, 'utf8')) as {
    networkId: string;
    contractAddress: string;
    deployTxId: string;
    blockHeight: number;
    policyRoot: string;
  };

  const networkId = process.env.MIDNIGHT_NETWORK_ID || deployment.networkId || 'undeployed';
  const nodeUrl = process.env.MIDNIGHT_NODE_URL || 'http://127.0.0.1:9944';
  const indexerUrl = process.env.MIDNIGHT_INDEXER_URL || 'http://127.0.0.1:8088/api/v4/graphql';
  const indexerWsUrl =
    process.env.MIDNIGHT_INDEXER_WS_URL ||
    `${indexerUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://').replace(/\/$/, '')}/ws`;
  const proofServerUrl = process.env.MIDNIGHT_PROOF_SERVER_URL || 'http://127.0.0.1:6300';
  const walletSeed =
    process.env.MIDNIGHT_WALLET_SEED ||
    '0000000000000000000000000000000000000000000000000000000000000001';

  console.log(`[e2e] Verifying deployed devnet contract at ${deployment.contractAddress}...`);
  const deployedSession = await createDeployedContractSession({
    contractAddress: deployment.contractAddress,
    networkId,
    nodeUrl,
    indexerUrl,
    indexerWsUrl,
    proofServerUrl,
    walletSeed
  });

  try {
    const liveState = await deployedSession.queryContractState();
    assert.equal(liveState.contractAddress, deployment.contractAddress);
    assert.equal(liveState.globalKillSwitch, false);
    assert.ok(liveState.policyRoot.startsWith('0x') && liveState.policyRoot.length === 66);
    assert.ok(liveState.zkVerifyingKeyHash && liveState.zkVerifyingKeyHash.startsWith('0x'));
    console.log('[e2e] Live deployment verified:', {
      contractAddress: liveState.contractAddress,
      policyRoot: liveState.policyRoot,
      currentEpoch: liveState.currentEpoch.toString(),
      zkVerifyingKeyHash: liveState.zkVerifyingKeyHash
    });
  } finally {
    await deployedSession.close();
  }

  console.log('[e2e] Running isolated live proof-server & devnet transaction lifecycle test...');
  const adminSecret = 'keyhole-v2-e2e-isolated-admin-secret';
  const isolated = await deployKeyholeEnforcer({
    networkId,
    nodeUrl,
    indexerUrl,
    indexerWsUrl,
    proofServerUrl,
    walletSeed,
    adminSecret
  });

  const tree = new CompactPolicyMerkleTree();
  try {
    const policyId = randomHex32();
    const connectorIdHash = randomHex32();
    const allowedMask = fieldsToMaskVector('gmail', ['sender']);
    const leaf: PolicyLeafData = {
      policyId,
      connectorIdHash,
      allowedMask,
      maxRecords: 5,
      minAllowedTimestamp: 1_700_000_000n,
      budgetCap: 100n,
      allowMutation: false
    };
    const leafHash = computeCompactPolicyLeafHash(leaf);

    const reg = await isolated.session.registerPolicy({ leaf, adminSecret });
    const leafIndex = tree.insert(leafHash);
    assert.equal(reg.leafIndex, leafIndex);
    assert.equal(reg.policyRoot, tree.getRoot(), 'Live on-chain root must match CompactPolicyMerkleTree');
    console.log('[e2e] registerPolicy confirmed:', { txId: reg.txId, blockHeight: reg.blockHeight });

    const agentSecret = randomHex32();
    const agentId = deriveCompactAgentId(agentSecret);
    const nonce = randomHex32();
    const nullifier = deriveCompactNullifier(agentSecret, policyId, nonce);
    const actionParamsHash = randomHex32();
    const merklePath = tree.getPath(leafIndex);

    const initialState = await isolated.session.queryContractState();
    const initialEpoch = initialState.currentEpoch;

    const auth = await isolated.session.authorizeAndConsumeAction({
      publicPolicyId: policyId,
      publicAgentId: agentId,
      publicNullifier: nullifier,
      publicActionCost: 25n,
      publicEpoch: initialEpoch,
      publicConnectorIdHash: connectorIdHash,
      leaf,
      merklePath,
      actionWitness: {
        agentSecret,
        nonce,
        requestedMask: allowedMask,
        requestedRecords: 2,
        oldestRecordTimestamp: 1_700_000_500n,
        actionCost: 25n,
        isMutation: false,
        actionParamsHash
      }
    });
    assert.ok(auth.txId.length > 0);
    assert.ok(auth.actionCommit.startsWith('0x') && auth.actionCommit.length === 66);
    console.log('[e2e] authorizeAndConsumeAction confirmed:', {
      txId: auth.txId,
      blockHeight: auth.blockHeight,
      actionCommit: auth.actionCommit
    });

    // Replay with identical nullifier must reject
    await assert.rejects(
      () =>
        isolated.session.authorizeAndConsumeAction({
          publicPolicyId: policyId,
          publicAgentId: agentId,
          publicNullifier: nullifier,
          publicActionCost: 5n,
          publicEpoch: initialEpoch,
          publicConnectorIdHash: connectorIdHash,
          leaf,
          merklePath,
          actionWitness: {
            agentSecret,
            nonce,
            requestedMask: allowedMask,
            requestedRecords: 1,
            oldestRecordTimestamp: 1_700_000_500n,
            actionCost: 5n,
            isMutation: false,
            actionParamsHash
          }
        }),
      /replay|nullifier|failed|assert|reject/i
    );

    const rawUpstreamHash = randomHex32();
    const redactedPayloadHash = randomHex32();
    const complianceTag = randomHex32();
    const auditorSalt = randomHex32();
    const auditWitness = {
      rawUpstreamHash,
      redactedPayloadHash,
      deliveredMask: allowedMask,
      deliveredRecords: 2,
      actualOldestRecordTimestamp: 1_700_000_500n,
      requestedMask: allowedMask,
      requestedRecords: 2,
      isMutation: false,
      actionParamsHash,
      complianceTag,
      auditorSalt
    };
    const disclosureClaim = computeCompactDisclosureClaimHash({
      nullifier,
      complianceTag,
      redactedPayloadHash
    });
    const auditCommitment = computeCompactAuditCommitmentHash(auditWitness);

    const audit = await isolated.session.recordSelectiveDisclosureAudit({
      publicNullifier: nullifier,
      publicDisclosureClaim: disclosureClaim,
      publicAuditCommitment: auditCommitment,
      leaf,
      auditWitness
    });
    assert.ok(audit.txId.length > 0);
    console.log('[e2e] recordSelectiveDisclosureAudit confirmed:', {
      txId: audit.txId,
      blockHeight: audit.blockHeight
    });

    const verified = await isolated.session.verifyDisclosureClaim({
      nullifier,
      expectedClaim: disclosureClaim
    });
    assert.equal(verified.verified, true);
    assert.equal(verified.onChainClaim, disclosureClaim);

    await isolated.session.tripKillSwitch(adminSecret);
    const trippedState = await isolated.session.queryContractState();
    assert.equal(trippedState.globalKillSwitch, true);

    await isolated.session.restoreKillSwitch(adminSecret);
    const restoredState = await isolated.session.queryContractState();
    assert.equal(restoredState.globalKillSwitch, false);

    const epochRes = await isolated.session.advanceEpoch(adminSecret);
    assert.equal(epochRes.currentEpoch, initialEpoch + 1n);

    console.log('[e2e] ALL live Midnight devnet ZK proof & ledger tests PASSED!');
  } finally {
    await isolated.session.close();
  }
}

async function main(): Promise<void> {
  await runAllCompactCircuitUnitTests();
  if (process.env.KEYHOLE_SKIP_DEVNET_E2E === '1') {
    console.log('[e2e] Skipping live devnet tests because KEYHOLE_SKIP_DEVNET_E2E=1');
    return;
  }
  await runLiveDevnetE2E();
}

main().catch((err) => {
  console.error('[circuits.test] FAILED:', err);
  process.exit(1);
});
