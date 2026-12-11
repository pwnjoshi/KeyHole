// test-e2e.mjs: Automated HTTP E2E suite for Keyhole Gateway v2
process.env.NODE_ENV = 'test';

import assert from 'node:assert/strict';

async function main() {
  const { createGatewayApp } = await import('./dist/index.js');
  const { validateConfig } = await import('./dist/config.js');
  const { sha256 } = await import('@noble/hashes/sha256');
  const crypto = await import('node:crypto');

  const adminSecret = 'b'.repeat(64);
  const jwtSecret = 'e2e-gateway-jwt-secret-key-at-least-32-chars';
  const contractAddress = '0200000000000000000000000000000000000000000000000000000000000001';

  // Use live Midnight endpoints if MIDNIGHT_LIVE_E2E=1, otherwise wire an in-memory contract harness
  const isLiveMidnight = process.env.MIDNIGHT_LIVE_E2E === '1';

  let transport;
  if (!isLiveMidnight) {
    // Minimal faithful transport over dist/proof-client.js helpers for E2E verification without Docker
    const pc = await import('./dist/proof-client.js');
    const policyTree = new pc.PolicyMerkleTree();
    let leafCount = 0;
    let blockHeight = 100;
    let epoch = 1n;
    let killSwitch = false;
    const usedNullifiers = new Set();
    const pendingActions = new Map();
    const disclosureClaims = new Map();
    let verifications = 0n;

    const nextTx = (tag) => {
      blockHeight++;
      return pc.toHex32(sha256(new TextEncoder().encode(`${tag}:${blockHeight}:${crypto.randomUUID()}`)));
    };

    transport = {
      contractAddress,
      networkId: 'undeployed',
      async healthCheck() {
        return { nodeOk: true, indexerOk: true, proofServerOk: true, contractFound: true, blockHeight };
      },
      async registerPolicy({ leaf }) {
        const leafHash = pc.computePolicyLeafHash(leaf);
        const leafIndex = leafCount++;
        policyTree.setLeaf(leafIndex, leafHash);
        return { leafHash, leafIndex, txId: nextTx('reg'), blockHeight, policyRoot: policyTree.getRoot() };
      },
      async authorizeAndConsumeAction(params) {
        if (killSwitch) throw new pc.MidnightPolicyRejectedError('Emergency kill switch active', 423);
        if (usedNullifiers.has(params.publicNullifier)) {
          throw new pc.MidnightPolicyRejectedError('Replay detected: nullifier already used', 403);
        }
        if (!pc.PolicyMerkleTree.verifyPath(params.merklePath, policyTree.getRoot())) {
          throw new pc.MidnightPolicyRejectedError('Invalid policy Merkle proof', 403);
        }
        for (let i = 0; i < 32; i++) {
          if (params.actionWitness.requestedMask[i] && !params.leaf.allowedMask[i]) {
            throw new pc.MidnightPolicyRejectedError('Scope violation', 403);
          }
        }
        usedNullifiers.add(params.publicNullifier);
        const leafHash = pc.computePolicyLeafHash(params.leaf);
        const actionCommit = pc.computeActionCommitHash({
          policyId: params.publicPolicyId,
          leafHash,
          requestedMask: params.actionWitness.requestedMask,
          requestedRecords: params.actionWitness.requestedRecords,
          isMutation: params.actionWitness.isMutation,
          actionParamsHash: params.actionWitness.actionParamsHash,
          nullifier: params.publicNullifier
        });
        pendingActions.set(params.publicNullifier, actionCommit);
        verifications++;
        return { actionCommit, txId: nextTx('auth'), blockHeight, contractAddress, epoch };
      },
      async recordSelectiveDisclosureAudit(params) {
        if (!pendingActions.has(params.publicNullifier)) {
          throw new pc.MidnightPolicyRejectedError('Missing pending action', 403);
        }
        disclosureClaims.set(params.publicNullifier, params.publicDisclosureClaim);
        return {
          txId: nextTx('audit'),
          blockHeight,
          contractAddress,
          disclosureClaim: params.publicDisclosureClaim,
          auditCommitment: params.publicAuditCommitment
        };
      },
      async tripKillSwitch() {
        killSwitch = true;
        return { txId: nextTx('trip'), blockHeight };
      },
      async restoreKillSwitch() {
        killSwitch = false;
        return { txId: nextTx('restore'), blockHeight };
      },
      async revokePolicy() {
        return { txId: nextTx('rev_pol'), blockHeight };
      },
      async revokeAgent() {
        return { txId: nextTx('rev_ag'), blockHeight };
      },
      async advanceEpoch() {
        epoch++;
        return { txId: nextTx('epoch'), blockHeight, currentEpoch: epoch };
      },
      async queryContractState() {
        return {
          contractAddress,
          networkId: 'undeployed',
          blockHeight,
          globalKillSwitch: killSwitch,
          currentEpoch: epoch,
          policyRoot: policyTree.getRoot(),
          verificationCounter: verifications,
          blockedOrRevokedCounter: 0n,
          revokedPolicies: [],
          revokedAgents: [],
          zkVerifyingKeyHash: '0x' + 'cd'.repeat(32)
        };
      },
      async verifyDisclosureClaim({ nullifier, expectedClaim }) {
        const onChainClaim = disclosureClaims.get(nullifier) || null;
        return {
          verified: Boolean(onChainClaim && onChainClaim === expectedClaim),
          onChainClaim,
          blockHeight,
          contractAddress
        };
      }
    };
  }

  const config = validateConfig(
    {
      ...process.env,
      NODE_ENV: 'production',
      JWT_SECRET: jwtSecret,
      MIDNIGHT_NODE_URL: process.env.MIDNIGHT_NODE_URL || 'http://127.0.0.1:9944',
      MIDNIGHT_INDEXER_URL: process.env.MIDNIGHT_INDEXER_URL || 'http://127.0.0.1:8088/api/v4/graphql',
      MIDNIGHT_PROOF_SERVER_URL: process.env.MIDNIGHT_PROOF_SERVER_URL || 'http://127.0.0.1:6300',
      MIDNIGHT_CONTRACT_ADDRESS: process.env.MIDNIGHT_CONTRACT_ADDRESS || contractAddress,
      MIDNIGHT_ADMIN_SECRET: process.env.MIDNIGHT_ADMIN_SECRET || adminSecret,
      SQLITE_DB_PATH: ':memory:'
    },
    { allowTestDefaults: false }
  );

  const ctx = createGatewayApp({
    config,
    transport,
    bootstrapUsers: [
      {
        id: 'usr_e2e_admin',
        email: 'admin@keyhole.sec',
        password: 'E2E-Admin-Password-2026!',
        name: 'E2E Admin',
        role: 'admin'
      }
    ]
  });
  await ctx.initializeMidnightAndPolicies();

  const server = ctx.app.listen(0, '127.0.0.1', async () => {
    const port = server.address().port;
    const BASE_URL = `http://127.0.0.1:${port}`;
    console.log(`Starting Keyhole v2 Automated E2E Test Suite (${BASE_URL})...\n`);

    let passed = 0;
    let failed = 0;

    async function runTest(name, fn) {
      try {
        process.stdout.write(`  > ${name}... `);
        await fn();
        console.log('PASS');
        passed++;
      } catch (e) {
        console.log(`FAIL: ${e.message}`);
        failed++;
      }
    }

    let adminToken = '';
    let sandboxToken = '';
    let lastProof = null;

    await runTest('Health check returns 200 with sqlite_enterprise registered', async () => {
      const res = await fetch(`${BASE_URL}/api/health`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.status, 'healthy');
      assert.ok(data.connectorsRegistered.includes('sqlite_enterprise'));
    });

    await runTest('Admin login works with scrypt password and rejects legacy midnight2026 bypass', async () => {
      const bad = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@keyhole.sec', password: 'midnight2026' })
      });
      assert.equal(bad.status, 401);

      const good = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@keyhole.sec', password: 'E2E-Admin-Password-2026!' })
      });
      assert.equal(good.status, 200);
      const data = await good.json();
      adminToken = data.token;
      assert.ok(adminToken);
    });

    await runTest('Sandbox session issues low-privilege JWT', async () => {
      const res = await fetch(`${BASE_URL}/api/auth/sandbox-session`, { method: 'POST' });
      assert.equal(res.status, 200);
      const data = await res.json();
      sandboxToken = data.token;
      assert.equal(data.user.role, 'sandbox_demo');
    });

    await runTest('Authenticated SQLite customer_accounts read settles Phase 2+4 with zero PII leak', async () => {
      const res = await fetch(`${BASE_URL}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'customer_tier', 'subscription_status', 'region'],
          params: { maxResults: 3 }
        })
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.dataSource, 'live_sqlite');
      assert.ok(data.data.length >= 2);
      assert.equal(data.proof.proverEngine, 'midnight-proof-server');
      for (const r of data.data) {
        assert.equal(r.salary, undefined);
        assert.equal(r.credit_card_hash, undefined);
      }
      lastProof = data.proof;
    });

    await runTest('Selective disclosure verification validates on-chain claim', async () => {
      const res = await fetch(`${BASE_URL}/api/audit/verify-disclosure`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nullifier: lastProof.nullifier,
          complianceTag: 'KEYHOLE_COMPLIANT:conn_sqlite_customers',
          redactedPayloadHash: lastProof.redactedPayloadHash
        })
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.verified, true);
      assert.equal(data.rawPayloadDisclosed, false);
    });

    await runTest('Authenticated SQLite expense_approvals mutation commits with auditTxId', async () => {
      const res = await fetch(`${BASE_URL}/api/mutate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_expenses',
          operation: 'approve_expense',
          payload: { vendor: 'AWS', subject: 'E2E Compute', amount_cents: 4250 }
        })
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.reconciliationStatus, 'SETTLED');
      assert.equal(data.data[0].tx_id, data.proof.auditTxId);
    });

    await runTest('Out-of-scope salary exfiltration blocked with 403', async () => {
      const res = await fetch(`${BASE_URL}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'salary']
        })
      });
      assert.equal(res.status, 403);
    });

    await runTest('Replay attack with reused nonce blocked with 403', async () => {
      const nonce = 'e2e-fixed-nonce-99';
      const r1 = await fetch(`${BASE_URL}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id'],
          nonce
        })
      });
      assert.equal(r1.status, 200);

      const r2 = await fetch(`${BASE_URL}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id'],
          nonce
        })
      });
      assert.equal(r2.status, 403);
    });

    await runTest('Admin kill switch blocks subsequent agent queries (423) until restored', async () => {
      const trip = await fetch(`${BASE_URL}/api/midnight/admin/kill-switch`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      assert.equal(trip.status, 200);

      const blocked = await fetch(`${BASE_URL}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id']
        })
      });
      assert.equal(blocked.status, 423);

      const restore = await fetch(`${BASE_URL}/api/midnight/admin/restore-kill-switch`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      assert.equal(restore.status, 200);
    });

    console.log(`\nE2E Results: ${passed} Passed, ${failed} Failed\n`);
    server.close();
    await ctx.close();
    process.exit(failed > 0 ? 1 : 0);
  });
}

main().catch((e) => {
  console.error('Fatal E2E test error:', e);
  process.exit(1);
});
