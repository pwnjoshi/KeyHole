import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';

import { validateConfig, ConfigValidationError } from '../src/config.js';
import { createGatewayApp } from '../src/index.js';
import { InProcessMidnightTestTransport } from './test-midnight-transport.js';
import { PolicyMerkleTree } from '../src/proof-client.js';

async function runGatewayRegressionProbes() {
  const adminSecret = 'c'.repeat(64);
  const jwtSecret = 'probe-jwt-secret-key-at-least-32-characters-long';

  // 1. validateConfig fail-closed probes
  console.log('[gw-probe] Testing validateConfig fail-closed...');
  assert.throws(() => validateConfig({}, { allowTestDefaults: false }), ConfigValidationError);
  assert.throws(
    () =>
      validateConfig(
        {
          NODE_ENV: 'production',
          JWT_SECRET: 'short',
          MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
          MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
          MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
          MIDNIGHT_CONTRACT_ADDRESS: '0200000000000000000000000000000000000000000000000000000000000001',
          MIDNIGHT_ADMIN_SECRET: adminSecret
        },
        { allowTestDefaults: false }
      ),
    ConfigValidationError
  );
  assert.throws(
    () =>
      validateConfig(
        {
          NODE_ENV: 'production',
          JWT_SECRET: jwtSecret,
          MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
          MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
          MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
          MIDNIGHT_CONTRACT_ADDRESS: 'dummy',
          MIDNIGHT_ADMIN_SECRET: adminSecret
        },
        { allowTestDefaults: false }
      ),
    ConfigValidationError
  );
  assert.throws(
    () =>
      validateConfig(
        {
          NODE_ENV: 'production',
          JWT_SECRET: jwtSecret,
          MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
          MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
          MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
          MIDNIGHT_CONTRACT_ADDRESS: '0200000000000000000000000000000000000000000000000000000000000001',
          MIDNIGHT_ADMIN_SECRET: 'midnight2026'
        },
        { allowTestDefaults: false }
      ),
    ConfigValidationError
  );
  console.log('[gw-probe] validateConfig fail-closed: PASS');

  // 2. PolicyMerkleTree path verification across 6 leaves
  console.log('[gw-probe] Testing PolicyMerkleTree path verification for indices 0..5...');
  const tree = new PolicyMerkleTree();
  for (let i = 0; i < 6; i++) {
    tree.setLeaf(i, '0x' + (i + 1).toString(16).padStart(64, '0'));
  }
  const root = tree.getRoot();
  for (let i = 0; i < 6; i++) {
    assert.equal(PolicyMerkleTree.verifyPath(tree.getPath(i), root), true, `verifyPath index ${i}`);
  }
  console.log('[gw-probe] PolicyMerkleTree multi-leaf verifyPath: PASS');

  // 3. Gateway Restart against same SQLite DB file + Divergent Root Fail-Closed
  console.log('[gw-probe] Testing createGatewayApp restart & divergent policyRoot fail-closed...');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhole-gw-probe-'));
  const dbPath = path.join(tmpDir, 'keyhole.db');
  const transport = new InProcessMidnightTestTransport(adminSecret);
  const makeConfig = (overrideContract?: string) =>
    validateConfig(
      {
        NODE_ENV: 'production',
        JWT_SECRET: jwtSecret,
        MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
        MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
        MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
        MIDNIGHT_CONTRACT_ADDRESS: overrideContract || transport.contractAddress,
        MIDNIGHT_ADMIN_SECRET: adminSecret,
        SQLITE_DB_PATH: dbPath,
        MIDNIGHT_TX_QUEUE_TIMEOUT_MS: '5000'
      },
      { allowTestDefaults: false }
    );

  try {
    const ctx1 = createGatewayApp({
      config: makeConfig(),
      transport,
      bootstrapUsers: [
        {
          id: 'usr_admin',
          email: 'admin@probe.local',
          password: 'SuperStrongAdminPassword#123',
          name: 'Admin',
          role: 'admin'
        },
        {
          id: 'usr_agent',
          email: 'agent@probe.local',
          password: 'SuperStrongAgentPassword#123',
          name: 'Agent',
          role: 'agent'
        }
      ]
    });
    await ctx1.initializeMidnightAndPolicies();
    const root1 = ctx1.policyStore.getMerkleRoot();
    await ctx1.close();

    // Restart with SAME DB and SAME transport -> must reconstruct identical root
    const ctx2 = createGatewayApp({ config: makeConfig(), transport });
    await ctx2.initializeMidnightAndPolicies();
    assert.equal(
      ctx2.policyStore.getMerkleRoot(),
      root1,
      'Restarted gateway must reconstruct identical Merkle root'
    );

    // Divergent on-chain policyRoot -> initializeMidnightAndPolicies MUST fail closed!
    const freshTransport = new InProcessMidnightTestTransport(adminSecret);
    const ctxDivergent = createGatewayApp({ config: makeConfig(), transport: freshTransport });
    await assert.rejects(
      () => ctxDivergent.initializeMidnightAndPolicies(),
      /diverges from on-chain policy_tree root/i
    );
    await ctxDivergent.close();

    // 4. HTTP Auth / RBAC / Concurrency / Rollback / Alias probes on ctx2
    const server = await new Promise<http.Server>((resolve) => {
      const s = ctx2.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      // 4a. Unauthenticated rejections (401) across ALL protected endpoints
      const unauthRoutes: Array<[string, string, unknown?]> = [
        ['POST', '/api/query', {}],
        ['POST', '/api/mutate', {}],
        ['POST', '/api/action', {}],
        ['POST', '/api/agent/run', {}],
        ['POST', '/api/policies', {}],
        ['DELETE', '/api/policies/conn_sqlite_customers'],
        ['DELETE', '/api/events'],
        ['POST', '/api/midnight/admin/kill-switch'],
        ['POST', '/api/midnight/admin/restore-kill-switch'],
        ['POST', '/api/midnight/admin/revoke-policy', {}],
        ['POST', '/api/midnight/admin/revoke-agent', {}],
        ['POST', '/api/midnight/admin/advance-epoch'],
        ['POST', '/api/audit/verify-disclosure', {}]
      ];
      for (const [method, endpoint, body] of unauthRoutes) {
        const res = await fetch(`${baseUrl}${endpoint}`, {
          method,
          headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
          body: body !== undefined ? JSON.stringify(body) : undefined
        });
        assert.equal(res.status, 401, `Expected 401 for unauth ${method} ${endpoint}, got ${res.status}`);
      }

      const agentLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'agent@probe.local', password: 'SuperStrongAgentPassword#123' })
      });
      assert.equal(agentLogin.status, 200);
      const { token: agentToken } = (await agentLogin.json()) as any;

      const sbxRes = await fetch(`${baseUrl}/api/auth/sandbox-session`, { method: 'POST' });
      assert.equal(sbxRes.status, 200);
      const { token: sandboxToken } = (await sbxRes.json()) as any;

      // 4b. RBAC: Both agent and sandbox_demo MUST get 403 on ALL admin endpoints
      const adminOnlyRoutes: Array<[string, string, unknown?]> = [
        ['POST', '/api/policies', { id: 'p_x', name: 'X', connectorId: 'gmail', allowedFields: ['sender'] }],
        ['DELETE', '/api/policies/conn_sqlite_customers'],
        ['DELETE', '/api/events'],
        ['POST', '/api/midnight/admin/kill-switch'],
        ['POST', '/api/midnight/admin/restore-kill-switch'],
        ['POST', '/api/midnight/admin/revoke-policy', { policyId: 'conn_sqlite_customers' }],
        ['POST', '/api/midnight/admin/revoke-agent', { agentId: '0x' + '11'.repeat(32) }],
        ['POST', '/api/midnight/admin/advance-epoch']
      ];
      for (const [roleName, tok] of [['agent', agentToken], ['sandbox_demo', sandboxToken]] as const) {
        for (const [method, endpoint, body] of adminOnlyRoutes) {
          const res = await fetch(`${baseUrl}${endpoint}`, {
            method,
            headers: {
              Authorization: `Bearer ${tok}`,
              ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
            },
            body: body !== undefined ? JSON.stringify(body) : undefined
          });
          assert.equal(
            res.status,
            403,
            `Expected 403 for ${roleName} on ${method} ${endpoint}, got ${res.status}`
          );
        }
      }
      console.log('[gw-probe] Auth 401 & RBAC 403 across all protected/admin endpoints: PASS');

      // 4c. Concurrency probe: 10 concurrent queries via HTTP -> maxConcurrentCalls === 1
      transport.maxConcurrentCalls = 0;
      transport.faults.txDelayMs = 15;
      const concurrentResponses = await Promise.all(
        Array.from({ length: 10 }, () =>
          fetch(`${baseUrl}/api/query`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${agentToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              connectionId: 'conn_sqlite_customers',
              requestedFields: ['row_id', 'customer_tier'],
              params: { maxResults: 2 }
            })
          })
        )
      );
      for (const r of concurrentResponses) {
        assert.equal(r.status, 200, `Concurrent query failed with ${r.status}`);
      }
      assert.equal(
        transport.maxConcurrentCalls,
        1,
        '10 concurrent HTTP queries must serialize to maxConcurrentCalls=1'
      );
      console.log('[gw-probe] 10 concurrent HTTP queries serialization (maxConcurrent=1): PASS');

      // 4d. Queue saturation -> HTTP 503
      const tightTransport = new InProcessMidnightTestTransport(adminSecret);
      tightTransport.faults.txDelayMs = 150;
      const ctxTight = createGatewayApp({
        config: validateConfig(
          {
            NODE_ENV: 'production',
            JWT_SECRET: jwtSecret,
            MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
            MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
            MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
            MIDNIGHT_CONTRACT_ADDRESS: tightTransport.contractAddress,
            MIDNIGHT_ADMIN_SECRET: adminSecret,
            SQLITE_DB_PATH: ':memory:',
            MIDNIGHT_TX_QUEUE_TIMEOUT_MS: '30'
          },
          { allowTestDefaults: false }
        ),
        transport: tightTransport
      });
      await ctxTight.initializeMidnightAndPolicies();
      const tightServer = await new Promise<http.Server>((resolve) => {
        const s = ctxTight.app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const tightUrl = `http://127.0.0.1:${(tightServer.address() as AddressInfo).port}`;
      try {
        const tSbx = (await (await fetch(`${tightUrl}/api/auth/sandbox-session`, { method: 'POST' })).json()) as any;
        const pFirst = fetch(`${tightUrl}/api/query`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tSbx.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ connectionId: 'conn_sqlite_customers', requestedFields: ['row_id'] })
        });
        await new Promise((r) => setTimeout(r, 5));
        const rSecond = await fetch(`${tightUrl}/api/query`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tSbx.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ connectionId: 'conn_sqlite_customers', requestedFields: ['row_id'] })
        });
        assert.equal(rSecond.status, 503, `Expected 503 on saturated queue, got ${rSecond.status}`);
        await pFirst;
      } finally {
        await new Promise<void>((resolve) => tightServer.close(() => resolve()));
        await ctxTight.close();
      }
      console.log('[gw-probe] Saturated MidnightTxQueue HTTP 503: PASS');

      // 4e. Phase 4 failure -> HTTP rollback check on expense_approvals
      transport.faults.txDelayMs = 0;
      transport.faults.failPhase4 = true;
      const failMut = await fetch(`${baseUrl}/api/mutate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${agentToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_expenses',
          operation: 'approve_expense',
          payload: { id: 'exp_http_rollback', vendor: 'BadVendor', amount_cents: 12345 }
        })
      });
      assert.ok(
        failMut.status === 403 || failMut.status === 502,
        `Expected 403/502 on Phase 4 failure, got ${failMut.status}`
      );
      const failJson = (await failMut.json()) as any;
      assert.equal(failJson.reconciliationStatus, 'ROLLED_BACK');
      assert.equal(ctx2.sqliteBackend.getExpenseApprovalById('exp_http_rollback'), undefined);
      transport.faults.failPhase4 = false;
      console.log('[gw-probe] HTTP Phase 4 rollback: PASS');

      // 4e-bis. Concurrent POST /api/mutate (5 simultaneous SQLite mutations) must serialize cleanly with 0 transaction errors
      transport.faults.txDelayMs = 15;
      const mutBatch = await Promise.all(
        Array.from({ length: 5 }, (_, idx) =>
          fetch(`${baseUrl}/api/mutate`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${agentToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              connectionId: 'conn_sqlite_expenses',
              operation: 'approve_expense',
              payload: {
                id: `exp_concurrent_${idx}`,
                vendor: `Vendor_${idx}`,
                subject: `Concurrent Invoice #${idx}`,
                amount_cents: 1000 + idx
              }
            })
          })
        )
      );
      for (let idx = 0; idx < 5; idx++) {
        assert.equal(mutBatch[idx].status, 200, `Concurrent mutation #${idx} failed with ${mutBatch[idx].status}`);
        const mutJson = (await mutBatch[idx].json()) as any;
        assert.equal(mutJson.reconciliationStatus, 'SETTLED');
        const persisted = ctx2.sqliteBackend.getExpenseApprovalById(`exp_concurrent_${idx}`);
        assert.ok(persisted, `Concurrent mutation #${idx} row missing in SQLite`);
        assert.equal(persisted.amount_cents, 1000 + idx);
        assert.equal(persisted.tx_id, mutJson.proof.auditTxId);
      }
      transport.faults.txDelayMs = 0;
      console.log('[gw-probe] 5 concurrent HTTP POST /api/mutate SQLite serialization: PASS');

      // 4f. Field-alias projection parity (gmail from<->sender, m365 sender<->from, date<->received_time, full_body<->body_content)
      const gmailStubTransport = new InProcessMidnightTestTransport(adminSecret);
      const { LocalSqliteBackend } = await import('../src/backends/local-sqlite-backend.js');
      const { PolicyStore } = await import('../src/policy-store.js');
      const { AuditLog } = await import('../src/audit-log.js');
      const { MidnightProofClient } = await import('../src/proof-client.js');
      const { PolicyEngine } = await import('../src/policy-engine.js');
      const aliasDb = new LocalSqliteBackend(':memory:');
      const aliasStore = new PolicyStore(aliasDb);
      const aliasAudit = new AuditLog(aliasDb);
      const aliasProof = new MidnightProofClient(gmailStubTransport, 5000);
      await aliasStore.ensureAllPoliciesRegisteredOnChain(aliasProof, adminSecret);
      await aliasStore.registerPolicyOnChainAndPersist(
        {
          id: 'conn_m365_body_alias',
          name: 'M365 Body Alias Policy',
          connectorId: 'm365',
          description: 'Allows body_content',
          allowedFields: ['body_content'],
          maxMessageCount: 5,
          budgetCap: 100,
          allowMutation: false,
          status: 'active'
        },
        aliasProof,
        adminSecret
      );
      const aliasEngine = new PolicyEngine(aliasStore, aliasAudit, aliasProof);
      aliasEngine.registerConnector({
        id: 'gmail',
        displayName: 'Stub Gmail',
        availableFields: ['id', 'sender', 'subject', 'date'],
        isConfigured: () => false,
        fetch: async () => [{ id: '1', sender: 'alice@example.com', subject: 'Invoice', date: '2026-08-01T00:00:00Z' }]
      });
      aliasEngine.registerConnector({
        id: 'm365',
        displayName: 'Stub M365',
        availableFields: ['id', 'from', 'subject', 'received_time', 'body_content'],
        isConfigured: () => false,
        fetch: async () => [
          {
            id: 'm1',
            from: 'billing@azure.com',
            subject: 'Azure Bill',
            received_time: '2026-08-02T00:00:00Z',
            body_content: 'Full invoice text'
          }
        ]
      });

      const gmailAliasRes = await aliasEngine.executeQuery({
        connectionId: 'conn_receipts_bot',
        requestedFields: ['from']
      });
      assert.equal(gmailAliasRes.recordCount, 1);
      assert.deepEqual(gmailAliasRes.data[0], { sender: 'alice@example.com' });
      assert.equal(gmailAliasRes.proof.isCompliant, true);
      assert.equal(gmailAliasRes.proof.responseFieldMask, '0x00000004'); // bit 2

      const m365AliasRes = await aliasEngine.executeQuery({
        connectionId: 'conn_m365_invoices',
        requestedFields: ['sender', 'date']
      });
      assert.equal(m365AliasRes.recordCount, 1);
      assert.deepEqual(m365AliasRes.data[0], {
        from: 'billing@azure.com',
        received_time: '2026-08-02T00:00:00Z'
      });
      assert.equal(m365AliasRes.proof.isCompliant, true);
      assert.equal(m365AliasRes.proof.responseFieldMask, '0x00000012'); // bits 1 and 4

      const m365BodyRes = await aliasEngine.executeQuery({
        connectionId: 'conn_m365_body_alias',
        requestedFields: ['full_body']
      });
      assert.equal(m365BodyRes.recordCount, 1);
      assert.deepEqual(m365BodyRes.data[0], { body_content: 'Full invoice text' });
      assert.equal(m365BodyRes.proof.isCompliant, true);
      assert.equal(m365BodyRes.proof.responseFieldMask, '0x00000100'); // bit 8

      aliasDb.close();
      console.log('[gw-probe] Field-alias projection & Phase 4 mask parity: PASS');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await ctx2.close();
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runGatewayRegressionProbes().catch((err) => {
  console.error('[gw-probe] FAILED:', err);
  process.exit(1);
});
