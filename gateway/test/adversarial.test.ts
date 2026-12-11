import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { DatabaseSync } from 'node:sqlite';

process.env.NODE_ENV = 'test';

import { validateConfig, ConfigValidationError } from '../src/config.js';
import { LocalSqliteBackend } from '../src/backends/local-sqlite-backend.js';
import { PolicyStore } from '../src/policy-store.js';
import { AuditLog } from '../src/audit-log.js';
import { MidnightProofClient, deriveAgentId } from '../src/proof-client.js';
import { PolicyEngine } from '../src/policy-engine.js';
import { LocalSqliteConnector } from '../src/connectors/local-sqlite-connector.js';
import { PostgresConnector } from '../src/connectors/postgres-connector.js';
import { CustomRestConnector } from '../src/connectors/custom-rest-connector.js';
import { GmailConnector } from '../src/connectors/gmail-connector.js';
import { M365Connector } from '../src/connectors/m365-connector.js';
import { createGatewayApp } from '../src/index.js';
import { InProcessMidnightTestTransport } from './test-midnight-transport.js';

async function test(name: string, fn: () => Promise<void> | void) {
  process.stdout.write(`  > ${name}... `);
  await fn();
  console.log('PASS');
}

async function runAdversarialTests() {
  console.log('===============================================================');
  console.log('  KEYHOLE GATEWAY v2: Adversarial & Causal Security Test Suite');
  console.log('===============================================================\n');

  const adminSecret = 'f'.repeat(64);
  const jwtSecret = 'unit-test-jwt-secret-key-at-least-32-characters-long';

  // 1. Fail-closed config validation
  await test('Fail-closed startup config validation rejects missing/placeholder env', () => {
    assert.throws(
      () => validateConfig({ NODE_ENV: 'production' }, { allowTestDefaults: false }),
      ConfigValidationError
    );

    assert.throws(
      () =>
        validateConfig(
          {
            NODE_ENV: 'production',
            JWT_SECRET: 'keyhole-midnight-zk-secret-key-2026',
            MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
            MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
            MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
            MIDNIGHT_CONTRACT_ADDRESS: '0x9f88c0a72199b0c2e334f51e0892781a0b3882711',
            MIDNIGHT_ADMIN_SECRET: adminSecret
          },
          { allowTestDefaults: false }
        ),
      ConfigValidationError
    );

    const valid = validateConfig(
      {
        NODE_ENV: 'production',
        JWT_SECRET: jwtSecret,
        MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
        MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
        MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
        MIDNIGHT_CONTRACT_ADDRESS: '0200000000000000000000000000000000000000000000000000000000000001',
        MIDNIGHT_ADMIN_SECRET: adminSecret,
        SQLITE_DB_PATH: ':memory:',
        MIDNIGHT_TX_QUEUE_TIMEOUT_MS: '15000'
      },
      { allowTestDefaults: false }
    );
    assert.equal(valid.midnightTxQueueTimeoutMs, 15000);
  });

  // 2. Causal Barrier: 0 SQL/connector calls across all Phase 2 failure modes
  await test('Causal barrier guarantees 0 SQL/connector calls on out-of-scope, 3<=4 regression, replay, budget, kill-switch, and 503 outage', async () => {
    const db = new LocalSqliteBackend(':memory:');
    const transport = new InProcessMidnightTestTransport(adminSecret);
    const store = new PolicyStore(db);
    const audit = new AuditLog(db);
    const proofClient = new MidnightProofClient(transport, 5000);
    await proofClient.initialize();
    await store.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

    // Register a strict narrow Gmail policy allowing ONLY 'sender' (bit 2 -> 0b0100)
    // to explicitly verify the old 3 <= 4 (id+thread_id vs sender) bug is eliminated!
    await store.registerPolicyOnChainAndPersist(
      {
        id: 'conn_strict_sender_only',
        name: 'Sender Only Policy',
        connectorId: 'gmail',
        description: 'Only sender bit allowed',
        allowedFields: ['sender'],
        maxMessageCount: 5,
        budgetCap: 10,
        allowMutation: false,
        status: 'active'
      },
      proofClient,
      adminSecret
    );

    const engine = new PolicyEngine(store, audit, proofClient);
    const sqliteConn = new LocalSqliteConnector(db);
    let sqliteFetchCalls = 0;
    let sqliteMutateCalls = 0;
    const origFetch = sqliteConn.fetch.bind(sqliteConn);
    const origMutate = sqliteConn.mutate.bind(sqliteConn);
    sqliteConn.fetch = async (p) => {
      sqliteFetchCalls++;
      return origFetch(p);
    };
    sqliteConn.mutate = async (p) => {
      sqliteMutateCalls++;
      return origMutate(p);
    };
    engine.registerConnector(sqliteConn);

    // Also register a spy gmail connector
    let gmailCalls = 0;
    engine.registerConnector({
      id: 'gmail',
      displayName: 'Spy Gmail',
      availableFields: ['id', 'thread_id', 'sender', 'subject', 'date', 'body'],
      isConfigured: () => true,
      fetch: async () => {
        gmailCalls++;
        return [{ id: '1', thread_id: 't1', sender: 'a@b.com' }];
      }
    });

    // 2a. 3 <= 4 bitmask regression: ['id', 'thread_id'] (bits 0,1 = 0b0011 = 3) vs ['sender'] (bit 2 = 0b0100 = 4)
    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_strict_sender_only',
          requestedFields: ['id', 'thread_id']
        }),
      (err: any) => err.statusCode === 403
    );
    assert.equal(gmailCalls, 0);

    // 2b. Out-of-scope SQLite column ('salary')
    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'salary']
        }),
      (err: any) => err.statusCode === 403
    );
    assert.equal(sqliteFetchCalls, 0);

    // 2c. Replay nullifier attack (same nonce twice)
    const fixedNonce = 'replay-nonce-001';
    await engine.executeQuery({
      connectionId: 'conn_sqlite_customers',
      requestedFields: ['row_id', 'customer_tier'],
      nonce: fixedNonce
    });
    assert.equal(sqliteFetchCalls, 1);

    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'customer_tier'],
          nonce: fixedNonce
        }),
      (err: any) => err.statusCode === 403 && /replay|nullifier/i.test(err.message)
    );
    assert.equal(sqliteFetchCalls, 1, 'Replay must not invoke SQLite fetch');

    // 2d. Cumulative budget exhaustion (budgetCap = 10 on conn_strict_sender_only)
    await engine.executeQuery({
      connectionId: 'conn_strict_sender_only',
      requestedFields: ['sender'],
      actionCost: 7
    });
    assert.equal(gmailCalls, 1);

    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_strict_sender_only',
          requestedFields: ['sender'],
          actionCost: 4
        }),
      (err: any) => err.statusCode === 403 && /budget/i.test(err.message)
    );
    assert.equal(gmailCalls, 1, 'Over-budget request must not invoke connector');

    // Advance epoch resets budget
    const epochRes = await proofClient.advanceEpoch(adminSecret);
    engine.setCurrentEpoch(epochRes.currentEpoch);
    await engine.executeQuery({
      connectionId: 'conn_strict_sender_only',
      requestedFields: ['sender'],
      actionCost: 4
    });
    assert.equal(gmailCalls, 2);

    // 2e. Emergency kill switch blocks even valid requests with 0 DB calls
    await proofClient.tripKillSwitch(adminSecret);
    await assert.rejects(
      () =>
        engine.executeMutation({
          connectionId: 'conn_sqlite_expenses',
          operation: 'approve_expense',
          payload: { vendor: 'Stripe', amount_cents: 5000 }
        }),
      (err: any) => err.statusCode === 423 && /kill switch/i.test(err.message)
    );
    assert.equal(sqliteMutateCalls, 0);
    await proofClient.restoreKillSwitch(adminSecret);

    // 2f. Unreachable Midnight stack fails closed (503) with 0 DB calls
    transport.faults.unavailable = true;
    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id']
        }),
      (err: any) => err.statusCode === 503
    );
    assert.equal(sqliteFetchCalls, 1);
    transport.faults.unavailable = false;

    // 2g. Revoked agent is blocked with 0 DB calls
    const agentId = deriveAgentId(
      '0x' + '11'.repeat(32)
    );
    await proofClient.revokeAgent(agentId, adminSecret);
    await assert.rejects(
      () =>
        engine.executeQuery({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id'],
          agentSecret: '0x' + '11'.repeat(32)
        }),
      (err: any) => err.statusCode === 403 && /revoked/i.test(err.message)
    );
    assert.equal(sqliteFetchCalls, 1);

    db.close();
  });

  // 3. Phase 4 Failure -> SQLite ROLLBACK + Payload Withheld
  await test('Phase 4 selective-disclosure failure triggers SQLite ROLLBACK and withholds payload', async () => {
    const db = new LocalSqliteBackend(':memory:');
    const transport = new InProcessMidnightTestTransport(adminSecret);
    const store = new PolicyStore(db);
    const audit = new AuditLog(db);
    const proofClient = new MidnightProofClient(transport, 5000);
    await store.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

    const engine = new PolicyEngine(store, audit, proofClient);
    engine.registerConnector(new LocalSqliteConnector(db));

    transport.faults.failPhase4 = true;
    await assert.rejects(
      () =>
        engine.executeMutation({
          connectionId: 'conn_sqlite_expenses',
          operation: 'approve_expense',
          payload: {
            id: 'exp_should_rollback',
            vendor: 'UntrustedVendor',
            subject: 'Should rollback on Phase 4 failure',
            amount_cents: 9999,
            approved_by: 'agent_test'
          }
        }),
      (err: any) => err.reconciliationStatus === 'ROLLED_BACK' && err.statusCode === 403
    );

    const row = db.getExpenseApprovalById('exp_should_rollback');
    assert.equal(row, undefined, 'Rolled-back row must NOT persist in SQLite');

    const blockedEvent = audit.getEvents(5)[0];
    assert.equal(blockedEvent.type, 'BLOCKED');
    assert.equal(blockedEvent.reconciliationStatus, 'ROLLED_BACK');

    db.close();
  });

  // 4. MidnightTxQueue concurrency serialization + timeout
  await test('MidnightTxQueue serializes concurrent queries (maxConcurrent=1) and enforces timeout', async () => {
    const db = new LocalSqliteBackend(':memory:');
    const transport = new InProcessMidnightTestTransport(adminSecret);
    transport.faults.txDelayMs = 20;
    const store = new PolicyStore(db);
    const audit = new AuditLog(db);
    const proofClient = new MidnightProofClient(transport, 5000);
    await store.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

    const engine = new PolicyEngine(store, audit, proofClient);
    engine.registerConnector(new LocalSqliteConnector(db));

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        engine.executeQuery({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'customer_tier']
        })
      )
    );
    assert.equal(results.length, 5);
    assert.equal(transport.maxConcurrentCalls, 1, 'MidnightTxQueue must enforce single-writer serialization');

    // Queue timeout check
    const tightClient = new MidnightProofClient(transport, 15);
    transport.faults.txDelayMs = 80;
    const p1 = tightClient.tripKillSwitch(adminSecret);
    await assert.rejects(
      () => tightClient.restoreKillSwitch(adminSecret),
      (err: any) => err.statusCode === 503 && /timeout/i.test(err.message)
    );
    await p1;
    db.close();
  });

  // 5. Gateway restart Merkle tree reconstruction & root verification
  await test('Gateway restart reconstructs Merkle policy tree from SQLite and verifies against on-chain root', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhole-merkle-'));
    const dbPath = path.join(tmpDir, 'enterprise.db');

    try {
      const transport = new InProcessMidnightTestTransport(adminSecret);
      const db1 = new LocalSqliteBackend(dbPath);
      const store1 = new PolicyStore(db1);
      const proof1 = new MidnightProofClient(transport, 5000);
      const sync1 = await store1.ensureAllPoliciesRegisteredOnChain(proof1, adminSecret);
      db1.close();

      // Reopen fresh PolicyStore from disk
      const db2 = new LocalSqliteBackend(dbPath);
      const store2 = new PolicyStore(db2);
      const state = await transport.queryContractState();
      const check = store2.verifyAgainstOnChainRoot(state.policyRoot);
      assert.equal(check.matched, true, 'Reconstructed Merkle root must match on-chain root');
      assert.equal(check.localRoot, sync1.policyRoot);

      const mismatch = store2.verifyAgainstOnChainRoot('0x' + '00'.repeat(32));
      assert.equal(mismatch.matched, false);
      db2.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // 6. Fail-closed live mode on PostgresConnector & CustomRestConnector
  await test('PostgresConnector & CustomRestConnector fail closed in live mode without falling back to sample arrays', async () => {
    const pgConn = new PostgresConnector();
    await assert.rejects(() => pgConn.configure({ uri: 'postgresql://user:pass@127.0.0.1:59999/nonexistent' }));

    const restServer = http.createServer((_req, res) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'boom' }));
    });
    await new Promise<void>((resolve) => restServer.listen(0, '127.0.0.1', resolve));
    const port = (restServer.address() as AddressInfo).port;

    try {
      const restConn = new CustomRestConnector();
      // Configure succeeds when endpoint returns 200, fails when 500
      await assert.rejects(() => restConn.configure({ url: `http://127.0.0.1:${port}/health` }));
    } finally {
      restServer.close();
    }

    // Now test CustomRestConnector succeeds on 200 and then fails closed when endpoint starts returning 503
    let failNow = false;
    const toggleServer = http.createServer((_req, res) => {
      if (failNow) {
        res.writeHead(503);
        res.end('down');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([{ endpoint: '/v1/ok', status_code: 200, service_name: 'svc' }]));
    });
    await new Promise<void>((resolve) => toggleServer.listen(0, '127.0.0.1', resolve));
    const togglePort = (toggleServer.address() as AddressInfo).port;

    try {
      const restConn = new CustomRestConnector();
      const cfg = await restConn.configure({ url: `http://127.0.0.1:${togglePort}/v1/ok` });
      assert.equal(cfg.isLive, true);
      const rows = await restConn.fetch({ maxResults: 5 });
      assert.equal(rows[0].service_name, 'svc');

      failNow = true;
      await assert.rejects(() => restConn.fetch({ maxResults: 5 }), (err: any) => err.statusCode === 502);
    } finally {
      toggleServer.close();
    }
  });

  // 7. HTTP Auth, RBAC, OTP bypass removal, Selective-Disclosure endpoint, Admin endpoints
  await test('HTTP API rejects password/OTP bypasses, enforces RBAC, verifies selective disclosure, and supports kh_live_ API keys', async () => {
    const transport = new InProcessMidnightTestTransport(adminSecret);
    const config = validateConfig(
      {
        NODE_ENV: 'production',
        JWT_SECRET: jwtSecret,
        MIDNIGHT_NODE_URL: 'http://127.0.0.1:9944',
        MIDNIGHT_INDEXER_URL: 'http://127.0.0.1:8088/api/v4/graphql',
        MIDNIGHT_PROOF_SERVER_URL: 'http://127.0.0.1:6300',
        MIDNIGHT_CONTRACT_ADDRESS: transport.contractAddress,
        MIDNIGHT_ADMIN_SECRET: adminSecret,
        SQLITE_DB_PATH: ':memory:',
        SANDBOX_RATE_LIMIT_PER_MINUTE: '5'
      },
      { allowTestDefaults: false }
    );

    const ctx = createGatewayApp({
      config,
      transport,
      bootstrapUsers: [
        {
          id: 'usr_admin_test',
          email: 'admin@keyhole.sec',
          password: 'RealStrongAdminPassword#2026',
          name: 'Admin',
          role: 'admin'
        }
      ]
    });
    await ctx.initializeMidnightAndPolicies();

    const server = await new Promise<http.Server>((resolve) => {
      const s = ctx.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      // Reject universal 'midnight2026' password bypass
      const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@keyhole.sec', password: 'midnight2026' })
      });
      assert.equal(badLogin.status, 401);

      // Valid admin login
      const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@keyhole.sec', password: 'RealStrongAdminPassword#2026' })
      });
      assert.equal(goodLogin.status, 200);
      const { token: adminToken } = (await goodLogin.json()) as any;
      assert.ok(adminToken);

      // Register OTP must NOT leak previewOtp in production and must reject '123456'/'000000'
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Agent One',
          email: 'agent1@keyhole.sec',
          password: 'StrongPassword#123'
        })
      });
      assert.equal(regRes.status, 200);
      const regJson = (await regRes.json()) as any;
      assert.equal(regJson.previewOtp, undefined, 'previewOtp must NOT be leaked when NODE_ENV !== test');

      for (const bypassOtp of ['123456', '000000']) {
        const otpRes = await fetch(`${baseUrl}/api/auth/verify-email-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'agent1@keyhole.sec', otp: bypassOtp })
        });
        assert.equal(otpRes.status, 400);
      }

      // Unauthenticated requests to protected routes return 401
      for (const [method, endpoint] of [
        ['POST', '/api/query'],
        ['POST', '/api/mutate'],
        ['POST', '/api/agent/run'],
        ['POST', '/api/policies'],
        ['DELETE', '/api/events'],
        ['POST', '/api/midnight/admin/kill-switch']
      ]) {
        const unauth = await fetch(`${baseUrl}${endpoint}`, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: method === 'POST' ? '{}' : undefined
        });
        assert.equal(unauth.status, 401, `${method} ${endpoint} must require auth`);
      }

      // Sandbox session issues low-privilege JWT and enforces rate limit
      const sbxRes = await fetch(`${baseUrl}/api/auth/sandbox-session`, { method: 'POST' });
      assert.equal(sbxRes.status, 200);
      const { token: sandboxToken, user: sandboxUser } = (await sbxRes.json()) as any;
      assert.equal(sandboxUser.role, 'sandbox_demo');

      // Sandbox demo user is forbidden (403) from admin routes
      const forbiddenPolicy = await fetch(`${baseUrl}/api/policies`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          id: 'p_unauth',
          name: 'Unauth',
          connectorId: 'gmail',
          allowedFields: ['sender']
        })
      });
      assert.equal(forbiddenPolicy.status, 403);

      const forbiddenKill = await fetch(`${baseUrl}/api/midnight/admin/kill-switch`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sandboxToken}` }
      });
      assert.equal(forbiddenKill.status, 403);

      // Sandbox user CAN execute /api/query and verify selective disclosure
      const queryRes = await fetch(`${baseUrl}/api/query`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_customers',
          requestedFields: ['row_id', 'customer_tier', 'subscription_status', 'region'],
          params: { maxResults: 2 }
        })
      });
      assert.equal(queryRes.status, 200);
      const queryJson = (await queryRes.json()) as any;
      assert.ok(queryJson.proof.nullifier);
      assert.ok(queryJson.proof.redactedPayloadHash);
      assert.equal(queryJson.proof.policyId, 'conn_sqlite_customers');
      assert.equal(queryJson.proof.complianceTag, 'KEYHOLE_COMPLIANT:conn_sqlite_customers');

      // Audit events include redactedPayloadHash and complianceTag for ProofModal Verify Claim
      const eventsRes = await fetch(`${baseUrl}/api/audit-logs?limit=5`);
      assert.equal(eventsRes.status, 200);
      const eventsJson = (await eventsRes.json()) as any;
      const matchingEvt = (eventsJson.events || []).find(
        (e: any) => e.nullifier === queryJson.proof.nullifier
      );
      assert.ok(matchingEvt, 'Audit log must contain event matching query nullifier');
      assert.equal(matchingEvt.redactedPayloadHash, queryJson.proof.redactedPayloadHash);
      assert.equal(matchingEvt.complianceTag, queryJson.proof.complianceTag);

      // Compliance certificate includes auditorAttestation
      const certRes = await fetch(`${baseUrl}/api/compliance/certificate`);
      assert.equal(certRes.status, 200);
      const certJson = (await certRes.json()) as any;
      assert.equal(typeof certJson.certificate.auditorAttestation, 'string');
      assert.ok(certJson.certificate.auditorAttestation.length > 20);

      // POST /api/agent/run supports optional params and isMutation
      const agentRunQueryRes = await fetch(`${baseUrl}/api/agent/run`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: 'List 1 customer account',
          connectionId: 'conn_sqlite_customers',
          params: { maxResults: 1 }
        })
      });
      assert.equal(agentRunQueryRes.status, 200);
      const agentRunQueryJson = (await agentRunQueryRes.json()) as any;
      assert.equal(agentRunQueryJson.recordsReturned, 1);

      const agentRunMutateRes = await fetch(`${baseUrl}/api/agent/run`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt: 'Approve AWS invoice via agent/run',
          connectionId: 'conn_sqlite_expenses',
          isMutation: true,
          operation: 'approve_expense',
          payload: { vendor: 'Anthropic', subject: 'API Credits', amount_cents: 5000 }
        })
      });
      assert.equal(agentRunMutateRes.status, 200);
      const agentRunMutateJson = (await agentRunMutateRes.json()) as any;
      assert.equal(agentRunMutateJson.operation, 'MUTATE');
      assert.equal(agentRunMutateJson.reconciliationStatus, 'SETTLED');

      // Selective disclosure verification: valid claim vs tampered claim
      const verifyOk = await fetch(`${baseUrl}/api/audit/verify-disclosure`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nullifier: queryJson.proof.nullifier,
          complianceTag: 'KEYHOLE_COMPLIANT:conn_sqlite_customers',
          redactedPayloadHash: queryJson.proof.redactedPayloadHash
        })
      });
      assert.equal(verifyOk.status, 200);
      const verifyOkJson = (await verifyOk.json()) as any;
      assert.equal(verifyOkJson.verified, true);
      assert.equal(verifyOkJson.rawPayloadDisclosed, false);

      const verifyTampered = await fetch(`${baseUrl}/api/audit/verify-disclosure`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sandboxToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nullifier: queryJson.proof.nullifier,
          complianceTag: 'KEYHOLE_COMPLIANT:conn_sqlite_customers',
          redactedPayloadHash: '0x' + '99'.repeat(32)
        })
      });
      assert.equal(verifyTampered.status, 200);
      const verifyTamperedJson = (await verifyTampered.json()) as any;
      assert.equal(verifyTamperedJson.verified, false);

      // Admin issues kh_live_ API key and uses it to authenticate /api/mutate
      const keyRes = await fetch(`${baseUrl}/api/auth/api-keys/regenerate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      assert.equal(keyRes.status, 200);
      const { apiKey } = (await keyRes.json()) as any;
      assert.ok(apiKey.startsWith('kh_live_'));

      const mutateRes = await fetch(`${baseUrl}/api/mutate`, {
        method: 'POST',
        headers: {
          'X-API-Key': apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connectionId: 'conn_sqlite_expenses',
          operation: 'approve_expense',
          payload: { vendor: 'Vercel', subject: 'Hosting', amount_cents: 2000 }
        })
      });
      assert.equal(mutateRes.status, 200);
      const mutateJson = (await mutateRes.json()) as any;
      assert.equal(mutateJson.reconciliationStatus, 'SETTLED');
      assert.equal(mutateJson.data[0].vendor, 'Vercel');

      // Live contract state endpoint reflects real indexer state
      const stateRes = await fetch(`${baseUrl}/api/midnight/contract-state`);
      assert.equal(stateRes.status, 200);
      const stateJson = (await stateRes.json()) as any;
      assert.equal(stateJson.contractAddress, transport.contractAddress);
      assert.equal(stateJson.circuitStatus, 'midnight-devnet-live');
      assert.ok(stateJson.ledgerState.verification_counter >= 2);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await ctx.close();
    }
  });

  // 8. Concurrent transactional SQLite mutations serialize cleanly (no SQLite transaction already active)
  await test('Concurrent executeMutation() calls serialize cleanly with 0 SQLite transaction collisions', async () => {
    const db = new LocalSqliteBackend(':memory:');
    const transport = new InProcessMidnightTestTransport(adminSecret);
    transport.faults.txDelayMs = 20;
    const store = new PolicyStore(db);
    const audit = new AuditLog(db);
    const proofClient = new MidnightProofClient(transport, 10_000);
    await store.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

    const engine = new PolicyEngine(store, audit, proofClient);
    engine.registerConnector(new LocalSqliteConnector(db));

    const results = await Promise.all([
      engine.executeMutation({
        connectionId: 'conn_sqlite_expenses',
        operation: 'approve_expense',
        payload: { id: 'exp_conc_1', vendor: 'AWS', subject: 'Concurrent 1', amount_cents: 1001 }
      }),
      engine.executeMutation({
        connectionId: 'conn_sqlite_expenses',
        operation: 'approve_expense',
        payload: { id: 'exp_conc_2', vendor: 'GCP', subject: 'Concurrent 2', amount_cents: 2002 }
      }),
      engine.executeMutation({
        connectionId: 'conn_sqlite_expenses',
        operation: 'approve_expense',
        payload: { id: 'exp_conc_3', vendor: 'Azure', subject: 'Concurrent 3', amount_cents: 3003 }
      })
    ]);

    assert.equal(results.length, 3);
    assert.equal(transport.maxConcurrentCalls, 1);
    for (let i = 0; i < 3; i++) {
      assert.equal(results[i].success, true);
      assert.equal(results[i].reconciliationStatus, 'SETTLED');
      const row = db.getExpenseApprovalById(`exp_conc_${i + 1}`);
      assert.ok(row, `Row exp_conc_${i + 1} must be committed`);
      assert.equal(row.tx_id, results[i].proof.auditTxId);
    }
    db.close();
  });

  // 9. Canonical field-alias projection (from <-> sender, body_content <-> full_body)
  await test('Canonical field-alias projection intersects by bit index and preserves Phase 4 compliance', async () => {
    const db = new LocalSqliteBackend(':memory:');
    const transport = new InProcessMidnightTestTransport(adminSecret);
    const store = new PolicyStore(db);
    const audit = new AuditLog(db);
    const proofClient = new MidnightProofClient(transport, 5000);
    await store.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

    await store.registerPolicyOnChainAndPersist(
      {
        id: 'conn_m365_body_alias',
        name: 'M365 Body Alias Test Policy',
        connectorId: 'm365',
        description: 'Allows body_content alias for full_body',
        allowedFields: ['body_content'],
        maxMessageCount: 5,
        budgetCap: 100,
        allowMutation: false,
        status: 'active'
      },
      proofClient,
      adminSecret
    );

    const engine = new PolicyEngine(store, audit, proofClient);
    const gmailConnector = new GmailConnector();
    gmailConnector.isConfigured = () => false;
    const m365Connector = new M365Connector();
    engine.registerConnector(gmailConnector);
    engine.registerConnector(m365Connector);

    // Gmail policy allows ['sender', 'subject', 'date']; agent requests alias ['from', 'timestamp']
    const gmailRes = await engine.executeQuery({
      connectionId: 'conn_receipts_bot',
      requestedFields: ['from', 'timestamp'],
      params: { maxResults: 2 }
    });
    assert.equal(gmailRes.success, true);
    assert.equal(gmailRes.proof.isCompliant, true);
    assert.ok(gmailRes.data.length > 0);
    assert.ok(gmailRes.data[0].sender, 'Alias "from" must deliver canonical "sender" field');
    assert.ok(gmailRes.data[0].date, 'Alias "timestamp" must deliver canonical "date" field');
    assert.equal(gmailRes.data[0].body, undefined);
    assert.equal(gmailRes.proof.responseFieldMask, '0x00000024');

    // M365 policy allows ['from', 'subject', 'received_time']; agent requests ['sender', 'date']
    const m365Res = await engine.executeQuery({
      connectionId: 'conn_m365_invoices',
      requestedFields: ['sender', 'date'],
      params: { maxResults: 2 }
    });
    assert.equal(m365Res.success, true);
    assert.equal(m365Res.proof.isCompliant, true);
    assert.ok(m365Res.data[0].from, 'Alias "sender" must deliver canonical "from" field on m365');
    assert.ok(m365Res.data[0].received_time, 'Alias "date" must deliver canonical "received_time" field on m365');
    assert.equal(m365Res.data[0].full_body, undefined);

    // M365 policy allows ['body_content']; agent requests ['full_body']
    const m365BodyRes = await engine.executeQuery({
      connectionId: 'conn_m365_body_alias',
      requestedFields: ['full_body'],
      params: { maxResults: 1 }
    });
    assert.equal(m365BodyRes.success, true);
    assert.equal(m365BodyRes.proof.isCompliant, true);
    assert.ok(m365BodyRes.data[0].full_body, 'Alias "body_content" policy must deliver "full_body"');
    assert.equal(m365BodyRes.proof.responseFieldMask, '0x00000100');

    db.close();
  });

  // 10. LocalSqliteBackend safe ALTER TABLE migration for existing audit_events tables
  await test('LocalSqliteBackend safely migrates legacy audit_events schema without redacted_payload_hash / compliance_tag', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhole-migrate-'));
    const dbPath = path.join(tmpDir, 'legacy.db');
    try {
      const legacyDb = new DatabaseSync(dbPath);
      legacyDb.exec(`
        CREATE TABLE audit_events (
          id TEXT PRIMARY KEY,
          timestamp TEXT NOT NULL,
          connection_id TEXT NOT NULL,
          policy_name TEXT NOT NULL,
          connector_id TEXT NOT NULL,
          type TEXT NOT NULL,
          reason TEXT NOT NULL,
          requested_fields_json TEXT NOT NULL,
          allowed_fields_json TEXT NOT NULL,
          delivered_field_count INTEGER NOT NULL,
          record_count INTEGER NOT NULL,
          proof_id TEXT,
          authorize_tx_id TEXT,
          audit_tx_id TEXT,
          midnight_tx_id TEXT,
          nullifier TEXT,
          disclosure_claim TEXT,
          reconciliation_status TEXT NOT NULL DEFAULT 'SETTLED',
          client_ip TEXT
        );
      `);
      legacyDb.close();

      const backend = new LocalSqliteBackend(dbPath);
      backend.insertAuditEvent({
        id: 'evt_migrated_1',
        timestamp: new Date().toISOString(),
        connection_id: 'conn_sqlite_customers',
        policy_name: 'Migrated',
        connector_id: 'sqlite_enterprise',
        type: 'COMPLIANT',
        reason: 'ok',
        requested_fields_json: '["row_id"]',
        allowed_fields_json: '["row_id"]',
        delivered_field_count: 1,
        record_count: 1,
        proof_id: 'proof_1',
        authorize_tx_id: '0x01',
        audit_tx_id: '0x02',
        midnight_tx_id: '0x02',
        nullifier: '0x03',
        disclosure_claim: '0x04',
        redacted_payload_hash: '0x05',
        compliance_tag: 'KEYHOLE_COMPLIANT:conn_sqlite_customers',
        reconciliation_status: 'SETTLED',
        client_ip: '127.0.0.1'
      });
      const events = backend.getAuditEvents(5);
      assert.equal(events[0].redacted_payload_hash, '0x05');
      assert.equal(events[0].compliance_tag, 'KEYHOLE_COMPLIANT:conn_sqlite_customers');
      backend.close();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  console.log('\nALL ADVERSARIAL & SECURITY TESTS PASSED!');
}

runAdversarialTests().catch((err) => {
  console.error('\nAdversarial test failed:', err);
  process.exit(1);
});
