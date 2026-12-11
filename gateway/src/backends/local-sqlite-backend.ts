import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ReconciliationStatus = 'SETTLED' | 'ROLLED_BACK' | 'PENDING_AUDIT';

export interface CustomerAccountRow {
  id: string;
  row_id: string;
  customer_tier: string;
  subscription_status: string;
  region: string;
  last_active_date: string;
  credit_card_hash: string;
  pii_address: string;
  salary: string;
  passwords: string;
}

export interface ExpenseApprovalRow {
  id: string;
  vendor: string;
  subject: string;
  amount_cents: number;
  status: string;
  approved_by: string;
  tx_id: string | null;
  created_at: string;
}

export interface PolicyMerkleLeafRow {
  policy_id: string;
  leaf_index: number;
  leaf_hash: string;
  policy_leaf_json: string;
  register_tx_id: string;
  status: 'active' | 'paused' | 'revoked';
  updated_at: string;
}

export interface StoredUserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  role: string;
  email_verified: number;
  created_at: string;
}

export interface StoredApiKeyRecord {
  id: string;
  user_id: string;
  email: string;
  name: string;
  role: string;
  key_prefix: string;
  key_hash: string;
  label: string;
  created_at: string;
}

export interface StoredAuditEventRow {
  id: string;
  timestamp: string;
  connection_id: string;
  policy_name: string;
  connector_id: string;
  type: 'COMPLIANT' | 'BLOCKED';
  reason: string;
  requested_fields_json: string;
  allowed_fields_json: string;
  delivered_field_count: number;
  record_count: number;
  proof_id: string | null;
  authorize_tx_id: string | null;
  audit_tx_id: string | null;
  midnight_tx_id: string | null;
  nullifier: string | null;
  disclosure_claim: string | null;
  redacted_payload_hash?: string | null;
  compliance_tag?: string | null;
  reconciliation_status: ReconciliationStatus;
  client_ip: string | null;
}

export interface ExpenseMutationInput {
  id?: string;
  vendor: string;
  subject: string;
  amount_cents: number;
  status?: string;
  approved_by: string;
  tx_id?: string | null;
  created_at?: string;
}

const CUSTOMER_ACCOUNT_COLUMNS = new Set([
  'id',
  'row_id',
  'customer_tier',
  'subscription_status',
  'region',
  'last_active_date',
  'credit_card_hash',
  'pii_address',
  'salary',
  'passwords'
]);

const EXPENSE_APPROVAL_COLUMNS = new Set([
  'id',
  'vendor',
  'subject',
  'amount_cents',
  'status',
  'approved_by',
  'tx_id',
  'created_at'
]);

export function hashSecretScrypt(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifySecretScrypt(secret: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export class LocalSqliteBackend {
  public readonly dbPath: string;
  private db: DatabaseSync;
  private txActive = false;

  constructor(dbPath: string = ':memory:') {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      const dir = path.dirname(path.resolve(dbPath));
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    this.db = new DatabaseSync(dbPath);
    this.initializeSchema();
    this.seedInitialData();
  }

  private initializeSchema(): void {
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS customer_accounts (
        id TEXT PRIMARY KEY,
        row_id TEXT NOT NULL UNIQUE,
        customer_tier TEXT NOT NULL,
        subscription_status TEXT NOT NULL,
        region TEXT NOT NULL,
        last_active_date TEXT NOT NULL,
        credit_card_hash TEXT NOT NULL,
        pii_address TEXT NOT NULL,
        salary TEXT NOT NULL,
        passwords TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS expense_approvals (
        id TEXT PRIMARY KEY,
        vendor TEXT NOT NULL,
        subject TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        status TEXT NOT NULL,
        approved_by TEXT NOT NULL,
        tx_id TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS policies (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        connector_id TEXT NOT NULL,
        description TEXT NOT NULL,
        allowed_fields_json TEXT NOT NULL,
        allowed_labels_json TEXT NOT NULL,
        max_records INTEGER NOT NULL,
        min_allowed_timestamp INTEGER NOT NULL DEFAULT 0,
        budget_cap INTEGER NOT NULL DEFAULT 1000,
        allow_mutation INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        expires_at TEXT,
        canary_enabled INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS policy_merkle_leaves (
        policy_id TEXT PRIMARY KEY,
        leaf_index INTEGER NOT NULL UNIQUE,
        leaf_hash TEXT NOT NULL,
        policy_leaf_json TEXT NOT NULL,
        register_tx_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        key_prefix TEXT NOT NULL UNIQUE,
        key_hash TEXT NOT NULL,
        label TEXT NOT NULL,
        created_at TEXT NOT NULL,
        revoked_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS audit_events (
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
        redacted_payload_hash TEXT,
        compliance_tag TEXT,
        reconciliation_status TEXT NOT NULL DEFAULT 'SETTLED',
        client_ip TEXT
      );
    `);

    const auditCols = this.db.prepare('PRAGMA table_info(audit_events)').all() as Array<{ name: string }>;
    const auditColNames = new Set(auditCols.map((c) => c.name));
    if (!auditColNames.has('redacted_payload_hash')) {
      this.db.exec('ALTER TABLE audit_events ADD COLUMN redacted_payload_hash TEXT;');
    }
    if (!auditColNames.has('compliance_tag')) {
      this.db.exec('ALTER TABLE audit_events ADD COLUMN compliance_tag TEXT;');
    }
  }

  private seedInitialData(): void {
    const countRow = this.db.prepare('SELECT COUNT(*) as cnt FROM customer_accounts').get() as {
      cnt: number;
    };

    if ((countRow?.cnt ?? 0) === 0) {
      const insertCustomer = this.db.prepare(`
        INSERT INTO customer_accounts (
          id, row_id, customer_tier, subscription_status, region,
          last_active_date, credit_card_hash, pii_address, salary, passwords
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const seedCustomers: CustomerAccountRow[] = [
        {
          id: 'cust_row_8801',
          row_id: 'cust_row_8801',
          customer_tier: 'Enterprise Tier 1',
          subscription_status: 'ACTIVE_PAID',
          region: 'us-east-1',
          last_active_date: '2026-08-27T18:22:00Z',
          credit_card_hash: 'sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
          pii_address: '742 Evergreen Terrace, Springfield, OR',
          salary: '$185,000.00 USD',
          passwords: 'scrypt:sealed:confidential_credential_material_1'
        },
        {
          id: 'cust_row_8802',
          row_id: 'cust_row_8802',
          customer_tier: 'Growth Tier',
          subscription_status: 'ACTIVE_TRIAL',
          region: 'eu-central-1',
          last_active_date: '2026-08-28T04:10:00Z',
          credit_card_hash: 'sha256:4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
          pii_address: '10 Downing Street, London, UK',
          salary: '£140,000.00 GBP',
          passwords: 'scrypt:sealed:confidential_credential_material_2'
        },
        {
          id: 'cust_row_8803',
          row_id: 'cust_row_8803',
          customer_tier: 'Enterprise Global',
          subscription_status: 'ACTIVE_PAID',
          region: 'ap-southeast-1',
          last_active_date: '2026-09-01T11:45:00Z',
          credit_card_hash: 'sha256:ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d',
          pii_address: '1 Marina Boulevard, Singapore',
          salary: '$210,000.00 SGD',
          passwords: 'scrypt:sealed:confidential_credential_material_3'
        }
      ];

      for (const row of seedCustomers) {
        insertCustomer.run(
          row.id,
          row.row_id,
          row.customer_tier,
          row.subscription_status,
          row.region,
          row.last_active_date,
          row.credit_card_hash,
          row.pii_address,
          row.salary,
          row.passwords
        );
      }
    }

    const expCountRow = this.db.prepare('SELECT COUNT(*) as cnt FROM expense_approvals').get() as {
      cnt: number;
    };
    if ((expCountRow?.cnt ?? 0) === 0) {
      this.db
        .prepare(
          `INSERT INTO expense_approvals (id, vendor, subject, amount_cents, status, approved_by, tx_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          'exp_seed_001',
          'DigitalOcean',
          'Cloud Infrastructure Invoice #DO-2026-01',
          1200,
          'APPROVED',
          'system_seed',
          null,
          '2026-08-25T10:00:00Z'
        );
    }
  }

  public queryCustomerAccounts(
    requestedFields: string[] = ['row_id', 'customer_tier', 'subscription_status', 'region'],
    maxResults = 25
  ): Record<string, any>[] {
    const safeFields = requestedFields
      .map((f) => f.toLowerCase().trim())
      .filter((f) => CUSTOMER_ACCOUNT_COLUMNS.has(f));

    if (safeFields.length === 0) {
      throw new Error('No valid customer_accounts columns requested.');
    }

    const limit = Math.max(1, Math.min(100, Number(maxResults) || 25));
    const sql = `SELECT ${safeFields.join(', ')} FROM customer_accounts ORDER BY row_id ASC LIMIT ?`;
    return this.db.prepare(sql).all(limit) as Record<string, any>[];
  }

  public queryExpenseApprovals(
    requestedFields: string[] = [
      'id',
      'vendor',
      'subject',
      'amount_cents',
      'status',
      'approved_by',
      'tx_id',
      'created_at'
    ],
    maxResults = 25
  ): Record<string, any>[] {
    const safeFields = requestedFields
      .map((f) => f.toLowerCase().trim())
      .filter((f) => EXPENSE_APPROVAL_COLUMNS.has(f));

    if (safeFields.length === 0) {
      throw new Error('No valid expense_approvals columns requested.');
    }

    const limit = Math.max(1, Math.min(100, Number(maxResults) || 25));
    const sql = `SELECT ${safeFields.join(', ')} FROM expense_approvals ORDER BY created_at DESC LIMIT ?`;
    return this.db.prepare(sql).all(limit) as Record<string, any>[];
  }

  public beginImmediate(): void {
    if (this.txActive) {
      throw new Error('SQLite transaction already active on this connection.');
    }
    this.db.exec('BEGIN IMMEDIATE;');
    this.txActive = true;
  }

  public commitTransaction(): void {
    if (!this.txActive) return;
    this.db.exec('COMMIT;');
    this.txActive = false;
  }

  public rollbackTransaction(): void {
    if (!this.txActive) return;
    try {
      this.db.exec('ROLLBACK;');
    } finally {
      this.txActive = false;
    }
  }

  public isTransactionActive(): boolean {
    return this.txActive;
  }

  public insertExpenseApproval(input: ExpenseMutationInput): ExpenseApprovalRow {
    const row: ExpenseApprovalRow = {
      id: input.id || `exp_${crypto.randomBytes(6).toString('hex')}`,
      vendor: input.vendor,
      subject: input.subject,
      amount_cents: Math.trunc(input.amount_cents),
      status: input.status || 'APPROVED',
      approved_by: input.approved_by,
      tx_id: input.tx_id ?? null,
      created_at: input.created_at || new Date().toISOString()
    };

    this.db
      .prepare(
        `INSERT INTO expense_approvals (id, vendor, subject, amount_cents, status, approved_by, tx_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        row.id,
        row.vendor,
        row.subject,
        row.amount_cents,
        row.status,
        row.approved_by,
        row.tx_id,
        row.created_at
      );

    return row;
  }

  public updateExpenseApprovalTxId(id: string, txId: string): void {
    this.db.prepare('UPDATE expense_approvals SET tx_id = ? WHERE id = ?').run(txId, id);
  }

  public getExpenseApprovalById(id: string): ExpenseApprovalRow | undefined {
    const row = this.db.prepare('SELECT * FROM expense_approvals WHERE id = ?').get(id) as
      | ExpenseApprovalRow
      | undefined;
    return row;
  }

  public upsertPolicy(row: {
    id: string;
    name: string;
    connectorId: string;
    description: string;
    allowedFields: string[];
    allowedLabels?: string[];
    maxMessageCount?: number;
    minAllowedTimestamp?: number;
    budgetCap?: number;
    allowMutation?: boolean;
    status: 'active' | 'paused' | 'revoked';
    expiresAt?: string | null;
    canaryEnabled?: boolean;
    createdAt?: string;
  }): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO policies (
          id, name, connector_id, description, allowed_fields_json, allowed_labels_json,
          max_records, min_allowed_timestamp, budget_cap, allow_mutation, status,
          expires_at, canary_enabled, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          connector_id = excluded.connector_id,
          description = excluded.description,
          allowed_fields_json = excluded.allowed_fields_json,
          allowed_labels_json = excluded.allowed_labels_json,
          max_records = excluded.max_records,
          min_allowed_timestamp = excluded.min_allowed_timestamp,
          budget_cap = excluded.budget_cap,
          allow_mutation = excluded.allow_mutation,
          status = excluded.status,
          expires_at = excluded.expires_at,
          canary_enabled = excluded.canary_enabled,
          updated_at = excluded.updated_at`
      )
      .run(
        row.id,
        row.name,
        row.connectorId,
        row.description || '',
        JSON.stringify(row.allowedFields || []),
        JSON.stringify(row.allowedLabels || []),
        row.maxMessageCount ?? 20,
        row.minAllowedTimestamp ?? 0,
        row.budgetCap ?? 1000,
        row.allowMutation ? 1 : 0,
        row.status || 'active',
        row.expiresAt ?? null,
        row.canaryEnabled !== false ? 1 : 0,
        row.createdAt || now,
        now
      );
  }

  public getAllPolicies(): any[] {
    return this.db.prepare('SELECT * FROM policies ORDER BY created_at ASC').all();
  }

  public updatePolicyStatus(id: string, status: 'active' | 'paused' | 'revoked'): void {
    this.db
      .prepare('UPDATE policies SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
  }

  public deletePolicy(id: string): boolean {
    const info = this.db.prepare('DELETE FROM policies WHERE id = ?').run(id);
    return Number(info.changes) > 0;
  }

  public upsertPolicyMerkleLeaf(leaf: {
    policyId: string;
    leafIndex: number;
    leafHash: string;
    policyLeafJson: string;
    registerTxId: string;
    status: 'active' | 'paused' | 'revoked';
  }): void {
    this.db
      .prepare(
        `INSERT INTO policy_merkle_leaves (
          policy_id, leaf_index, leaf_hash, policy_leaf_json, register_tx_id, status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(policy_id) DO UPDATE SET
          leaf_index = excluded.leaf_index,
          leaf_hash = excluded.leaf_hash,
          policy_leaf_json = excluded.policy_leaf_json,
          register_tx_id = excluded.register_tx_id,
          status = excluded.status,
          updated_at = excluded.updated_at`
      )
      .run(
        leaf.policyId,
        leaf.leafIndex,
        leaf.leafHash,
        leaf.policyLeafJson,
        leaf.registerTxId,
        leaf.status,
        new Date().toISOString()
      );
  }

  public getAllPolicyMerkleLeaves(): PolicyMerkleLeafRow[] {
    return this.db
      .prepare('SELECT * FROM policy_merkle_leaves ORDER BY leaf_index ASC')
      .all() as unknown as PolicyMerkleLeafRow[];
  }

  public getPolicyMerkleLeaf(policyId: string): PolicyMerkleLeafRow | undefined {
    return this.db
      .prepare('SELECT * FROM policy_merkle_leaves WHERE policy_id = ?')
      .get(policyId) as PolicyMerkleLeafRow | undefined;
  }

  public updatePolicyMerkleLeafStatus(
    policyId: string,
    status: 'active' | 'paused' | 'revoked'
  ): void {
    this.db
      .prepare('UPDATE policy_merkle_leaves SET status = ?, updated_at = ? WHERE policy_id = ?')
      .run(status, new Date().toISOString(), policyId);
  }

  public getNextLeafIndex(): number {
    const row = this.db
      .prepare('SELECT COALESCE(MAX(leaf_index), -1) as max_idx FROM policy_merkle_leaves')
      .get() as { max_idx: number };
    return Number(row?.max_idx ?? -1) + 1;
  }

  // --- Users & API Keys ---

  public createUser(user: {
    id?: string;
    email: string;
    password: string;
    name: string;
    role: string;
    emailVerified?: boolean;
  }): StoredUserRow {
    const cleanEmail = user.email.toLowerCase().trim();
    const row: StoredUserRow = {
      id: user.id || `usr_${crypto.randomBytes(6).toString('hex')}`,
      email: cleanEmail,
      password_hash: hashSecretScrypt(user.password),
      name: user.name.trim(),
      role: user.role,
      email_verified: user.emailVerified === false ? 0 : 1,
      created_at: new Date().toISOString()
    };

    this.db
      .prepare(
        `INSERT INTO users (id, email, password_hash, name, role, email_verified, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        row.id,
        row.email,
        row.password_hash,
        row.name,
        row.role,
        row.email_verified,
        row.created_at
      );

    return row;
  }

  public upsertUserWithPasswordHash(user: {
    id: string;
    email: string;
    passwordHash: string;
    name: string;
    role: string;
    emailVerified?: boolean;
  }): void {
    const cleanEmail = user.email.toLowerCase().trim();
    this.db
      .prepare(
        `INSERT INTO users (id, email, password_hash, name, role, email_verified, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(email) DO UPDATE SET
           password_hash = excluded.password_hash,
           name = excluded.name,
           role = excluded.role,
           email_verified = excluded.email_verified`
      )
      .run(
        user.id,
        cleanEmail,
        user.passwordHash,
        user.name,
        user.role,
        user.emailVerified === false ? 0 : 1,
        new Date().toISOString()
      );
  }

  public getUserByEmail(email: string): StoredUserRow | undefined {
    return this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.toLowerCase().trim()) as StoredUserRow | undefined;
  }

  public getUserById(id: string): StoredUserRow | undefined {
    return this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | StoredUserRow
      | undefined;
  }

  public updateUserProfile(email: string, name: string, role: string): void {
    this.db
      .prepare('UPDATE users SET name = ?, role = ? WHERE email = ?')
      .run(name.trim(), role, email.toLowerCase().trim());
  }

  public updateUserPassword(email: string, newPassword: string): void {
    const newHash = hashSecretScrypt(newPassword);
    this.db
      .prepare('UPDATE users SET password_hash = ? WHERE email = ?')
      .run(newHash, email.toLowerCase().trim());
  }

  public issueApiKey(userId: string, label = 'default'): { apiKey: string; keyPrefix: string; id: string } {
    const keyId = crypto.randomBytes(4).toString('hex');
    const secret = crypto.randomBytes(24).toString('hex');
    const keyPrefix = `kh_live_${keyId}`;
    const apiKey = `${keyPrefix}_${secret}`;
    const keyHash = hashSecretScrypt(apiKey);
    const id = `key_${crypto.randomBytes(6).toString('hex')}`;

    this.db
      .prepare(
        `INSERT INTO api_keys (id, user_id, key_prefix, key_hash, label, created_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(id, userId, keyPrefix, keyHash, label, new Date().toISOString());

    return { apiKey, keyPrefix, id };
  }

  public verifyApiKey(rawKey: string): StoredApiKeyRecord | null {
    if (!rawKey || !rawKey.startsWith('kh_live_')) return null;
    const parts = rawKey.split('_');
    if (parts.length < 4) return null;
    const keyPrefix = `${parts[0]}_${parts[1]}_${parts[2]}`;

    const row = this.db
      .prepare(
        `SELECT ak.id, ak.user_id, u.email, u.name, u.role, ak.key_prefix, ak.key_hash, ak.label, ak.created_at
         FROM api_keys ak
         JOIN users u ON ak.user_id = u.id
         WHERE ak.key_prefix = ? AND ak.revoked_at IS NULL`
      )
      .get(keyPrefix) as StoredApiKeyRecord | undefined;

    if (!row) return null;
    if (!verifySecretScrypt(rawKey, row.key_hash)) {
      return null;
    }
    return row;
  }

  public revokeUserApiKeys(userId: string): void {
    this.db
      .prepare('UPDATE api_keys SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
      .run(new Date().toISOString(), userId);
  }

  // --- Audit Events ---

  public insertAuditEvent(event: StoredAuditEventRow): void {
    this.db
      .prepare(
        `INSERT INTO audit_events (
          id, timestamp, connection_id, policy_name, connector_id, type, reason,
          requested_fields_json, allowed_fields_json, delivered_field_count, record_count,
          proof_id, authorize_tx_id, audit_tx_id, midnight_tx_id, nullifier,
          disclosure_claim, redacted_payload_hash, compliance_tag, reconciliation_status, client_ip
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        event.id,
        event.timestamp,
        event.connection_id,
        event.policy_name,
        event.connector_id,
        event.type,
        event.reason,
        event.requested_fields_json,
        event.allowed_fields_json,
        event.delivered_field_count,
        event.record_count,
        event.proof_id,
        event.authorize_tx_id,
        event.audit_tx_id,
        event.midnight_tx_id,
        event.nullifier,
        event.disclosure_claim,
        event.redacted_payload_hash ?? null,
        event.compliance_tag ?? null,
        event.reconciliation_status,
        event.client_ip
      );
  }

  public getAuditEvents(limit = 100): StoredAuditEventRow[] {
    const safeLimit = Math.max(1, Math.min(1000, Number(limit) || 100));
    return this.db
      .prepare('SELECT * FROM audit_events ORDER BY timestamp DESC, rowid DESC LIMIT ?')
      .all(safeLimit) as unknown as StoredAuditEventRow[];
  }

  public getAuditEventByNullifier(nullifier: string): StoredAuditEventRow | undefined {
    return this.db
      .prepare('SELECT * FROM audit_events WHERE nullifier = ? ORDER BY rowid DESC LIMIT 1')
      .get(nullifier) as StoredAuditEventRow | undefined;
  }

  public clearAuditEvents(): void {
    this.db.prepare('DELETE FROM audit_events').run();
  }

  public close(): void {
    if (this.txActive) {
      this.rollbackTransaction();
    }
    this.db.close();
  }
}
