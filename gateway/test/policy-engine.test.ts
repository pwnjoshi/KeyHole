import assert from 'node:assert/strict';
import { LocalSqliteBackend } from '../src/backends/local-sqlite-backend.js';
import { PolicyStore } from '../src/policy-store.js';
import { AuditLog } from '../src/audit-log.js';
import { MidnightProofClient } from '../src/proof-client.js';
import { PolicyEngine } from '../src/policy-engine.js';
import { LocalSqliteConnector } from '../src/connectors/local-sqlite-connector.js';
import { GmailConnector } from '../src/connectors/gmail-connector.js';
import { GCalConnector } from '../src/connectors/gcal-connector.js';
import { InProcessMidnightTestTransport } from './test-midnight-transport.js';

async function runPolicyEngineTests() {
  console.log('===============================================================');
  console.log('  KEYHOLE GATEWAY v2: Causal Policy Engine & SQLite Test Suite');
  console.log('===============================================================\n');

  const adminSecret = 'a'.repeat(64);
  const db = new LocalSqliteBackend(':memory:');
  const transport = new InProcessMidnightTestTransport(adminSecret);
  const policyStore = new PolicyStore(db);
  const auditLog = new AuditLog(db);
  const proofClient = new MidnightProofClient(transport, 5000);
  await proofClient.initialize();

  await policyStore.ensureAllPoliciesRegisteredOnChain(proofClient, adminSecret);

  const policyEngine = new PolicyEngine(policyStore, auditLog, proofClient);
  const sqliteConnector = new LocalSqliteConnector(db);
  const gmailConnector = new GmailConnector();
  // Unit tests run deterministically in sandbox mode without hitting external OAuth APIs
  gmailConnector.isConfigured = () => false;
  const gcalConnector = new GCalConnector(gmailConnector);

  policyEngine.registerConnector(sqliteConnector);
  policyEngine.registerConnector(gmailConnector);
  policyEngine.registerConnector(gcalConnector);

  // TEST 1: In-scope query on Local SQLite customer_accounts
  console.log('--- TEST 1: In-scope Query on Local SQLite customer_accounts ---');
  const res1 = await policyEngine.executeQuery({
    connectionId: 'conn_sqlite_customers',
    requestedFields: ['row_id', 'customer_tier', 'subscription_status', 'region'],
    params: { maxResults: 3 }
  });

  assert.equal(res1.success, true);
  assert.equal(res1.isLiveSource, true);
  assert.equal(res1.dataSource, 'live_sqlite');
  assert.ok(res1.data.length >= 2);
  assert.equal(res1.proof.contractAddress, transport.contractAddress);
  assert.equal(res1.proof.proverEngine, 'midnight-proof-server');
  assert.ok(res1.proof.authorizeTxId.startsWith('0x'));
  assert.ok(res1.proof.auditTxId.startsWith('0x'));
  assert.equal(res1.proof.isCompliant, true);

  for (const rec of res1.data) {
    assert.equal(rec.salary, undefined, 'salary must be excluded');
    assert.equal(rec.credit_card_hash, undefined, 'credit_card_hash must be excluded');
    assert.equal(rec.pii_address, undefined, 'pii_address must be excluded');
    assert.equal(rec.passwords, undefined, 'passwords must be excluded');
  }
  console.log('   [PASS] SQLite read returned redacted records with Phase 2+4 Midnight tx IDs.');

  // TEST 2: Out-of-scope query blocked in Phase 2 BEFORE touching Gmail/SQLite
  console.log('--- TEST 2: Out-of-scope Query Blocked Pre-Execution ---');
  let fetchCalledOnBlocked = 0;
  const origGmailFetch = gmailConnector.fetch.bind(gmailConnector);
  gmailConnector.fetch = async (params) => {
    fetchCalledOnBlocked++;
    return origGmailFetch(params);
  };

  let blockedErr: any = null;
  try {
    await policyEngine.executeQuery({
      connectionId: 'conn_receipts_bot',
      requestedFields: ['sender', 'subject', 'body', 'attachments']
    });
  } catch (err) {
    blockedErr = err;
  }

  assert.ok(blockedErr, 'Expected out-of-scope request to throw');
  assert.equal(blockedErr.statusCode, 403);
  assert.equal(fetchCalledOnBlocked, 0, 'Connector fetch must NEVER be called on Phase 2 failure');
  gmailConnector.fetch = origGmailFetch;
  console.log('   [PASS] Out-of-scope query blocked with 0 connector/DB calls.');

  // TEST 3: Connector #2 (Google Calendar) In-Scope
  console.log('--- TEST 3: Google Calendar In-Scope Execution ---');
  const res3 = await policyEngine.executeQuery({
    connectionId: 'conn_calendar_scheduler',
    requestedFields: ['title', 'start_time', 'end_time', 'attendee_count'],
    params: { maxResults: 2 }
  });
  assert.equal(res3.connectorId, 'gcal');
  assert.equal(res3.proof.isCompliant, true);
  assert.ok(res3.data.length > 0);
  console.log('   [PASS] GCal query passed causal Phase 2+4 pipeline.');

  // TEST 4: Transactional SQLite Mutation (expense_approvals)
  console.log('--- TEST 4: Transactional SQLite Expense Mutation ---');
  const mutRes = await policyEngine.executeMutation({
    connectionId: 'conn_sqlite_expenses',
    operation: 'approve_expense',
    payload: {
      id: 'exp_test_001',
      vendor: 'AWS',
      subject: 'Cloud Compute Invoice #991',
      amount_cents: 4250,
      approved_by: 'agent_finance_01'
    }
  });
  assert.equal(mutRes.success, true);
  assert.equal(mutRes.operation, 'MUTATE');
  assert.equal(mutRes.reconciliationStatus, 'SETTLED');
  const persisted = db.getExpenseApprovalById('exp_test_001');
  assert.ok(persisted, 'Mutated expense row must be committed in SQLite');
  assert.equal(persisted.amount_cents, 4250);
  assert.equal(persisted.tx_id, mutRes.proof.auditTxId);
  console.log('   [PASS] SQLite BEGIN IMMEDIATE mutation committed after Phase 4 settlement.');

  // TEST 5: Audit Log Persistence Verification
  console.log('--- TEST 5: SQLite Audit Log Persistence ---');
  const recent = auditLog.getEvents();
  const compliantCount = recent.filter((e) => e.type === 'COMPLIANT').length;
  const blockedCount = recent.filter((e) => e.type === 'BLOCKED').length;
  assert.ok(compliantCount >= 3);
  assert.ok(blockedCount >= 1);
  console.log(`   [PASS] Audit log captured ${compliantCount} COMPLIANT and ${blockedCount} BLOCKED events.`);

  db.close();
  console.log('\nALL POLICY ENGINE TESTS PASSED!');
}

runPolicyEngineTests().catch((err) => {
  console.error('Policy engine test suite failed:', err);
  process.exit(1);
});
