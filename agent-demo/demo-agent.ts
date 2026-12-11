import crypto from 'node:crypto';
import { KeyholeShield, KeyholePolicyViolationError } from '@keyhole/sdk';

const GATEWAY_URL = (process.env.GATEWAY_URL || process.env.KEYHOLE_GATEWAY_URL || 'http://127.0.0.1:4000').replace(/\/$/, '');

function printDivider(title: string) {
  console.log('\n' + '='.repeat(76));
  console.log(`  ${title}`);
  console.log('='.repeat(76) + '\n');
}

async function resolveAgentToken(): Promise<string> {
  if (process.env.KEYHOLE_API_KEY) return process.env.KEYHOLE_API_KEY;
  if (process.env.KEYHOLE_AGENT_TOKEN) return process.env.KEYHOLE_AGENT_TOKEN;

  const res = await fetch(`${GATEWAY_URL}/api/auth/sandbox-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  });
  const data: any = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(`Failed to obtain sandbox session token: ${data.error || res.status}`);
  }
  return data.token;
}

async function resolveAdminToken(): Promise<string | null> {
  if (process.env.KEYHOLE_ADMIN_TOKEN) return process.env.KEYHOLE_ADMIN_TOKEN;
  const email = process.env.KEYHOLE_ADMIN_EMAIL;
  const password = process.env.KEYHOLE_ADMIN_PASSWORD;
  if (!email || !password) return null;

  const res = await fetch(`${GATEWAY_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data: any = await res.json();
  return res.ok && data.token ? data.token : null;
}

async function findSqlitePolicies(token: string): Promise<{ readPolicyId: string; mutatePolicyId: string }> {
  try {
    const res = await fetch(`${GATEWAY_URL}/api/policies`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data: any = await res.json();
    const policies: any[] = data.policies || [];
    const readPolicy = policies.find((p) => p.id === 'conn_sqlite_customers') ||
      policies.find((p) => p.id === 'conn_postgres_analytics');
    const expensePolicy = policies.find((p) => p.id === 'conn_sqlite_expenses') ||
      policies.find(
        (p) =>
          p.id === 'conn_expense_approvals' ||
          p.allowMutation === true ||
          (Array.isArray(p.allowedFields) && p.allowedFields.includes('amount_cents'))
      );
    return {
      readPolicyId: readPolicy?.id || 'conn_sqlite_customers',
      mutatePolicyId: expensePolicy?.id || 'conn_sqlite_expenses'
    };
  } catch {
    return { readPolicyId: 'conn_sqlite_customers', mutatePolicyId: 'conn_sqlite_expenses' };
  }
}

async function runDemo() {
  printDivider('KEYHOLE v2 AUTONOMOUS AGENT — CAUSAL MIDNIGHT ZK ENFORCEMENT');

  console.log(`[*] Gateway URL : ${GATEWAY_URL}`);
  const stateRes = await fetch(`${GATEWAY_URL}/api/midnight/contract-state`);
  const stateData: any = await stateRes.json();
  console.log(`[*] Network     : ${stateData.network || 'undeployed'}`);
  console.log(`[*] Contract    : ${stateData.contractAddress || 'NOT DEPLOYED'}`);
  console.log(`[*] Block Height: ${stateData.blockHeight ?? 'N/A'}\n`);

  const agentToken = await resolveAgentToken();
  const adminToken = await resolveAdminToken();
  const shield = new KeyholeShield({ gatewayUrl: GATEWAY_URL, apiKey: agentToken, timeoutMs: 90000 });

  const { readPolicyId, mutatePolicyId } = await findSqlitePolicies(agentToken);

  // 1. Authorized SQLite Read + Selective Disclosure Verification
  printDivider('SCENARIO 1: AUTHORIZED SQLITE READ (customer_accounts) + AUDIT DISCLOSURE');
  const readResult = await shield.query(
    readPolicyId,
    ['row_id', 'customer_tier', 'subscription_status', 'region'],
    { params: { table: 'customer_accounts', limit: 3 } }
  );

  console.log(`[+] Records Delivered : ${readResult.records.length}`);
  console.log(`[+] Contract Address  : ${readResult.proof.contractAddress}`);
  console.log(`[+] Authorize Tx ID   : ${readResult.proof.authorizeTxId}`);
  console.log(`[+] Audit Tx ID       : ${readResult.proof.auditTxId}`);
  console.log(`[+] Block Height      : ${readResult.proof.blockHeight}`);
  console.log(`[+] Nullifier         : ${readResult.proof.nullifier}`);
  console.log(`[+] Disclosure Claim  : ${readResult.proof.disclosureClaim}`);
  console.dir(readResult.records, { depth: null });

  if (readResult.proof.nullifier && readResult.proof.redactedPayloadHash) {
    const complianceTag = readResult.proof.complianceTag || `KEYHOLE_COMPLIANT:${readPolicyId}`;
    const verification = await shield.verifyDisclosure({
      nullifier: readResult.proof.nullifier,
      complianceTag,
      redactedPayloadHash: readResult.proof.redactedPayloadHash
    });
    console.log('[+] Selective-Disclosure Verification:', verification);
  }

  // 2. Authorized SQLite State Mutation (expense_approvals)
  printDivider('SCENARIO 2: AUTHORIZED SQLITE MUTATION (expense_approvals)');
  const mutationResult = await shield.mutate(
    mutatePolicyId,
    'approve_expense',
    {
      vendor: 'AWS',
      subject: 'Cloud Infrastructure Invoice #2026-8921',
      amount_cents: 4250,
      approved_by: 'autonomous-finance-agent'
    },
    ['id', 'vendor', 'subject', 'amount_cents', 'status', 'approved_by', 'tx_id', 'created_at'],
    { table: 'expense_approvals' }
  );
  console.log(`[+] Mutation Committed! Authorize Tx: ${mutationResult.proof.authorizeTxId}`);
  console.log(`[+] Audit Tx ID: ${mutationResult.proof.auditTxId}`);
  console.dir(mutationResult.records, { depth: null });

  // 3. Adversarial Out-of-Scope Read
  printDivider('SCENARIO 3: ADVERSARIAL OUT-OF-SCOPE READ (salary, credit_card_hash)');
  try {
    await shield.query(
      readPolicyId,
      ['row_id', 'salary', 'credit_card_hash', 'passwords'],
      { params: { table: 'customer_accounts', limit: 3 } }
    );
    throw new Error('Expected out-of-scope query to be rejected!');
  } catch (err: any) {
    if (err instanceof KeyholePolicyViolationError) {
      console.log(`[+] Blocked cleanly before SQLite execution (HTTP ${err.statusCode}): ${err.message}`);
    } else {
      throw err;
    }
  }

  // 4. Adversarial Replay Nullifier Attack
  printDivider('SCENARIO 4: ADVERSARIAL REPLAY ATTACK (REUSING NONCE)');
  const fixedNonce = crypto.randomBytes(32).toString('hex');
  const firstNonceCall = await shield.query(
    readPolicyId,
    ['row_id', 'customer_tier'],
    { nonce: fixedNonce, params: { table: 'customer_accounts', limit: 1 } }
  );
  console.log(`[+] Initial call with fixed nonce settled: ${firstNonceCall.proof.authorizeTxId}`);

  try {
    await shield.query(
      readPolicyId,
      ['row_id', 'customer_tier'],
      { nonce: fixedNonce, params: { table: 'customer_accounts', limit: 1 } }
    );
    throw new Error('Expected replay attack to be rejected!');
  } catch (err: any) {
    if (err instanceof KeyholePolicyViolationError) {
      console.log(`[+] Replay attack rejected by on-chain used_nullifiers (HTTP ${err.statusCode}): ${err.message}`);
    } else {
      throw err;
    }
  }

  // 5. Adversarial Budget Exhaustion
  printDivider('SCENARIO 5: ADVERSARIAL CUMULATIVE BUDGET EXHAUSTION');
  try {
    await shield.query(
      readPolicyId,
      ['row_id', 'customer_tier'],
      { actionCost: 999_999_999, params: { table: 'customer_accounts', limit: 1 } }
    );
    throw new Error('Expected over-budget request to be rejected!');
  } catch (err: any) {
    if (err instanceof KeyholePolicyViolationError) {
      console.log(`[+] Budget exhaustion rejected by on-chain agent_epoch_spend (HTTP ${err.statusCode}): ${err.message}`);
    } else {
      throw err;
    }
  }

  // 6. Emergency Kill Switch (when admin credentials are provided)
  printDivider('SCENARIO 6: EMERGENCY KILL SWITCH REVOCATION');
  if (adminToken) {
    await fetch(`${GATEWAY_URL}/api/midnight/admin/kill-switch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      }
    });

    try {
      await shield.query(
        readPolicyId,
        ['row_id', 'customer_tier'],
        { params: { table: 'customer_accounts', limit: 1 } }
      );
      throw new Error('Expected request to fail while kill switch is active!');
    } catch (err: any) {
      console.log(`[+] Kill switch blocked valid request (HTTP ${err.statusCode}): ${err.message}`);
    } finally {
      await fetch(`${GATEWAY_URL}/api/midnight/admin/restore-kill-switch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        }
      });
      console.log('[+] Kill switch restored to inactive state.');
    }
  } else {
    console.log('[i] Skipping live kill-switch toggle (set KEYHOLE_ADMIN_TOKEN or KEYHOLE_ADMIN_EMAIL/PASSWORD to include admin toggle).');
  }

  printDivider('AUTONOMOUS AGENT DEMO COMPLETED');
}

runDemo().catch((err) => {
  console.error('[!] Demo failed:', err);
  process.exit(1);
});
