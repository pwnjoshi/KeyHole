import {
  DisclosureVerificationRequest,
  DisclosureVerificationResult,
  KeyholeConfig,
  KeyholeProof,
  KeyholeQueryOptions,
  KeyholeQueryResult
} from './types.js';

export class KeyholePolicyViolationError extends Error {
  public statusCode: number;
  public details: unknown;

  constructor(message: string, statusCode: number = 403, details?: unknown) {
    super(message);
    this.name = 'KeyholePolicyViolationError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

function getDefaultGatewayUrl(): string {
  if (typeof process !== 'undefined' && process.env?.KEYHOLE_GATEWAY_URL) {
    return process.env.KEYHOLE_GATEWAY_URL;
  }
  return 'http://127.0.0.1:4000';
}

function normalizeProof(raw: Record<string, any> | undefined): KeyholeProof {
  if (!raw) {
    throw new KeyholePolicyViolationError('Gateway response omitted required Midnight proof telemetry', 502);
  }
  const complianceVerified = Boolean(raw.isCompliant ?? raw.complianceVerified);
  return {
    proofId: String(raw.proofId ?? ''),
    contractAddress: raw.contractAddress ?? null,
    circuitName: raw.circuitName,
    authorizeTxId: raw.authorizeTxId,
    auditTxId: raw.auditTxId,
    midnightTxId: raw.midnightTxId ?? raw.auditTxId ?? raw.authorizeTxId,
    nullifier: raw.nullifier,
    disclosureClaim: raw.disclosureClaim,
    auditCommitment: raw.auditCommitment,
    policyCommitment: String(raw.policyCommitment ?? ''),
    responseCommitment: String(raw.responseCommitment ?? ''),
    rawUpstreamHash: raw.rawUpstreamHash,
    redactedPayloadHash: raw.redactedPayloadHash,
    complianceTag: raw.complianceTag,
    policyId: raw.policyId,
    allowedFieldMask: raw.allowedFieldMask,
    responseFieldMask: raw.responseFieldMask,
    violationBits: raw.violationBits,
    blockHeight: typeof raw.blockHeight === 'number' ? raw.blockHeight : null,
    complianceVerified,
    isCompliant: complianceVerified,
    proverLatencyMs: typeof raw.proverLatencyMs === 'number' ? raw.proverLatencyMs : 0,
    proverEngine: String(raw.proverEngine ?? ''),
    timestamp: raw.timestamp
  };
}

export class KeyholeShield {
  private gatewayUrl: string;
  private apiKey?: string;
  private timeoutMs: number;

  constructor(config: KeyholeConfig = {}) {
    this.gatewayUrl = (config.gatewayUrl || getDefaultGatewayUrl()).replace(/\/$/, '');
    this.apiKey = config.apiKey ?? (typeof process !== 'undefined' ? process.env?.KEYHOLE_API_KEY : undefined);
    this.timeoutMs = config.timeoutMs ?? 60000;
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  public async executeQuery(
    prompt: string,
    connectionId: string = 'auto',
    options: KeyholeQueryOptions = {}
  ): Promise<KeyholeQueryResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const body: Record<string, unknown> = {
        prompt,
        connectionId
      };
      if (options.model !== undefined) body.model = options.model;
      if (options.nonce !== undefined) body.nonce = options.nonce;
      if (options.actionCost !== undefined) body.actionCost = options.actionCost;
      if (options.operation !== undefined) body.operation = options.operation;
      if (options.payload !== undefined) body.payload = options.payload;
      if (options.requestedFields !== undefined) body.requestedFields = options.requestedFields;

      const res = await fetch(`${this.gatewayUrl}/api/agent/run`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(body),
        signal: controller.signal
      });

      const data: any = await res.json();
      clearTimeout(timer);

      if (res.status === 423) {
        throw new KeyholePolicyViolationError(
          `Kill switch or canary quarantine triggered (HTTP 423): ${data.error || 'Session quarantined'}`,
          423,
          data
        );
      }
      if (res.status >= 400 || !data.success) {
        throw new KeyholePolicyViolationError(
          `KEYHOLE POLICY BLOCKED (HTTP ${res.status}): ${data.error || 'Request rejected by Midnight policy gate'}`,
          res.status,
          data
        );
      }

      const proof = normalizeProof(data.proof);
      const records = Array.isArray(data.records)
        ? data.records
        : Array.isArray(data.data)
          ? data.data
          : [];

      return {
        ...data,
        records,
        data: records,
        proof,
        connectionId: String(data.connectionId ?? connectionId),
        redactedFields: Array.isArray(data.redactedFields) ? data.redactedFields : []
      };
    } catch (err: any) {
      clearTimeout(timer);
      if (err instanceof KeyholePolicyViolationError) throw err;
      throw new KeyholePolicyViolationError(`Gateway Communication Error: ${err?.message || String(err)}`, 503);
    }
  }

  public async query(
    connectionId: string,
    requestedFields: string[],
    options: KeyholeQueryOptions = {}
  ): Promise<KeyholeQueryResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.gatewayUrl}/api/query`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          connectionId,
          requestedFields,
          params: options.params ?? {},
          nonce: options.nonce,
          actionCost: options.actionCost
        }),
        signal: controller.signal
      });

      const data: any = await res.json();
      clearTimeout(timer);

      if (res.status === 423) {
        throw new KeyholePolicyViolationError(
          `Kill switch or canary quarantine triggered (HTTP 423): ${data.error || 'Session quarantined'}`,
          423,
          data
        );
      }
      if (res.status >= 400 || !data.success) {
        throw new KeyholePolicyViolationError(
          `KEYHOLE POLICY BLOCKED (HTTP ${res.status}): ${data.error || 'Request rejected by Midnight policy gate'}`,
          res.status,
          data
        );
      }

      const proof = normalizeProof(data.proof);
      const records = Array.isArray(data.data)
        ? data.data
        : Array.isArray(data.records)
          ? data.records
          : [];

      return {
        ...data,
        records,
        data: records,
        proof,
        connectionId: String(data.connectionId ?? connectionId),
        redactedFields: Array.isArray(data.redactedFields) ? data.redactedFields : []
      };
    } catch (err: any) {
      clearTimeout(timer);
      if (err instanceof KeyholePolicyViolationError) throw err;
      throw new KeyholePolicyViolationError(`Gateway Communication Error: ${err?.message || String(err)}`, 503);
    }
  }

  public async mutate(
    connectionId: string,
    operation: string,
    payload: Record<string, unknown>,
    requestedFields?: string[],
    options: KeyholeQueryOptions & { table?: string } = {}
  ): Promise<KeyholeQueryResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.gatewayUrl}/api/mutate`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify({
          connectionId,
          operation,
          table: options.table,
          payload,
          requestedFields,
          nonce: options.nonce,
          actionCost: options.actionCost
        }),
        signal: controller.signal
      });

      const data: any = await res.json();
      clearTimeout(timer);

      if (res.status === 423) {
        throw new KeyholePolicyViolationError(
          `Kill switch or canary quarantine triggered (HTTP 423): ${data.error || 'Session quarantined'}`,
          423,
          data
        );
      }
      if (res.status >= 400 || !data.success) {
        throw new KeyholePolicyViolationError(
          `KEYHOLE MUTATION BLOCKED (HTTP ${res.status}): ${data.error || 'Mutation rejected by Midnight policy gate'}`,
          res.status,
          data
        );
      }

      const proof = normalizeProof(data.proof);
      const records = Array.isArray(data.data)
        ? data.data
        : Array.isArray(data.records)
          ? data.records
          : [];

      return {
        ...data,
        records,
        data: records,
        proof,
        connectionId: String(data.connectionId ?? connectionId),
        redactedFields: Array.isArray(data.redactedFields) ? data.redactedFields : []
      };
    } catch (err: any) {
      clearTimeout(timer);
      if (err instanceof KeyholePolicyViolationError) throw err;
      throw new KeyholePolicyViolationError(`Gateway Communication Error: ${err?.message || String(err)}`, 503);
    }
  }

  public async verifyDisclosure(
    request: DisclosureVerificationRequest
  ): Promise<DisclosureVerificationResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await fetch(`${this.gatewayUrl}/api/audit/verify-disclosure`, {
        method: 'POST',
        headers: this.buildHeaders(),
        body: JSON.stringify(request),
        signal: controller.signal
      });

      const data: any = await res.json();
      clearTimeout(timer);

      if (!res.ok) {
        throw new KeyholePolicyViolationError(
          `Disclosure verification failed (HTTP ${res.status}): ${data.error || 'Verification rejected'}`,
          res.status,
          data
        );
      }

      return {
        success: Boolean(data.success ?? data.verified),
        verified: Boolean(data.verified),
        blockHeight: typeof data.blockHeight === 'number' ? data.blockHeight : null,
        contractAddress: data.contractAddress ?? null,
        onChainClaim: data.onChainClaim ?? null,
        rawPayloadDisclosed: Boolean(data.rawPayloadDisclosed ?? false)
      };
    } catch (err: any) {
      clearTimeout(timer);
      if (err instanceof KeyholePolicyViolationError) throw err;
      throw new KeyholePolicyViolationError(`Gateway Communication Error: ${err?.message || String(err)}`, 503);
    }
  }

  /**
   * Generates standard OpenAI Function Tool schemas for 1-click binding
   */
  public async getTools(connectors: string[] = ['gmail', 'm365', 'slack', 'github', 'postgres']): Promise<any[]> {
    return connectors.map(conn => ({
      type: 'function',
      function: {
        name: `query_${conn}`,
        description: `Zero-Knowledge privacy-shielded query for ${conn}. Automatically redacts credentials, PII, and out-of-scope fields with Midnight ZK proofs.`,
        parameters: {
          type: 'object',
          properties: {
            prompt: {
              type: 'string',
              description: 'The search or retrieval query for the agent'
            }
          },
          required: ['prompt']
        }
      }
    }));
  }
}
