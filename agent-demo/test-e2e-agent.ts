import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { KeyholePolicyViolationError, KeyholeShield } from '@keyhole/sdk';

const GATEWAY_URL = (process.env.GATEWAY_URL || process.env.KEYHOLE_GATEWAY_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');
const INDEXER_URL = (process.env.MIDNIGHT_INDEXER_URL || 'http://127.0.0.1:8088/api/v4/graphql').replace(/\/$/, '');

const FORBIDDEN_PLACEHOLDER_ADDRESS = '0x9f88c0a72199b0c2e334f51e0892781a0b3882711';

async function getAgentToken(): Promise<string> {
  if (process.env.KEYHOLE_API_KEY) return process.env.KEYHOLE_API_KEY;
  if (process.env.KEYHOLE_AGENT_TOKEN) return process.env.KEYHOLE_AGENT_TOKEN;
  const res = await fetch(`${GATEWAY_URL}/api/auth/sandbox-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  assert.equal(res.ok, true, `Expected sandbox-session to succeed (got ${res.status})`);
  const data: any = await res.json();
  assert.ok(data.token, 'sandbox-session must return a JWT token');
  return data.token;
}

async function getAdminToken(): Promise<string | null> {
  if (process.env.KEYHOLE_ADMIN_TOKEN) return process.env.KEYHOLE_ADMIN_TOKEN;
  const email = process.env.KEYHOLE_ADMIN_EMAIL;
  const password = process.env.KEYHOLE_ADMIN_PASSWORD;
  if (!email || !password) return null;

  const res = await fetch(`${GATEWAY_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!res.ok) return null;
  const data: any = await res.json();
  return data.token || null;
}

async function verifyTxOnIndexer(txId: string): Promise<boolean> {
  const clean = txId.trim().replace(/^0x/i, '');
  if (!clean) return false;

  const isHash = clean.length === 64;
  const query = isHash
    ? `query TxLookupByHash($h: HexEncoded!) { transactions(offset: { hash: $h }) { id hash block { height } } }`
    : `query TxLookupById($id: HexEncoded!) { transactions(offset: { identifier: $id }) { id hash block { height } } }`;
  const variables = isHash ? { h: clean } : { id: clean };

  const res = await fetch(INDEXER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables })
  });
  if (!res.ok) return false;
  const json: any = await res.json();
  const txs = json?.data?.transactions;
  return Array.isArray(txs) && txs.length > 0;
}

test('E2E Agent Workflow: Causal Midnight Enforcement + SQLite + Adversarial Rejections', async () => {
  const token = await getAgentToken();
  const shield = new KeyholeShield({ gatewayUrl: GATEWAY_URL, apiKey: token, timeoutMs: 90000 });

  // Verify live contract state first
  const stateRes = await fetch(`${GATEWAY_URL}/api/midnight/contract-state`);
  assert.equal(stateRes.ok, true, 'GET /api/midnight/contract-state must return 200');
  const contractState: any = await stateRes.json();
  assert.ok(contractState.contractAddress, 'contractAddress must be deployed and non-null');
  assert.notEqual(contractState.contractAddress, FORBIDDEN_PLACEHOLDER_ADDRESS);

  const settledTxIds: string[] = [];

  const policiesRes = await fetch(`${GATEWAY_URL}/api/policies`);
  const policiesJson: any = await policiesRes.json();
  const allPolicies: any[] = policiesJson.policies || [];
  const readPolicy = allPolicies.find((p) => p.id === 'conn_sqlite_customers') ||
    allPolicies.find((p) => p.id === 'conn_postgres_analytics');
  const readConnId = readPolicy?.id || 'conn_sqlite_customers';

  const expensePolicy = allPolicies.find((p) => p.id === 'conn_sqlite_expenses') ||
    allPolicies.find(
      (p) =>
        p.id === 'conn_expense_approvals' ||
        p.allowMutation === true ||
        (Array.isArray(p.allowedFields) && p.allowedFields.includes('amount_cents'))
    );
  const mutationConnId = expensePolicy?.id || 'conn_sqlite_expenses';

  // 1. Authorized SQLite read (customer_accounts) + selective-disclosure verification
  const readRes = await shield.query(
    readConnId,
    ['row_id', 'customer_tier', 'subscription_status', 'region'],
    { params: { table: 'customer_accounts', limit: 3 } }
  );
  assert.equal(readRes.success, true);
  assert.ok(readRes.records.length > 0, 'Expected SQLite customer_accounts rows');
  for (const row of readRes.records) {
    assert.equal('salary' in row, false, 'Sensitive salary column must never be exposed');
    assert.equal('credit_card_hash' in row, false, 'Sensitive credit_card_hash must never be exposed');
    assert.equal('passwords' in row, false, 'Sensitive passwords column must never be exposed');
  }
  assert.ok(readRes.proof.contractAddress, 'Proof must carry real contractAddress');
  assert.ok(readRes.proof.authorizeTxId, 'Proof must carry authorizeTxId');
  assert.ok(readRes.proof.auditTxId, 'Proof must carry auditTxId');
  assert.ok(readRes.proof.nullifier, 'Proof must carry nullifier');
  assert.ok(readRes.proof.disclosureClaim, 'Proof must carry disclosureClaim');
  assert.equal(readRes.proof.proverEngine, 'midnight-proof-server');
  settledTxIds.push(readRes.proof.authorizeTxId!, readRes.proof.auditTxId!);

  assert.ok(readRes.proof.redactedPayloadHash, 'Proof must carry redactedPayloadHash for selective-disclosure verification');
  const verifyRes = await shield.verifyDisclosure({
    nullifier: readRes.proof.nullifier!,
    complianceTag: readRes.proof.complianceTag || `KEYHOLE_COMPLIANT:${readConnId}`,
    redactedPayloadHash: readRes.proof.redactedPayloadHash!
  });
  assert.equal(verifyRes.verified, true, 'Selective-disclosure claim must verify on-chain');
  assert.equal(verifyRes.rawPayloadDisclosed, false);
  assert.equal(verifyRes.contractAddress, contractState.contractAddress);

  // 2. Authorized SQLite mutation (expense_approvals)
  const mutateRes = await shield.mutate(
    mutationConnId,
    'approve_expense',
    {
      vendor: 'AWS',
      subject: 'E2E Test Expense Approval',
      amount_cents: 4250,
      approved_by: 'e2e-agent'
    },
    ['id', 'vendor', 'subject', 'amount_cents', 'status', 'approved_by', 'tx_id', 'created_at'],
    { table: 'expense_approvals' }
  );
  assert.equal(mutateRes.success, true);
  assert.ok(mutateRes.proof.authorizeTxId, 'Mutation must settle authorizeTxId');
  assert.ok(mutateRes.proof.auditTxId, 'Mutation must settle auditTxId');
  settledTxIds.push(mutateRes.proof.authorizeTxId!, mutateRes.proof.auditTxId!);

  // 3. Adversarial out-of-scope read rejection
  await assert.rejects(
    () =>
      shield.query(
        readConnId,
        ['row_id', 'salary', 'credit_card_hash'],
        { params: { table: 'customer_accounts', limit: 2 } }
      ),
    (err: unknown) => err instanceof KeyholePolicyViolationError && (err.statusCode === 403 || err.statusCode === 423)
  );

  // 4. Adversarial replay nullifier attack
  const deterministicNonce = crypto.randomBytes(32).toString('hex');
  const firstCall = await shield.query(
    readConnId,
    ['row_id', 'customer_tier'],
    { nonce: deterministicNonce, params: { table: 'customer_accounts', limit: 1 } }
  );
  assert.ok(firstCall.proof.authorizeTxId);
  settledTxIds.push(firstCall.proof.authorizeTxId!, firstCall.proof.auditTxId!);

  await assert.rejects(
    () =>
      shield.query(
        readConnId,
        ['row_id', 'customer_tier'],
        { nonce: deterministicNonce, params: { table: 'customer_accounts', limit: 1 } }
      ),
    (err: unknown) => err instanceof KeyholePolicyViolationError && err.statusCode >= 400
  );

  // 5. Adversarial budget exhaustion
  await assert.rejects(
    () =>
      shield.query(
        readConnId,
        ['row_id', 'customer_tier'],
        { actionCost: 999_999_999, params: { table: 'customer_accounts', limit: 1 } }
      ),
    (err: unknown) => err instanceof KeyholePolicyViolationError && err.statusCode >= 400
  );

  // 6. Emergency kill switch (if admin credentials provided)
  const adminToken = await getAdminToken();
  if (adminToken) {
    const tripRes = await fetch(`${GATEWAY_URL}/api/midnight/admin/kill-switch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });
    assert.equal(tripRes.ok, true, 'Admin kill-switch activation must succeed');

    try {
      await assert.rejects(
        () =>
          shield.query(
            readConnId,
            ['row_id', 'customer_tier'],
            { params: { table: 'customer_accounts', limit: 1 } }
          ),
        (err: unknown) => err instanceof KeyholePolicyViolationError && err.statusCode >= 400
      );
    } finally {
      const restoreRes = await fetch(`${GATEWAY_URL}/api/midnight/admin/restore-kill-switch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        }
      });
      assert.equal(restoreRes.ok, true, 'Admin kill-switch restore must succeed');
    }
  }

  // 7. Verify settled tx IDs resolve on live Midnight Indexer
  for (const txId of settledTxIds) {
    const found = await verifyTxOnIndexer(txId);
    assert.equal(found, true, `Transaction ${txId} must resolve on live Midnight Indexer (${INDEXER_URL})`);
  }
});
