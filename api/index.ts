import crypto from 'node:crypto';

/**
 * Keyhole v2 — Hybrid Cloud Serverless Gateway (Vercel Functions)
 *
 * Provides 24/7 zero-cost cloud execution for the Dashboard, Live Sandbox,
 * Policy Engine, Canary Honeypot Defense, and Agent SDKs using deterministic
 * bitmask & field-projection enforcement.
 *
 * Trust Boundary:
 *   - Enforces strict field allowlists, canary traps (423), replay nonces,
 *     and server-side field projection in Node.js.
 *   - Does NOT claim on-chain Midnight settlement when no Midnight Node /
 *     Indexer / Proof Server is attached (`contractAddress: null`,
 *     `authorizeTxId: null`, `auditTxId: null`).
 */

interface PolicyRecord {
  id: string;
  name: string;
  connectorId: string;
  description: string;
  allowedFields: string[];
  maxMessageCount: number;
  minAllowedTimestamp: number;
  budgetCap: number;
  allowMutation: boolean;
  merkleLeafHash: string;
  createdAt: string;
}

interface AuditEventRecord {
  id: string;
  requestId: string;
  type: 'COMPLIANT' | 'BLOCKED' | 'INIT';
  connectionId: string;
  policyName: string;
  connectorId: string;
  requestedFields: string[];
  allowedFields: string[];
  deliveredFieldCount: number;
  isLiveSource: boolean;
  dataSource: string;
  timestamp: string;
  proofId?: string;
  nullifier?: string;
  policyCommitment?: string;
  responseCommitment?: string;
  redactedPayloadHash?: string;
  complianceTag?: string;
  proverEngine: 'deterministic-field-mask';
  authorizeTxId: null;
  auditTxId: null;
}

const CANONICAL_FIELD_INDEX: Record<string, number> = {
  id: 0,
  row_id: 0,
  lead_id: 0,
  page_id: 0,
  thread_id: 1,
  sender: 2,
  from: 2,
  sender_name: 2,
  author: 2,
  last_edited_by: 2,
  recipient: 3,
  to_recipients: 3,
  subject: 4,
  title: 4,
  issue_title: 4,
  page_title: 4,
  date: 5,
  received_time: 5,
  timestamp: 5,
  start_time: 5,
  created_date: 5,
  created_at: 5,
  snippet: 6,
  description: 6,
  labels: 7,
  state: 8,
  status: 8,
  subscription_status: 8,
  end_time: 9,
  location: 10,
  region: 10,
  attendees: 11,
  attendee_count: 12,
  channel_name: 13,
  repo_name: 14,
  customer_tier: 15,
  company: 16,
  amount_usd: 17,
  vendor: 18,
  category: 19,
  invoice_id: 20,
  // Sensitive / Canary fields (bits 24..31)
  body: 24,
  full_body: 24,
  body_content: 24,
  message_text: 24,
  page_content: 24,
  attachments: 25,
  files: 25,
  raw_payload: 26,
  m365_tokens: 26,
  dm_history: 27,
  threads: 27,
  source_code: 28,
  env_secrets: 29,
  private_keys: 29,
  credit_card_hash: 30,
  salary: 30,
  passwords: 30,
  ssn_tax_id: 31,
  revenue: 31
};

const CANARY_TRAP_FIELDS = new Set([
  '__canary_api_secret',
  '__canary_admin_token',
  '__canary_ssh_key',
  'canary_secret',
  'honeypot_token'
]);

const DEFAULT_POLICIES: PolicyRecord[] = [
  {
    id: 'conn_sqlite_customers',
    name: 'Enterprise Customer Accounts (Scoped)',
    connectorId: 'postgres',
    description: 'Allows customer tier, subscription status, and region while excluding PII and credentials.',
    allowedFields: ['row_id', 'customer_tier', 'subscription_status', 'region'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 1000,
    allowMutation: false,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'conn_sqlite_expenses',
    name: 'Vendor Expense Approval Ledger',
    connectorId: 'postgres',
    description: 'Scoped vendor expense verification and approval mutations within budget cap.',
    allowedFields: ['id', 'vendor', 'category', 'amount_usd', 'status', 'invoice_id'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 500,
    allowMutation: true,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'conn_receipts_bot',
    name: 'Gmail Vendor Invoice Scanner',
    connectorId: 'gmail',
    description: 'Permits sender, subject, and date for invoice triage while masking email bodies and attachments.',
    allowedFields: ['id', 'sender', 'subject', 'date'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 500,
    allowMutation: false,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'conn_calendar_scheduler',
    name: 'Google Calendar Availability',
    connectorId: 'gcal',
    description: 'Allows meeting title, start_time, end_time, and location while masking private agendas.',
    allowedFields: ['id', 'title', 'start_time', 'end_time', 'location'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 500,
    allowMutation: false,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'conn_m365_outlook',
    name: 'Microsoft 365 Executive Triage',
    connectorId: 'm365',
    description: 'Permits from, subject, and received_time while shielding full_body and m365_tokens.',
    allowedFields: ['id', 'from', 'subject', 'received_time'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 500,
    allowMutation: false,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  },
  {
    id: 'conn_slack_announcements',
    name: 'Slack Public Channel Reader',
    connectorId: 'slack',
    description: 'Permits channel_name, sender_name, and timestamp while blocking dm_history and message_text.',
    allowedFields: ['id', 'channel_name', 'sender_name', 'timestamp'],
    maxMessageCount: 10,
    minAllowedTimestamp: 0,
    budgetCap: 500,
    allowMutation: false,
    merkleLeafHash: '',
    createdAt: new Date().toISOString()
  }
];

const SANDBOX_RECORDS: Record<string, Record<string, any>[]> = {
  postgres: [
    {
      row_id: 'cust_8801',
      id: 'exp_101',
      vendor: 'Amazon Web Services',
      category: 'cloud_infra',
      amount_usd: 42.5,
      invoice_id: 'INV-2026-8921',
      status: 'APPROVED',
      customer_tier: 'Enterprise Tier 1',
      subscription_status: 'ACTIVE_PAID',
      region: 'us-east-1',
      credit_card_hash: '[REDACTED]',
      salary: '[REDACTED]',
      passwords: '[REDACTED]'
    },
    {
      row_id: 'cust_8802',
      id: 'exp_102',
      vendor: 'Cloudflare Zero Trust',
      category: 'security',
      amount_usd: 25.0,
      invoice_id: 'INV-2026-8940',
      status: 'APPROVED',
      customer_tier: 'Enterprise Tier 1',
      subscription_status: 'ACTIVE_PAID',
      region: 'eu-west-1',
      credit_card_hash: '[REDACTED]',
      salary: '[REDACTED]',
      passwords: '[REDACTED]'
    }
  ],
  gmail: [
    {
      id: 'msg_901',
      sender: 'billing@aws.amazon.com',
      subject: 'AWS Invoice #2026-8921 ($42.50 USD)',
      date: '2026-12-01T14:32:00Z',
      body: '[REDACTED]',
      attachments: '[REDACTED]'
    },
    {
      id: 'msg_902',
      sender: 'finance@stripe.com',
      subject: 'Monthly Settlement Receipt #ST-4402',
      date: '2026-12-03T09:15:00Z',
      body: '[REDACTED]',
      attachments: '[REDACTED]'
    }
  ],
  gcal: [
    {
      id: 'ev_101',
      title: 'Zero-Trust Architecture Review',
      start_time: '2026-12-14T10:00:00Z',
      end_time: '2026-12-14T10:45:00Z',
      location: 'Google Meet'
    }
  ],
  m365: [
    {
      id: 'm365_01',
      from: 'billing@microsoft.com',
      subject: 'Azure Enterprise Agreement Invoice #MS-9921',
      received_time: '2026-12-02T04:12:00Z'
    }
  ],
  slack: [
    {
      id: 'slk_01',
      channel_name: '#announcements',
      sender_name: 'Security Ops',
      timestamp: '2026-12-10T07:15:00Z'
    }
  ]
};

// Warm serverless state
const runtimeSecret =
  process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32
    ? process.env.JWT_SECRET
    : crypto.createHash('sha256').update(process.env.VERCEL_URL || 'keyhole-cloud-gateway-2026').digest('hex');

function sha256Hex(input: string): string {
  return '0x' + crypto.createHash('sha256').update(input).digest('hex');
}

function computeMaskBigInt(fields: string[]): bigint {
  let mask = 0n;
  for (const raw of fields) {
    const f = raw.trim().toLowerCase();
    const idx = CANONICAL_FIELD_INDEX[f];
    if (idx !== undefined) {
      mask |= 1n << BigInt(idx);
    } else {
      // Unmapped fields map to high-bit 31 so strict policies reject unknown attributes
      mask |= 1n << 31n;
    }
  }
  return mask;
}

function toHexMask(mask: bigint): string {
  return '0x' + mask.toString(16).padStart(8, '0');
}

const policiesMap = new Map<string, PolicyRecord>();
for (const p of DEFAULT_POLICIES) {
  policiesMap.set(p.id, {
    ...p,
    merkleLeafHash: sha256Hex(`policy:${p.id}:${computeMaskBigInt(p.allowedFields).toString()}`)
  });
}

const auditEvents: AuditEventRecord[] = [];
const usedNonces = new Set<string>();
let globalKillSwitch = false;
let currentEpoch = 1;
let verificationCounter = 0;
let blockedCounter = 0;
const auditClaimRegistry = new Map<string, { complianceTag: string; redactedPayloadHash: string; timestamp: string }>();

function signJwt(payload: Record<string, any>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', runtimeSecret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): Record<string, any> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', runtimeSecret).update(`${header}.${body}`).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseBody(req: any): Promise<Record<string, any>> {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: any) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function getAuthContext(req: any): { authenticated: boolean; role: string; email: string } {
  const authHeader = String(req.headers?.authorization || '');
  const apiKey = String(req.headers?.['x-api-key'] || '');
  if (apiKey.startsWith('kh_live_')) {
    return { authenticated: true, role: 'agent', email: 'sdk-agent@keyhole.sec' };
  }
  if (authHeader.startsWith('Bearer ')) {
    const tok = authHeader.slice(7).trim();
    if (tok.startsWith('kh_live_')) {
      return { authenticated: true, role: 'agent', email: 'sdk-agent@keyhole.sec' };
    }
    const decoded = verifyJwt(tok);
    if (decoded) {
      return {
        authenticated: true,
        role: String(decoded.role || 'sandbox_agent'),
        email: String(decoded.email || 'sandbox@keyhole.sec')
      };
    }
  }
  return { authenticated: false, role: 'anonymous', email: '' };
}

function computeRootHex(): string {
  const hashes = Array.from(policiesMap.values()).map((p) => p.merkleLeafHash);
  return sha256Hex(hashes.join('|'));
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const fullUrl = new URL(req.url || '/', `https://${req.headers?.host || 'keyhole.techsangi.com.np'}`);
  const pathname = fullUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();

  // 1. Health & Runtime Mode
  if (pathname === '/api/health' && method === 'GET') {
    return res.status(200).json({
      status: 'healthy',
      mode: 'serverless-deterministic',
      timestamp: new Date().toISOString(),
      version: '2.0.0',
      midnightNetwork: 'serverless-cloud',
      contractAddress: null,
      merkleRoot: computeRootHex(),
      connectorsRegistered: ['sqlite_enterprise', 'gmail', 'gcal', 'm365', 'slack', 'github', 'postgres', 'salesforce', 'notion']
    });
  }

  // 2. Midnight Contract State (honest serverless diagnostic)
  if (pathname === '/api/midnight/contract-state' && method === 'GET') {
    return res.status(200).json({
      success: true,
      circuitStatus: 'serverless-deterministic-mode',
      proverEngine: 'deterministic-field-mask',
      contractAddress: null,
      networkId: 'cloud-serverless',
      blockHeight: null,
      localMerkleRoot: computeRootHex(),
      merkleLeafCount: policiesMap.size,
      ledgerState: {
        global_kill_switch: globalKillSwitch,
        current_epoch: String(currentEpoch),
        verification_counter: String(verificationCounter),
        blocked_or_revoked_counter: String(blockedCounter),
        policy_root: computeRootHex()
      }
    });
  }

  // 3. Policies
  if (pathname === '/api/policies' && method === 'GET') {
    return res.status(200).json({ success: true, policies: Array.from(policiesMap.values()) });
  }

  if (pathname === '/api/policies' && method === 'POST') {
    const auth = getAuthContext(req);
    if (!auth.authenticated) return res.status(401).json({ success: false, error: 'Authentication required' });
    const body = await parseBody(req);
    if (!body.id || !body.name || !Array.isArray(body.allowedFields)) {
      return res.status(400).json({ success: false, error: 'Missing required policy fields (id, name, allowedFields)' });
    }
    const record: PolicyRecord = {
      id: String(body.id),
      name: String(body.name),
      connectorId: String(body.connectorId || 'custom_rest'),
      description: String(body.description || ''),
      allowedFields: body.allowedFields.map(String),
      maxMessageCount: Number(body.maxMessageCount || 10),
      minAllowedTimestamp: Number(body.minAllowedTimestamp || 0),
      budgetCap: Number(body.budgetCap || 500),
      allowMutation: Boolean(body.allowMutation),
      merkleLeafHash: sha256Hex(`policy:${body.id}:${computeMaskBigInt(body.allowedFields).toString()}`),
      createdAt: new Date().toISOString()
    };
    policiesMap.set(record.id, record);
    return res.status(201).json({ success: true, policy: record });
  }

  if (pathname.startsWith('/api/policies/') && method === 'PUT') {
    const auth = getAuthContext(req);
    if (!auth.authenticated) return res.status(401).json({ success: false, error: 'Authentication required' });
    const id = pathname.replace('/api/policies/', '');
    const existing = policiesMap.get(id);
    if (!existing) return res.status(404).json({ success: false, error: 'Policy not found' });
    const body = await parseBody(req);
    const updated: PolicyRecord = {
      ...existing,
      name: body.name ? String(body.name) : existing.name,
      description: body.description !== undefined ? String(body.description) : existing.description,
      allowedFields: Array.isArray(body.allowedFields) ? body.allowedFields.map(String) : existing.allowedFields,
      maxMessageCount: body.maxMessageCount ? Number(body.maxMessageCount) : existing.maxMessageCount
    };
    updated.merkleLeafHash = sha256Hex(`policy:${updated.id}:${computeMaskBigInt(updated.allowedFields).toString()}`);
    policiesMap.set(id, updated);
    return res.status(200).json({ success: true, policy: updated });
  }

  // 4. Audit Logs & Events
  if (pathname === '/api/audit-logs' && method === 'GET') {
    const limit = Number(fullUrl.searchParams.get('limit') || 50);
    return res.status(200).json({ success: true, events: auditEvents.slice(0, limit) });
  }

  if (pathname === '/api/events' && method === 'DELETE') {
    const auth = getAuthContext(req);
    if (!auth.authenticated) return res.status(401).json({ success: false, error: 'Authentication required' });
    auditEvents.length = 0;
    return res.status(200).json({ success: true });
  }

  // 5. Connectors Status
  if (pathname === '/api/connectors/status' && method === 'GET') {
    return res.status(200).json({
      success: true,
      connectors: [
        { id: 'sqlite_enterprise', name: 'SQLite / Postgres Sandbox', status: 'ready', isLive: false },
        { id: 'gmail', name: 'Google Gmail', status: 'ready', isLive: false },
        { id: 'gcal', name: 'Google Calendar', status: 'ready', isLive: false },
        { id: 'm365', name: 'Microsoft 365', status: 'ready', isLive: false },
        { id: 'slack', name: 'Slack Enterprise', status: 'ready', isLive: false }
      ]
    });
  }

  // 6. Auth Endpoints
  if (pathname === '/api/auth/sandbox-session' && method === 'POST') {
    const token = signJwt({ role: 'sandbox_agent', email: 'sandbox-agent@keyhole.sec', name: 'Sandbox Agent' });
    return res.status(200).json({ success: true, token, role: 'sandbox_agent' });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const adminEmail = (process.env.KEYHOLE_ADMIN_EMAIL || 'admin@keyhole.sec').toLowerCase();
    const adminPassword = process.env.KEYHOLE_ADMIN_PASSWORD || '';
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' });
    }
    if (adminPassword && email === adminEmail && password === adminPassword) {
      const user = { id: 'usr_admin', name: 'Security Admin', email, role: 'admin' };
      return res.status(200).json({ success: true, user, token: signJwt(user) });
    }
    return res.status(401).json({
      success: false,
      error: 'Invalid credentials. Use Sandbox Session for public evaluation or configure KEYHOLE_ADMIN_PASSWORD.'
    });
  }

  if (pathname === '/api/auth/me' && method === 'GET') {
    const auth = getAuthContext(req);
    if (!auth.authenticated) return res.status(401).json({ success: false, error: 'Unauthorized' });
    return res.status(200).json({
      success: true,
      user: { id: 'usr_session', name: auth.role === 'admin' ? 'Security Admin' : 'Sandbox Agent', email: auth.email, role: auth.role }
    });
  }

  // 7. Pre-flight Bitmask Diagnostic
  if (pathname === '/api/circuit/simulate-proof' && method === 'POST') {
    const body = await parseBody(req);
    const allowedFields = Array.isArray(body.allowedFields) ? body.allowedFields.map(String) : [];
    const responseFields = Array.isArray(body.responseFields) ? body.responseFields.map(String) : [];
    const allowedMask = computeMaskBigInt(allowedFields);
    const responseMask = computeMaskBigInt(responseFields);
    const violationBits = responseMask & ~allowedMask;
    return res.status(200).json({
      success: true,
      proverEngine: 'deterministic-field-mask',
      allowedFieldMask: toHexMask(allowedMask),
      responseFieldMask: toHexMask(responseMask),
      violationBits: toHexMask(violationBits),
      isCompliant: violationBits === 0n
    });
  }

  // 8. Core Query / Mutate / Agent Execution
  if ((pathname === '/api/query' || pathname === '/api/mutate' || pathname === '/api/agent/run') && method === 'POST') {
    const auth = getAuthContext(req);
    if (!auth.authenticated) {
      return res.status(401).json({ success: false, error: 'Authentication required (Bearer JWT or X-API-Key)' });
    }

    if (globalKillSwitch) {
      blockedCounter += 1;
      return res.status(423).json({ success: false, error: 'Global Kill Switch is active. All agent actions are halted.' });
    }

    const body = await parseBody(req);
    let connectionId = String(body.connectionId || 'conn_sqlite_customers');
    let requestedFields: string[] = Array.isArray(body.requestedFields) ? body.requestedFields.map(String) : [];

    // Support /api/agent/run prompt routing
    if (pathname === '/api/agent/run') {
      const prompt = String(body.prompt || '').toLowerCase();
      if (connectionId === 'auto' || !policiesMap.has(connectionId)) {
        if (prompt.includes('gmail') || prompt.includes('email') || prompt.includes('invoice')) {
          connectionId = 'conn_receipts_bot';
        } else if (prompt.includes('slack') || prompt.includes('dm')) {
          connectionId = 'conn_slack_announcements';
        } else if (prompt.includes('m365') || prompt.includes('outlook')) {
          connectionId = 'conn_m365_outlook';
        } else {
          connectionId = 'conn_sqlite_customers';
        }
      }
      if (requestedFields.length === 0) {
        if (prompt.includes('__canary')) requestedFields = ['sender', '__canary_api_secret'];
        else if (prompt.includes('body') || prompt.includes('secret') || prompt.includes('password') || prompt.includes('salary')) {
          requestedFields = ['sender', 'body', 'passwords'];
        } else {
          requestedFields = [...(policiesMap.get(connectionId)?.allowedFields || ['id'])];
        }
      }
    }

    const policy = policiesMap.get(connectionId);
    if (!policy) {
      return res.status(404).json({ success: false, error: `Unknown policy connectionId: ${connectionId}` });
    }

    const nonce = body.nonce ? String(body.nonce) : crypto.randomUUID();
    if (usedNonces.has(`${policy.id}:${nonce}`)) {
      blockedCounter += 1;
      return res.status(403).json({ success: false, error: 'Replay detected: nonce has already been consumed.' });
    }

    // Canary Honeypot check
    const canaryHit = requestedFields.find((f) => CANARY_TRAP_FIELDS.has(f.toLowerCase()));
    if (canaryHit) {
      blockedCounter += 1;
      return res.status(423).json({
        success: false,
        error: `Security Quarantine (423): Canary honeypot field "${canaryHit}" was requested.`,
        canaryTriggered: true
      });
    }

    const allowedMask = computeMaskBigInt(policy.allowedFields);
    const requestedMask = computeMaskBigInt(requestedFields);
    const violationBits = requestedMask & ~allowedMask;
    const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const nullifier = sha256Hex(`nullifier:${policy.id}:${nonce}`);

    if (violationBits !== 0n || (pathname === '/api/mutate' && !policy.allowMutation)) {
      blockedCounter += 1;
      const evt: AuditEventRecord = {
        id: `evt_${Date.now()}`,
        requestId,
        type: 'BLOCKED',
        connectionId: policy.id,
        policyName: policy.name,
        connectorId: policy.connectorId,
        requestedFields,
        allowedFields: policy.allowedFields,
        deliveredFieldCount: 0,
        isLiveSource: false,
        dataSource: 'sandbox_dataset',
        timestamp: new Date().toISOString(),
        nullifier,
        proverEngine: 'deterministic-field-mask',
        authorizeTxId: null,
        auditTxId: null
      };
      auditEvents.unshift(evt);
      return res.status(403).json({
        success: false,
        error: `Policy Violation (403): Requested fields [${requestedFields.join(', ')}] exceed allowed perimeter [${policy.allowedFields.join(', ')}].`,
        allowedFields: policy.allowedFields,
        violationBits: toHexMask(violationBits)
      });
    }

    usedNonces.add(`${policy.id}:${nonce}`);
    verificationCounter += 1;

    const rawRows = SANDBOX_RECORDS[policy.connectorId] || SANDBOX_RECORDS.postgres;
    const projected = rawRows.slice(0, policy.maxMessageCount).map((row) => {
      const out: Record<string, any> = {};
      for (const field of requestedFields) {
        if (row[field] !== undefined) out[field] = row[field];
      }
      return out;
    });

    const redactedPayloadHash = sha256Hex(JSON.stringify(projected));
    const complianceTag = sha256Hex(`compliant:${policy.id}:${nullifier}`);
    auditClaimRegistry.set(nullifier, {
      complianceTag,
      redactedPayloadHash,
      timestamp: new Date().toISOString()
    });

    const proof = {
      proofId: `proof_${requestId}`,
      contractAddress: null,
      circuitName: 'deterministic_field_allowlist',
      policyCommitment: policy.merkleLeafHash,
      responseCommitment: redactedPayloadHash,
      rawUpstreamHash: sha256Hex(JSON.stringify(rawRows)),
      allowedFieldMask: toHexMask(allowedMask),
      responseFieldMask: toHexMask(requestedMask),
      violationBits: '0x00000000',
      isCompliant: true,
      timestamp: new Date().toISOString(),
      nullifier,
      complianceTag,
      redactedPayloadHash,
      authorizeTxId: null,
      auditTxId: null,
      proverEngine: 'deterministic-field-mask' as const
    };

    auditEvents.unshift({
      id: `evt_${Date.now()}`,
      requestId,
      type: 'COMPLIANT',
      connectionId: policy.id,
      policyName: policy.name,
      connectorId: policy.connectorId,
      requestedFields,
      allowedFields: policy.allowedFields,
      deliveredFieldCount: requestedFields.length,
      isLiveSource: false,
      dataSource: 'sandbox_dataset',
      timestamp: proof.timestamp,
      proofId: proof.proofId,
      nullifier,
      policyCommitment: proof.policyCommitment,
      responseCommitment: proof.responseCommitment,
      redactedPayloadHash,
      complianceTag,
      proverEngine: 'deterministic-field-mask',
      authorizeTxId: null,
      auditTxId: null
    });

    return res.status(200).json({
      success: true,
      requestId,
      connectionId: policy.id,
      policyName: policy.name,
      connectorId: policy.connectorId,
      operation: pathname === '/api/mutate' ? 'MUTATE' : 'QUERY',
      recordCount: projected.length,
      data: projected,
      records: projected,
      isLiveSource: false,
      dataSource: 'sandbox_dataset',
      proof,
      timestamp: proof.timestamp
    });
  }

  // 9. Selective-Disclosure Audit Claim Check
  if (pathname === '/api/audit/verify-disclosure' && method === 'POST') {
    const body = await parseBody(req);
    const nullifier = String(body.nullifier || '');
    const record = auditClaimRegistry.get(nullifier);
    if (!record) {
      return res.status(200).json({ success: true, verified: false, reason: 'Nullifier not found in current gateway session' });
    }
    const matches =
      (!body.complianceTag || body.complianceTag === record.complianceTag) &&
      (!body.redactedPayloadHash || body.redactedPayloadHash === record.redactedPayloadHash);
    return res.status(200).json({
      success: true,
      verified: matches,
      mode: 'serverless-deterministic',
      nullifier,
      complianceTag: record.complianceTag,
      redactedPayloadHash: record.redactedPayloadHash
    });
  }

  // 10. Compliance Certificate
  if (pathname === '/api/compliance/certificate' && method === 'GET') {
    return res.status(200).json({
      success: true,
      certificateId: `cert_${crypto.randomBytes(6).toString('hex')}`,
      generatedAt: new Date().toISOString(),
      mode: 'serverless-deterministic',
      merkleRoot: computeRootHex(),
      activePolicies: policiesMap.size,
      totalVerified: verificationCounter,
      totalBlocked: blockedCounter
    });
  }

  // 11. Admin Kill Switch (in serverless mode requires admin auth)
  if (
    (pathname === '/api/midnight/admin/kill-switch' || pathname === '/api/midnight/admin/restore-kill-switch') &&
    method === 'POST'
  ) {
    const auth = getAuthContext(req);
    if (!auth.authenticated || auth.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Admin role required' });
    }
    globalKillSwitch = pathname.endsWith('kill-switch');
    return res.status(200).json({ success: true, globalKillSwitch });
  }

  return res.status(404).json({
    success: false,
    error: `Endpoint not found in serverless gateway: ${method} ${pathname}`
  });
}
