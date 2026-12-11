import path from 'node:path';
import crypto from 'node:crypto';

export class ConfigValidationError extends Error {
  public readonly missingOrInvalid: string[];

  constructor(missingOrInvalid: string[], message?: string) {
    super(
      message ||
        `Keyhole Gateway configuration failed fail-closed validation: ${missingOrInvalid.join(', ')}`
    );
    this.name = 'ConfigValidationError';
    this.missingOrInvalid = missingOrInvalid;
  }
}

export interface GatewayConfig {
  port: number;
  nodeEnv: string;
  isTest: boolean;
  jwtSecret: string;
  midnightNetworkId: string;
  midnightNodeUrl: string;
  midnightIndexerUrl: string;
  midnightIndexerWsUrl: string;
  midnightProofServerUrl: string;
  midnightContractAddress: string;
  midnightWalletSeed?: string;
  midnightAdminSecret: string;
  midnightTxQueueTimeoutMs: number;
  sqliteDbPath: string;
  agentSecret: string;
  supabaseUrl?: string;
  supabaseKey?: string;
  nangoSecretKey?: string;
  sandboxRateLimitPerMinute: number;
}

const FORBIDDEN_PLACEHOLDER_SECRETS = new Set([
  'keyhole-midnight-zk-secret-key-2026',
  'your-secure-random-jwt-secret-key-32chars',
  'replace-with-at-least-32-chars-cryptographically-random-secret',
  'midnight2026',
  'changeme',
  'secret'
]);

const FORBIDDEN_CONTRACT_ADDRESSES = new Set([
  '0x9f88c0a72199b0c2e334f51e0892781a0b3882711',
  '0x0000000000000000000000000000000000000000',
  'null',
  'undefined',
  'dummy'
]);

function isValidHttpUrl(raw: string | undefined, allowedProtocols: string[] = ['http:', 'https:']): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}

export function validateConfig(
  env: NodeJS.ProcessEnv = process.env,
  options: { allowTestDefaults?: boolean } = {}
): GatewayConfig {
  const nodeEnv = (env.NODE_ENV || 'development').trim();
  const isTest = nodeEnv === 'test';
  const allowTestDefaults = options.allowTestDefaults ?? isTest;
  const errors: string[] = [];

  const port = Number(env.PORT || 4000);
  if (!Number.isFinite(port) || port <= 0 || port > 65535) {
    errors.push('PORT (must be a valid TCP port 1-65535)');
  }

  let jwtSecret = (env.JWT_SECRET || '').trim();
  if (!jwtSecret && allowTestDefaults) {
    jwtSecret = 'test-only-ephemeral-jwt-secret-key-minimum-32-bytes';
  }
  if (!jwtSecret || jwtSecret.length < 32 || FORBIDDEN_PLACEHOLDER_SECRETS.has(jwtSecret)) {
    errors.push('JWT_SECRET (required, minimum 32 non-placeholder characters)');
  }

  const midnightNetworkId = (env.MIDNIGHT_NETWORK_ID || env.MIDNIGHT_NETWORK || 'undeployed').trim();

  let midnightNodeUrl = (env.MIDNIGHT_NODE_URL || '').trim();
  if (!midnightNodeUrl && allowTestDefaults) {
    midnightNodeUrl = 'http://127.0.0.1:9944';
  }
  if (!isValidHttpUrl(midnightNodeUrl, ['http:', 'https:', 'ws:', 'wss:'])) {
    errors.push('MIDNIGHT_NODE_URL (required valid http/https/ws URL)');
  }

  let midnightIndexerUrl = (env.MIDNIGHT_INDEXER_URL || '').trim();
  if (!midnightIndexerUrl && allowTestDefaults) {
    midnightIndexerUrl = 'http://127.0.0.1:8088/api/v4/graphql';
  }
  if (!isValidHttpUrl(midnightIndexerUrl, ['http:', 'https:'])) {
    errors.push('MIDNIGHT_INDEXER_URL (required valid http/https URL)');
  }

  const midnightIndexerWsUrl = (
    env.MIDNIGHT_INDEXER_WS_URL ||
    (midnightIndexerUrl.startsWith('https://')
      ? midnightIndexerUrl.replace(/^https:/, 'wss:') + '/ws'
      : midnightIndexerUrl.replace(/^http:/, 'ws:') + '/ws')
  ).trim();

  let midnightProofServerUrl = (env.MIDNIGHT_PROOF_SERVER_URL || '').trim();
  if (!midnightProofServerUrl && allowTestDefaults) {
    midnightProofServerUrl = 'http://127.0.0.1:6300';
  }
  if (!isValidHttpUrl(midnightProofServerUrl, ['http:', 'https:'])) {
    errors.push('MIDNIGHT_PROOF_SERVER_URL (required valid http/https URL)');
  }

  let midnightContractAddress = (env.MIDNIGHT_CONTRACT_ADDRESS || '').trim();
  if (!midnightContractAddress && allowTestDefaults) {
    midnightContractAddress = '0200000000000000000000000000000000000000000000000000000000000001';
  }
  if (
    !midnightContractAddress ||
    midnightContractAddress.length < 16 ||
    FORBIDDEN_CONTRACT_ADDRESSES.has(midnightContractAddress.toLowerCase())
  ) {
    errors.push('MIDNIGHT_CONTRACT_ADDRESS (required deployed non-placeholder Midnight contract address)');
  }

  let midnightAdminSecret = (env.MIDNIGHT_ADMIN_SECRET || '').trim();
  if (!midnightAdminSecret && allowTestDefaults) {
    midnightAdminSecret = 'a'.repeat(64);
  }
  if (!midnightAdminSecret || midnightAdminSecret.length < 32 || FORBIDDEN_PLACEHOLDER_SECRETS.has(midnightAdminSecret)) {
    errors.push('MIDNIGHT_ADMIN_SECRET (required, minimum 32 characters)');
  }

  const rawQueueTimeout = env.MIDNIGHT_TX_QUEUE_TIMEOUT_MS || '30000';
  const midnightTxQueueTimeoutMs = Number(rawQueueTimeout);
  if (!Number.isFinite(midnightTxQueueTimeoutMs) || midnightTxQueueTimeoutMs <= 0) {
    errors.push('MIDNIGHT_TX_QUEUE_TIMEOUT_MS (must be a positive integer in ms)');
  }

  const rawSqlitePath = (env.SQLITE_DB_PATH || '').trim();
  const sqliteDbPath =
    rawSqlitePath === ':memory:'
      ? ':memory:'
      : rawSqlitePath
        ? path.resolve(rawSqlitePath)
        : allowTestDefaults
          ? ':memory:'
          : path.resolve(process.cwd(), 'data/keyhole-enterprise.db');

  if (!sqliteDbPath) {
    errors.push('SQLITE_DB_PATH (required SQLite database path)');
  }

  if (errors.length > 0) {
    throw new ConfigValidationError(errors);
  }

  const agentSecret =
    (env.KEYHOLE_AGENT_SECRET || '').trim() ||
    crypto.createHash('sha256').update(`agent:${midnightAdminSecret}`).digest('hex');

  const supabaseUrl = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim() || undefined;
  const supabaseKey =
    (env.SUPABASE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim() || undefined;
  const nangoSecretKey = (env.NANGO_SECRET_KEY || '').trim() || undefined;
  const midnightWalletSeed = (env.MIDNIGHT_WALLET_SEED || '').trim() || undefined;
  const sandboxRateLimitPerMinute = Math.max(
    1,
    Number(env.SANDBOX_RATE_LIMIT_PER_MINUTE || 30) || 30
  );

  return {
    port,
    nodeEnv,
    isTest,
    jwtSecret,
    midnightNetworkId,
    midnightNodeUrl,
    midnightIndexerUrl,
    midnightIndexerWsUrl,
    midnightProofServerUrl,
    midnightContractAddress,
    midnightWalletSeed,
    midnightAdminSecret,
    midnightTxQueueTimeoutMs,
    sqliteDbPath,
    agentSecret,
    supabaseUrl,
    supabaseKey,
    nangoSecretKey,
    sandboxRateLimitPerMinute
  };
}
