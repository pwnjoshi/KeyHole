import crypto from 'node:crypto';
import { PolicyStore, ScopePolicy } from './policy-store.js';
import { AuditLog } from './audit-log.js';
import {
  CONNECTOR_FIELD_REGISTRIES,
  MidnightProofClient,
  MidnightPolicyRejectedError,
  MidnightUnavailableError,
  ProofResult,
  UnknownFieldError,
  computeActionParamsHash,
  fieldsToMaskVector,
  secretToBytes32Hex,
  stringToBytes32Hex,
  toHex32
} from './proof-client.js';
import {
  DataConnector,
  FetchParams,
  MutationParams,
  RawRecord
} from './connectors/connector-interface.js';
import type { ReconciliationStatus } from './backends/local-sqlite-backend.js';

export interface AgentQueryRequest {
  connectionId: string;
  requestedFields?: string[];
  params?: FetchParams;
  clientIp?: string;
  nonce?: string;
  actionCost?: number;
  agentSecret?: string;
  actor?: string;
}

export interface AgentMutationRequest {
  connectionId: string;
  operation: 'approve_expense' | 'record_invoice' | string;
  table?: string;
  payload: Record<string, any>;
  requestedFields?: string[];
  clientIp?: string;
  nonce?: string;
  actionCost?: number;
  agentSecret?: string;
  actor?: string;
}

export interface AgentQueryResponse {
  success: boolean;
  requestId: string;
  connectionId: string;
  policyName: string;
  connectorId: string;
  operation: 'QUERY' | 'MUTATE';
  recordCount: number;
  data: RawRecord[];
  records: RawRecord[];
  isLiveSource: boolean;
  dataSource: 'live_sqlite' | 'live_oauth' | 'live_api' | 'sandbox_dataset';
  proof: ProofResult;
  reconciliationStatus: ReconciliationStatus;
  timestamp: string;
}

export interface PolicyEngineOptions {
  agentSecret?: string;
  initialEpoch?: bigint;
}

const TIMESTAMP_KEYS = [
  'date',
  'received_time',
  'start_time',
  'timestamp',
  'created_date',
  'last_active_date',
  'last_edited_time',
  'created_at'
];

function extractOldestTimestampSeconds(records: RawRecord[]): bigint {
  let oldestMs: number | null = null;
  for (const rec of records) {
    for (const key of TIMESTAMP_KEYS) {
      const val = rec[key];
      if (val !== undefined && val !== null && val !== '') {
        const ms = typeof val === 'number' ? val : Date.parse(String(val));
        if (Number.isFinite(ms)) {
          if (oldestMs === null || ms < oldestMs) {
            oldestMs = ms;
          }
        }
      }
    }
  }
  if (oldestMs === null) {
    return BigInt(Math.floor(Date.now() / 1000));
  }
  return BigInt(Math.max(0, Math.floor(oldestMs / 1000)));
}

class AsyncMutex {
  private tail: Promise<void> = Promise.resolve();

  public async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tail = previous.then(
      () => current,
      () => current
    );
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

export class PolicyEngine {
  private connectors: Map<string, DataConnector> = new Map();
  private readonly defaultAgentSecret: string;
  private currentEpoch: bigint;
  private readonly mutationMutex = new AsyncMutex();

  constructor(
    private policyStore: PolicyStore,
    private auditLog: AuditLog,
    private proofClient: MidnightProofClient,
    options: PolicyEngineOptions = {}
  ) {
    this.defaultAgentSecret =
      options.agentSecret ||
      toHex32(crypto.createHash('sha256').update('keyhole-default-agent-identity').digest());
    this.currentEpoch = options.initialEpoch ?? 1n;
  }

  public setCurrentEpoch(epoch: bigint): void {
    this.currentEpoch = epoch;
  }

  public getCurrentEpoch(): bigint {
    return this.currentEpoch;
  }

  public registerConnector(connector: DataConnector): void {
    this.connectors.set(connector.id, connector);
  }

  public getConnector(id: string): DataConnector | undefined {
    return this.connectors.get(id);
  }

  public getAllConnectors(): DataConnector[] {
    return Array.from(this.connectors.values());
  }

  public async executeQuery(req: AgentQueryRequest): Promise<AgentQueryResponse> {
    return this.executeInternal({
      mode: 'QUERY',
      connectionId: req.connectionId,
      requestedFields: req.requestedFields,
      params: req.params,
      clientIp: req.clientIp,
      nonce: req.nonce,
      actionCost: req.actionCost,
      agentSecret: req.agentSecret,
      actor: req.actor
    });
  }

  public async executeMutation(req: AgentMutationRequest): Promise<AgentQueryResponse> {
    return this.executeInternal({
      mode: 'MUTATE',
      connectionId: req.connectionId,
      operation: req.operation,
      table: req.table,
      payload: req.payload,
      requestedFields: req.requestedFields,
      clientIp: req.clientIp,
      nonce: req.nonce,
      actionCost: req.actionCost,
      agentSecret: req.agentSecret,
      actor: req.actor
    });
  }

  private async executeInternal(req: {
    mode: 'QUERY' | 'MUTATE';
    connectionId: string;
    requestedFields?: string[];
    params?: FetchParams;
    operation?: string;
    table?: string;
    payload?: Record<string, any>;
    clientIp?: string;
    nonce?: string;
    actionCost?: number;
    agentSecret?: string;
    actor?: string;
  }): Promise<AgentQueryResponse> {
    const startMs = Date.now();
    const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const isMutation = req.mode === 'MUTATE';

    // =========================================================================
    // PHASE 1: Gateway Auth & Pre-Circuit Validation (Fail-Closed)
    // =========================================================================
    const policy = this.policyStore.getPolicy(req.connectionId);
    if (!policy) {
      this.auditLog.logEvent({
        connectionId: req.connectionId,
        policyName: 'UNKNOWN',
        connectorId: 'none',
        type: 'BLOCKED',
        reason: `Connection ID '${req.connectionId}' not found in active policy store`,
        requestedFields: req.requestedFields || [],
        allowedFields: [],
        deliveredFieldCount: 0,
        recordCount: 0,
        reconciliationStatus: 'SETTLED',
        clientIp: req.clientIp
      });
      const err: any = new Error(`Policy not found for connection '${req.connectionId}'`);
      err.statusCode = 404;
      throw err;
    }

    if (policy.status !== 'active') {
      this.auditLog.logEvent({
        connectionId: policy.id,
        policyName: policy.name,
        connectorId: policy.connectorId,
        type: 'BLOCKED',
        reason: `Policy '${policy.name}' is currently ${policy.status.toUpperCase()}`,
        requestedFields: req.requestedFields || [],
        allowedFields: policy.allowedFields,
        deliveredFieldCount: 0,
        recordCount: 0,
        reconciliationStatus: 'SETTLED',
        clientIp: req.clientIp
      });
      const err: any = new Error(`Policy '${policy.name}' is ${policy.status}`);
      err.statusCode = 403;
      throw err;
    }

    if (policy.expiresAt && new Date(policy.expiresAt).getTime() < Date.now()) {
      this.auditLog.logEvent({
        connectionId: policy.id,
        policyName: policy.name,
        connectorId: policy.connectorId,
        type: 'BLOCKED',
        reason: `Ephemeral Policy '${policy.name}' has EXPIRED`,
        requestedFields: req.requestedFields || [],
        allowedFields: policy.allowedFields,
        deliveredFieldCount: 0,
        recordCount: 0,
        reconciliationStatus: 'SETTLED',
        clientIp: req.clientIp
      });
      const err: any = new Error(
        `Access Denied: Ephemeral Scope Policy '${policy.name}' expired at ${policy.expiresAt}.`
      );
      err.statusCode = 403;
      throw err;
    }

    const requestedFields =
      req.requestedFields && req.requestedFields.length > 0
        ? req.requestedFields.map((f) => f.toLowerCase().trim())
        : policy.allowedFields.map((f) => f.toLowerCase().trim());

    // Canary Token & Honeypot Trap Detection
    if (policy.canaryEnabled !== false) {
      const canaryMatches = requestedFields.filter(
        (f) =>
          f.includes('canary') ||
          f.includes('honeypot') ||
          f.includes('shadow_admin') ||
          f.includes('master_secret') ||
          f.includes('root_token')
      );
      if (canaryMatches.length > 0) {
        this.auditLog.logEvent({
          connectionId: policy.id,
          policyName: policy.name,
          connectorId: policy.connectorId,
          type: 'BLOCKED',
          reason: `HONEYPOT TRIGGERED: Canary token exfiltration attempt detected on [${canaryMatches.join(', ')}]`,
          requestedFields,
          allowedFields: policy.allowedFields,
          deliveredFieldCount: 0,
          recordCount: 0,
          reconciliationStatus: 'SETTLED',
          clientIp: req.clientIp
        });
        const error: any = new Error(
          `[CRITICAL SECURITY INCIDENT] Keyhole Canary Honeypot Triggered: [${canaryMatches.join(', ')}]. Session quarantined.`
        );
        error.statusCode = 423;
        error.isHoneypot = true;
        error.unauthorizedFields = canaryMatches;
        throw error;
      }
    }

    const connector = this.connectors.get(policy.connectorId);
    if (!connector) {
      const err: any = new Error(`Connector '${policy.connectorId}' is not registered with Keyhole`);
      err.statusCode = 500;
      throw err;
    }

    if (isMutation && typeof connector.mutate !== 'function') {
      const err: any = new Error(
        `Connector '${policy.connectorId}' does not support state-mutating operations.`
      );
      err.statusCode = 400;
      throw err;
    }

    // Map requestedFields via per-connector canonical field registry (fails closed on UnknownFieldError)
    try {
      fieldsToMaskVector(policy.connectorId, requestedFields);
    } catch (fieldErr: any) {
      if (fieldErr instanceof UnknownFieldError) {
        this.auditLog.logEvent({
          connectionId: policy.id,
          policyName: policy.name,
          connectorId: policy.connectorId,
          type: 'BLOCKED',
          reason: fieldErr.message,
          requestedFields,
          allowedFields: policy.allowedFields,
          deliveredFieldCount: 0,
          recordCount: 0,
          reconciliationStatus: 'SETTLED',
          clientIp: req.clientIp
        });
        const err: any = new Error(fieldErr.message);
        err.statusCode = 403;
        err.unauthorizedFields = [fieldErr.fieldName];
        throw err;
      }
      throw fieldErr;
    }

    const registry = CONNECTOR_FIELD_REGISTRIES[policy.connectorId.toLowerCase().trim()];
    if (!registry) {
      throw new UnknownFieldError(policy.connectorId, '*');
    }

    const allowedBits = new Set<number>();
    for (const f of policy.allowedFields) {
      const bit = registry[f.toLowerCase().trim()];
      if (bit !== undefined) {
        allowedBits.add(bit);
      }
    }

    const requestedBits = new Set<number>();
    for (const f of requestedFields) {
      const bit = registry[f.toLowerCase().trim()];
      if (bit !== undefined) {
        requestedBits.add(bit);
      }
    }

    const unauthorizedRequested = requestedFields.filter((f) => {
      const bit = registry[f.toLowerCase().trim()];
      return bit === undefined || !allowedBits.has(bit);
    });

    const merkleBundle = this.policyStore.getPolicyMerkleBundle(policy.id);
    if (!merkleBundle) {
      const err: any = new Error(
        `Policy '${policy.id}' has no registered on-chain Merkle leaf in PolicyStore.`
      );
      err.statusCode = 503;
      throw err;
    }

    const nonceHex = req.nonce
      ? stringToBytes32Hex(req.nonce)
      : toHex32(crypto.randomBytes(32));
    const agentSecret = req.agentSecret
      ? secretToBytes32Hex(req.agentSecret)
      : secretToBytes32Hex(this.defaultAgentSecret);
    const requestedRecords = isMutation
      ? 1
      : Math.max(1, Number(req.params?.maxResults ?? policy.maxMessageCount ?? 10));
    const requestedTimeMinSec = req.params?.timeMin
      ? BigInt(Math.floor(new Date(req.params.timeMin).getTime() / 1000))
      : BigInt(policy.minAllowedTimestamp ?? 0);
    const actionCost = BigInt(Math.max(1, Math.trunc(req.actionCost ?? 1)));
    const operationLabel = isMutation ? req.operation || 'MUTATE' : 'QUERY';
    const actionParamsHash = computeActionParamsHash(
      operationLabel,
      isMutation ? req.payload || {} : req.params || {}
    );

    const runPhases2To4 = async (): Promise<AgentQueryResponse> => {
      // =========================================================================
      // PHASE 2: Pre-Execution Midnight ZK Proof + On-Chain Settlement (CAUSAL GATE)
      // =========================================================================
      let phase2;
      try {
        phase2 = await this.proofClient.authorizeAction({
          policyId: policy.id,
          connectorId: policy.connectorId,
          agentSecret,
          nonce: nonceHex,
          requestedFields,
          requestedRecords,
          oldestRecordTimestamp: requestedTimeMinSec,
          actionCost,
          isMutation,
          actionParamsHash,
          policyLeaf: merkleBundle.leaf,
          merklePath: merkleBundle.merklePath,
          epoch: this.currentEpoch
        });
      } catch (phase2Err: any) {
        const statusCode =
          phase2Err instanceof MidnightUnavailableError
            ? 503
            : phase2Err instanceof MidnightPolicyRejectedError
              ? phase2Err.statusCode
              : phase2Err.statusCode || 403;

        this.auditLog.logEvent({
          connectionId: policy.id,
          policyName: policy.name,
          connectorId: policy.connectorId,
          type: 'BLOCKED',
          reason: phase2Err.message || 'Phase 2 Midnight authorization failed',
          requestedFields,
          allowedFields: policy.allowedFields,
          deliveredFieldCount: 0,
          recordCount: 0,
          reconciliationStatus: 'SETTLED',
          clientIp: req.clientIp
        });

        const outErr: any = new Error(phase2Err.message);
        outErr.statusCode = statusCode;
        if (unauthorizedRequested.length > 0) {
          outErr.unauthorizedFields = unauthorizedRequested;
        }
        throw outErr;
      }

      // =========================================================================
      // PHASE 3: Guarded Upstream Execution & Transactional Isolation
      // (Only reachable AFTER phase2.authorizeTxId settles on Midnight)
      // =========================================================================
      let rawRecords: RawRecord[] = [];
      let txStarted = false;

      try {
        if (isMutation) {
          if (connector.isTransactional && connector.beginTransaction) {
            connector.beginTransaction();
            txStarted = true;
          }
          const mutParams: MutationParams = {
            operation: req.operation || 'approve_expense',
            table: req.table,
            payload: req.payload || {},
            actor: req.actor || 'keyhole-agent',
            authorizeTxId: phase2.authorizeTxId
          };
          rawRecords = await connector.mutate!(mutParams);
        } else {
          const fetchParams: FetchParams = {
            ...req.params,
            labelIds: policy.allowedLabels,
            maxResults: Math.min(requestedRecords, policy.maxMessageCount || 20),
            requestedFields
          };
          rawRecords = await connector.fetch(fetchParams);
        }
      } catch (upstreamErr: any) {
        if (txStarted && connector.rollbackTransaction) {
          connector.rollbackTransaction();
        }
        this.auditLog.logEvent({
          connectionId: policy.id,
          policyName: policy.name,
          connectorId: policy.connectorId,
          type: 'BLOCKED',
          reason: `Upstream execution error after Phase 2 authorization: ${upstreamErr.message}`,
          requestedFields,
          allowedFields: policy.allowedFields,
          deliveredFieldCount: 0,
          recordCount: 0,
          authorizeTxId: phase2.authorizeTxId,
          midnightTxId: phase2.authorizeTxId,
          nullifier: phase2.nullifier,
          reconciliationStatus: txStarted ? 'ROLLED_BACK' : 'PENDING_AUDIT',
          clientIp: req.clientIp
        });
        throw upstreamErr;
      }

      // Canonical bit-index projection: intersect policy.allowedFields and requestedFields by registry bit
      const permittedBits = new Set<number>();
      for (const bit of allowedBits) {
        if (requestedBits.has(bit)) {
          permittedBits.add(bit);
        }
      }

      const filteredRecords = rawRecords.map((record) => {
        const masked: RawRecord = {};
        for (const [key, val] of Object.entries(record)) {
          const bit = registry[key.toLowerCase().trim()];
          if (bit !== undefined && permittedBits.has(bit) && val !== undefined) {
            masked[key] = val;
          }
        }
        return masked;
      });

      const deliveredFieldSet = new Set<string>();
      for (const rec of filteredRecords) {
        for (const k of Object.keys(rec)) {
          const normalized = k.toLowerCase().trim();
          if (registry[normalized] !== undefined) {
            deliveredFieldSet.add(normalized);
          }
        }
      }
      const deliveredFields = Array.from(deliveredFieldSet);
      const actualOldestRecordTimestamp = extractOldestTimestampSeconds(rawRecords);

      // =========================================================================
      // PHASE 4: Response Integrity & Selective-Disclosure Audit Settlement
      // =========================================================================
      let proof: ProofResult;
      try {
        proof = await this.proofClient.recordSelectiveDisclosureAudit(
          {
            nullifier: phase2.nullifier,
            policyLeaf: merkleBundle.leaf,
            requestedMask: phase2.requestedMask,
            requestedRecords,
            isMutation,
            actionParamsHash,
            deliveredFields,
            deliveredRecords: filteredRecords.length,
            actualOldestRecordTimestamp,
            rawUpstreamPayload: rawRecords,
            redactedPayload: filteredRecords
          },
          phase2,
          requestId
        );
      } catch (phase4Err: any) {
        // Phase 4 failed: ROLLBACK local SQLite transaction and WITHHOLD payload!
        let reconciliationStatus: ReconciliationStatus = 'PENDING_AUDIT';
        if (txStarted && connector.rollbackTransaction) {
          connector.rollbackTransaction();
          reconciliationStatus = 'ROLLED_BACK';
        }

        this.auditLog.logEvent({
          connectionId: policy.id,
          policyName: policy.name,
          connectorId: policy.connectorId,
          type: 'BLOCKED',
          reason: `Phase 4 selective-disclosure audit failed (${reconciliationStatus}): ${phase4Err.message}`,
          requestedFields,
          allowedFields: policy.allowedFields,
          deliveredFieldCount: 0,
          recordCount: 0,
          authorizeTxId: phase2.authorizeTxId,
          midnightTxId: phase2.authorizeTxId,
          nullifier: phase2.nullifier,
          reconciliationStatus,
          clientIp: req.clientIp
        });

        const outErr: any = new Error(
          `Response withheld: Phase 4 Midnight audit settlement failed (${reconciliationStatus}): ${phase4Err.message}`
        );
        outErr.statusCode = phase4Err instanceof MidnightPolicyRejectedError ? 403 : 502;
        outErr.reconciliationStatus = reconciliationStatus;
        throw outErr;
      }

      // Phase 4 succeeded: finalize mutation tx_id & COMMIT SQLite transaction
      if (isMutation && connector.finalizeMutationTxId) {
        const ids = rawRecords.map((r) => String(r.id)).filter(Boolean);
        if (ids.length > 0) {
          connector.finalizeMutationTxId(ids, proof.auditTxId);
          const txIdBit = registry['tx_id'];
          const txIdPermitted = txIdBit !== undefined && permittedBits.has(txIdBit);
          for (const rec of filteredRecords) {
            if (rec.tx_id !== undefined || txIdPermitted) {
              rec.tx_id = proof.auditTxId;
            }
          }
        }
      }
      if (txStarted && connector.commitTransaction) {
        connector.commitTransaction();
      }

      this.auditLog.logEvent({
        connectionId: policy.id,
        policyName: policy.name,
        connectorId: policy.connectorId,
        type: 'COMPLIANT',
        reason: `Midnight Phase 2+4 settled (${req.mode}) for ${filteredRecords.length} records within policy [${policy.allowedFields.join(', ')}]`,
        requestedFields,
        allowedFields: policy.allowedFields,
        deliveredFieldCount: deliveredFields.length,
        recordCount: filteredRecords.length,
        proofId: proof.proofId,
        authorizeTxId: proof.authorizeTxId,
        auditTxId: proof.auditTxId,
        midnightTxId: proof.midnightTxId,
        nullifier: proof.nullifier,
        disclosureClaim: proof.disclosureClaim,
        redactedPayloadHash: proof.redactedPayloadHash,
        complianceTag: proof.complianceTag,
        reconciliationStatus: 'SETTLED',
        clientIp: req.clientIp
      });

      const isLiveSource =
        typeof connector.isLive === 'function' ? connector.isLive() : connector.isConfigured();
      const dataSource: AgentQueryResponse['dataSource'] = !isLiveSource
        ? 'sandbox_dataset'
        : connector.id === 'sqlite_enterprise' || connector.id === 'postgres'
          ? 'live_sqlite'
          : connector.id === 'gmail' || connector.id === 'gcal' || connector.id === 'm365'
            ? 'live_oauth'
            : 'live_api';

      if (process.env.NODE_ENV !== 'test') {
        console.log(
          JSON.stringify({
            event: 'keyhole_causal_execution',
            requestId,
            policyId: policy.id,
            mode: req.mode,
            nullifier: proof.nullifier,
            authorizeTxId: proof.authorizeTxId,
            auditTxId: proof.auditTxId,
            blockHeight: proof.blockHeight,
            latencyMs: Date.now() - startMs
          })
        );
      }

      return {
        success: true,
        requestId,
        connectionId: policy.id,
        policyName: policy.name,
        connectorId: policy.connectorId,
        operation: req.mode,
        recordCount: filteredRecords.length,
        data: filteredRecords,
        records: filteredRecords,
        isLiveSource,
        dataSource,
        proof,
        reconciliationStatus: 'SETTLED',
        timestamp: new Date().toISOString()
      };
    };

    if (isMutation && connector.isTransactional) {
      return this.mutationMutex.runExclusive(runPhases2To4);
    }
    return runPhases2To4();
  }
}
