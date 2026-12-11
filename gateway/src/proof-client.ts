import crypto from 'node:crypto';
import { sha256 } from '@noble/hashes/sha256';
import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
import {
  CONNECTOR_FIELD_REGISTRIES,
  UnknownFieldError,
  fieldsToMaskVector,
  fieldsToMaskBigInt,
  maskVectorToBigInt
} from '@keyhole/contracts/field-masks';
import * as KeyholeContracts from '@keyhole/contracts';
import type { GatewayConfig } from './config.js';

export { CONNECTOR_FIELD_REGISTRIES, UnknownFieldError, fieldsToMaskVector, fieldsToMaskBigInt, maskVectorToBigInt };

export const POLICY_TREE_DEPTH = 16;

export interface PolicyLeafData {
  policyId: string;           // 0x + 64 hex chars (Bytes<32>)
  rawPolicyId: string;        // human policy id e.g. conn_sqlite_customers
  connectorId: string;        // e.g. sqlite_enterprise, gmail, postgres
  connectorIdHash: string;    // 0x + 64 hex chars (Bytes<32>)
  allowedMask: boolean[];     // length 32
  maxRecords: number;
  minAllowedTimestamp: bigint;
  budgetCap: bigint;
  allowMutation: boolean;
}

export interface MerklePathEntry {
  sibling: string; // 0x + 64 hex chars
  goesLeft: boolean;
}

export interface MerklePathData {
  leaf: string; // 0x + 64 hex chars
  path: MerklePathEntry[]; // length 16
}

export interface ActionRequestWitnessData {
  agentSecret: string;          // 0x + 64 hex chars
  nonce: string;                // 0x + 64 hex chars
  requestedMask: boolean[];     // length 32
  requestedRecords: number;
  oldestRecordTimestamp: bigint;
  actionCost: bigint;
  isMutation: boolean;
  actionParamsHash: string;     // 0x + 64 hex chars
}

export interface AuditWitnessData {
  rawUpstreamHash: string;            // 0x + 64 hex chars
  redactedPayloadHash: string;        // 0x + 64 hex chars
  deliveredMask: boolean[];           // length 32
  deliveredRecords: number;
  actualOldestRecordTimestamp: bigint;
  requestedMask: boolean[];           // length 32
  requestedRecords: number;
  isMutation: boolean;
  actionParamsHash: string;           // 0x + 64 hex chars
  complianceTag: string;              // 0x + 64 hex chars
  auditorSalt: string;                // 0x + 64 hex chars
}

export interface OnChainContractState {
  contractAddress: string;
  networkId: string;
  blockHeight: number;
  globalKillSwitch: boolean;
  currentEpoch: bigint;
  policyRoot: string;
  verificationCounter: bigint;
  blockedOrRevokedCounter: bigint;
  revokedPolicies: string[];
  revokedAgents: string[];
  zkVerifyingKeyHash: string | null;
}

export interface ProofResult {
  proofId: string;
  policyId: string;
  contractAddress: string;
  circuitName: string;
  policyCommitment: string;
  responseCommitment: string;
  rawUpstreamHash: string;
  redactedPayloadHash: string;
  complianceTag: string;
  disclosureClaim: string;
  auditCommitment: string;
  nullifier: string;
  actionCommit: string;
  authorizeTxId: string;
  auditTxId: string;
  midnightTxId: string;
  blockHeight: number;
  allowedFieldMask: string;
  responseFieldMask: string;
  violationBits: string;
  isCompliant: boolean;
  proverEngine: 'midnight-proof-server';
  timestamp: string;
}

export interface Phase2AuthorizationInput {
  policyId: string;
  connectorId: string;
  agentSecret: string;
  nonce: string;
  requestedFields: string[];
  requestedRecords: number;
  oldestRecordTimestamp: bigint;
  actionCost: bigint;
  isMutation: boolean;
  actionParamsHash: string;
  policyLeaf: PolicyLeafData;
  merklePath: MerklePathData;
  epoch: bigint;
}

export interface Phase2AuthorizationResult {
  nullifier: string;
  agentId: string;
  actionCommit: string;
  authorizeTxId: string;
  blockHeight: number;
  contractAddress: string;
  requestedMask: boolean[];
  epoch: bigint;
}

export interface Phase4AuditInput {
  nullifier: string;
  policyLeaf: PolicyLeafData;
  requestedMask: boolean[];
  requestedRecords: number;
  isMutation: boolean;
  actionParamsHash: string;
  deliveredFields: string[];
  deliveredRecords: number;
  actualOldestRecordTimestamp: bigint;
  rawUpstreamPayload: unknown;
  redactedPayload: unknown;
  complianceTag?: string;
  auditorSalt?: string;
}

export interface MidnightHealthStatus {
  nodeOk: boolean;
  indexerOk: boolean;
  proofServerOk: boolean;
  contractFound: boolean;
  blockHeight: number | null;
  policyRoot?: string | null;
}

export interface MidnightTransport {
  readonly contractAddress: string;
  readonly networkId: string;
  healthCheck(): Promise<MidnightHealthStatus>;
  registerPolicy(params: {
    leaf: PolicyLeafData;
    adminSecret: string;
  }): Promise<{
    leafHash: string;
    leafIndex: number;
    txId: string;
    blockHeight: number;
    policyRoot: string;
  }>;
  authorizeAndConsumeAction(params: {
    publicPolicyId: string;
    publicAgentId: string;
    publicNullifier: string;
    publicActionCost: bigint;
    publicEpoch: bigint;
    publicConnectorIdHash: string;
    leaf: PolicyLeafData;
    merklePath: MerklePathData;
    actionWitness: ActionRequestWitnessData;
  }): Promise<{
    actionCommit: string;
    txId: string;
    blockHeight: number;
    contractAddress: string;
    epoch: bigint;
  }>;
  recordSelectiveDisclosureAudit(params: {
    publicNullifier: string;
    publicDisclosureClaim: string;
    publicAuditCommitment: string;
    leaf: PolicyLeafData;
    auditWitness: AuditWitnessData;
  }): Promise<{
    txId: string;
    blockHeight: number;
    contractAddress: string;
    disclosureClaim: string;
    auditCommitment: string;
  }>;
  tripKillSwitch(adminSecret: string): Promise<{ txId: string; blockHeight: number }>;
  restoreKillSwitch(adminSecret: string): Promise<{ txId: string; blockHeight: number }>;
  revokePolicy(policyIdBytes32: string, adminSecret: string): Promise<{ txId: string; blockHeight: number }>;
  revokeAgent(agentIdBytes32: string, adminSecret: string): Promise<{ txId: string; blockHeight: number }>;
  advanceEpoch(adminSecret: string): Promise<{ txId: string; blockHeight: number; currentEpoch: bigint }>;
  queryContractState(): Promise<OnChainContractState>;
  verifyDisclosureClaim(params: {
    nullifier: string;
    expectedClaim: string;
  }): Promise<{
    verified: boolean;
    onChainClaim: string | null;
    blockHeight: number;
    contractAddress: string;
  }>;
  close?(): Promise<void>;
}

export class MidnightUnavailableError extends Error {
  public readonly statusCode = 503;

  constructor(message: string) {
    super(message);
    this.name = 'MidnightUnavailableError';
  }
}

export class MidnightPolicyRejectedError extends Error {
  public readonly statusCode: number;
  public readonly reasonCode: string;

  constructor(message: string, statusCode = 403, reasonCode = 'MIDNIGHT_POLICY_REJECTED') {
    super(message);
    this.name = 'MidnightPolicyRejectedError';
    this.statusCode = statusCode;
    this.reasonCode = reasonCode;
  }
}

export function toHex32(bytes: Uint8Array): string {
  return '0x' + Buffer.from(bytes.slice(0, 32)).toString('hex').padStart(64, '0');
}

export function hexToBytes32(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (!/^[0-9a-fA-F]{1,64}$/.test(clean)) {
    throw new Error(`Invalid Bytes<32> hex value: ${hex}`);
  }
  const padded = clean.padStart(64, '0');
  return new Uint8Array(Buffer.from(padded, 'hex'));
}

export function stringToBytes32Hex(input: string): string {
  if (/^0x[0-9a-fA-F]{64}$/.test(input)) {
    return input.toLowerCase();
  }
  return toHex32(sha256(new TextEncoder().encode(input)));
}

export function secretToBytes32Hex(input: string | Uint8Array): string {
  return KeyholeContracts.bytes32ToHex(KeyholeContracts.secretInputToBytes32(input));
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalizeJson(item)).join(',') + ']';
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return '{' + entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeJson(v)}`).join(',') + '}';
}

export function computeRawUpstreamHash(rawPayload: unknown): string {
  const serialized = typeof rawPayload === 'string' ? rawPayload : canonicalizeJson(rawPayload);
  return toHex32(sha256(new TextEncoder().encode(serialized)));
}

export function computeActionParamsHash(operation: string, paramsOrPayload: unknown): string {
  return toHex32(
    sha256(
      new TextEncoder().encode(
        canonicalizeJson({
          operation,
          paramsOrPayload: paramsOrPayload ?? {}
        })
      )
    )
  );
}

export function computeFieldMask(fields: string[], connectorId = 'gmail'): bigint {
  return fieldsToMaskBigInt(connectorId, fields);
}

export function deriveAgentId(agentSecretHex: string): string {
  return KeyholeContracts.deriveCompactAgentId(agentSecretHex);
}

export function deriveNullifier(agentSecretHex: string, policyIdBytes32Hex: string, nonceHex: string): string {
  return KeyholeContracts.deriveCompactNullifier(
    agentSecretHex,
    stringToBytes32Hex(policyIdBytes32Hex),
    stringToBytes32Hex(nonceHex)
  );
}

export function computePolicyLeafHash(leaf: PolicyLeafData): string {
  return KeyholeContracts.computeCompactPolicyLeafHash(leaf);
}

export function computeActionCommitHash(params: {
  policyId: string;
  leafHash: string;
  requestedMask: boolean[];
  requestedRecords: number;
  isMutation: boolean;
  actionParamsHash: string;
  nullifier: string;
}): string {
  return KeyholeContracts.computeCompactActionCommitHash(params);
}

export function computeDisclosureClaimHash(params: {
  nullifier: string;
  complianceTag: string;
  redactedPayloadHash: string;
}): string {
  return KeyholeContracts.computeCompactDisclosureClaimHash({
    nullifier: params.nullifier,
    complianceTag: stringToBytes32Hex(params.complianceTag),
    redactedPayloadHash: params.redactedPayloadHash
  });
}

export function computeAuditCommitmentHash(audit: AuditWitnessData): string {
  return KeyholeContracts.computeCompactAuditCommitmentHash({
    ...audit,
    complianceTag: stringToBytes32Hex(audit.complianceTag)
  });
}

const compactBytes6Desc = new __compactRuntime.CompactTypeBytes(6);
const compactBytes32Desc = new __compactRuntime.CompactTypeBytes(32);
const compactVec2FieldDesc = new __compactRuntime.CompactTypeVector(2, __compactRuntime.CompactTypeField);
const compactLeafPreimageDesc: __compactRuntime.CompactType<{ domain_sep: Uint8Array; data: Uint8Array }> = {
  alignment: () => compactBytes6Desc.alignment().concat(compactBytes32Desc.alignment()),
  fromValue: (value) => ({
    domain_sep: compactBytes6Desc.fromValue(value),
    data: compactBytes32Desc.fromValue(value)
  }),
  toValue: (value) =>
    compactBytes6Desc.toValue(value.domain_sep).concat(compactBytes32Desc.toValue(value.data))
};
const COMPACT_LEAF_DOMAIN_SEP = new Uint8Array([109, 100, 110, 58, 108, 104]); // "mdn:lh"

function computeCompactMerklePathRootHex(pathData: MerklePathData): string {
  const compactPath = KeyholeContracts.toCompactMerklePath(pathData);
  let acc = __compactRuntime.degradeToTransient(
    __compactRuntime.persistentHash(compactLeafPreimageDesc, {
      domain_sep: COMPACT_LEAF_DOMAIN_SEP,
      data: compactPath.leaf
    })
  );
  for (const entry of compactPath.path) {
    const left = entry.goes_left ? acc : entry.sibling.field;
    const right = entry.goes_left ? entry.sibling.field : acc;
    acc = __compactRuntime.transientHash(compactVec2FieldDesc, [left, right]);
  }
  return `0x${acc.toString(16).padStart(64, '0')}`;
}

/**
 * Compact-canonical depth-16 Merkle tree backed by @keyhole/contracts CompactPolicyMerkleTree
 * (StateBoundedMerkleTree(16) matching HistoricMerkleTree<16, Bytes<32>> bit-for-bit).
 */
export class PolicyMerkleTree {
  public static readonly DEPTH = POLICY_TREE_DEPTH;
  private readonly compactTree: KeyholeContracts.CompactPolicyMerkleTree;

  constructor(initialLeafHashes: string[] = []) {
    this.compactTree = new KeyholeContracts.CompactPolicyMerkleTree();
    for (let i = 0; i < initialLeafHashes.length; i++) {
      this.compactTree.insertAt(i, initialLeafHashes[i]);
    }
  }

  public setLeaf(index: number, leafHash: string): void {
    this.compactTree.insertAt(index, leafHash);
  }

  public getRoot(): string {
    return this.compactTree.getRoot();
  }

  public getPath(index: number): MerklePathData {
    return this.compactTree.getPath(index);
  }

  public static verifyPath(pathData: MerklePathData, expectedRoot: string): boolean {
    if (!pathData || !Array.isArray(pathData.path) || pathData.path.length !== PolicyMerkleTree.DEPTH) {
      return false;
    }
    try {
      const computedRoot = computeCompactMerklePathRootHex(pathData);
      return computedRoot.toLowerCase() === KeyholeContracts.normalizeHex32(expectedRoot).toLowerCase();
    } catch {
      return false;
    }
  }
}

/**
 * Single-writer FIFO transaction queue serializing all Midnight prove/submit/finality
 * operations to prevent UTXO/DUST coin contention and contract state root races.
 */
export class MidnightTxQueue {
  private tail: Promise<void> = Promise.resolve();
  private activeCount = 0;
  private pendingCount = 0;

  constructor(private readonly timeoutMs: number = 30_000) {}

  public getStats(): { active: number; pending: number; timeoutMs: number } {
    return {
      active: this.activeCount,
      pending: this.pendingCount,
      timeoutMs: this.timeoutMs
    };
  }

  public async runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    this.pendingCount++;
    const previous = this.tail;

    let releaseNext!: () => void;
    const currentLock = new Promise<void>((resolve) => {
      releaseNext = resolve;
    });
    this.tail = previous.then(() => currentLock, () => currentLock);

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        previous,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(
              new MidnightUnavailableError(
                `MidnightTxQueue timeout exceeded after ${this.timeoutMs}ms waiting for transaction slot`
              )
            );
          }, this.timeoutMs);
        })
      ]);
    } catch (err) {
      this.pendingCount--;
      releaseNext();
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }

    this.pendingCount--;
    this.activeCount++;
    try {
      return await fn();
    } finally {
      this.activeCount--;
      releaseNext();
    }
  }
}

/**
 * Live Midnight.js 5.0.1 Devnet Transport connecting to:
 *  - Midnight Proof Server (:6300)
 *  - Midnight Node JSON-RPC (:9944)
 *  - Midnight Indexer GraphQL (:8088)
 * Fails closed (MidnightUnavailableError / 503) if any service or deployed contract is unreachable.
 */
export class LiveMidnightTransport implements MidnightTransport {
  public readonly contractAddress: string;
  public readonly networkId: string;
  private readonly nodeUrl: string;
  private readonly indexerUrl: string;
  private readonly indexerWsUrl: string;
  private readonly proofServerUrl: string;
  private readonly walletSeed?: string;
  private contractSession: KeyholeContracts.KeyholeContractSession | null = null;
  private sessionPromise: Promise<KeyholeContracts.KeyholeContractSession> | null = null;

  constructor(config: GatewayConfig) {
    this.contractAddress = config.midnightContractAddress;
    this.networkId = config.midnightNetworkId;
    this.nodeUrl = config.midnightNodeUrl;
    this.indexerUrl = config.midnightIndexerUrl;
    this.indexerWsUrl = config.midnightIndexerWsUrl;
    this.proofServerUrl = config.midnightProofServerUrl;
    this.walletSeed = config.midnightWalletSeed;
  }

  private async ensureProvidersAndContract(): Promise<KeyholeContracts.KeyholeContractSession> {
    if (this.contractSession) {
      return this.contractSession;
    }
    if (this.sessionPromise) {
      return this.sessionPromise;
    }

    this.sessionPromise = (async () => {
      const health = await this.healthCheck();
      if (!health.proofServerOk) {
        throw new MidnightUnavailableError(
          `Midnight Proof Server unreachable at ${this.proofServerUrl}`
        );
      }
      if (!health.nodeOk) {
        throw new MidnightUnavailableError(
          `Midnight Node unreachable at ${this.nodeUrl}`
        );
      }
      if (!health.indexerOk || !health.contractFound) {
        throw new MidnightUnavailableError(
          `Midnight Indexer unreachable at ${this.indexerUrl} or contract ${this.contractAddress} not deployed`
        );
      }

      const session = await KeyholeContracts.createDeployedContractSession({
        contractAddress: this.contractAddress,
        networkId: this.networkId,
        nodeUrl: this.nodeUrl,
        indexerUrl: this.indexerUrl,
        indexerWsUrl: this.indexerWsUrl,
        proofServerUrl: this.proofServerUrl,
        walletSeed: this.walletSeed
      });
      this.contractSession = session;
      return session;
    })();

    try {
      return await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      throw err;
    }
  }

  public async close(): Promise<void> {
    const pending = this.sessionPromise;
    const existing = this.contractSession;
    this.contractSession = null;
    this.sessionPromise = null;
    if (existing) {
      await existing.close();
      return;
    }
    if (pending) {
      try {
        const session = await pending;
        await session.close();
      } catch {
        // Ignore initialization errors during shutdown
      }
    }
  }

  public async healthCheck(): Promise<MidnightHealthStatus> {
    let proofServerOk = false;
    let nodeOk = false;
    let indexerOk = false;
    let contractFound = false;
    let blockHeight: number | null = null;
    let policyRoot: string | null = null;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    try {
      // 1. Check Proof Server
      try {
        const psRes = await fetch(`${this.proofServerUrl.replace(/\/$/, '')}/version`, {
          signal: controller.signal
        });
        proofServerOk = psRes.ok;
      } catch {
        try {
          const psHealth = await fetch(`${this.proofServerUrl.replace(/\/$/, '')}/health`, {
            signal: controller.signal
          });
          proofServerOk = psHealth.ok;
        } catch {
          proofServerOk = false;
        }
      }

      // 2. Check Midnight Node RPC
      try {
        const rpcUrl = this.nodeUrl.replace(/^ws/, 'http');
        const nodeRes = await fetch(rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'system_health', params: [] }),
          signal: controller.signal
        });
        nodeOk = nodeRes.ok;
      } catch {
        nodeOk = false;
      }

      // 3. Check Midnight Indexer GraphQL & Deployed Contract
      try {
        const query = `
          query ContractProbe($address: HexEncoded!) {
            block { height }
            contractAction(address: $address) {
              __typename
              address
              state
            }
          }
        `;
        const idxRes = await fetch(this.indexerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query,
            variables: { address: this.contractAddress }
          }),
          signal: controller.signal
        });

        if (idxRes.ok) {
          const body: any = await idxRes.json();
          if (body?.data) {
            indexerOk = true;
            blockHeight = typeof body.data.block?.height === 'number' ? body.data.block.height : 0;
            contractFound = Boolean(body.data.contractAction);
          }
        }
      } catch {
        indexerOk = false;
      }

      return { nodeOk, indexerOk, proofServerOk, contractFound, blockHeight, policyRoot };
    } finally {
      clearTimeout(timeout);
    }
  }

  private mapContractError(err: any, fallbackContext: string): never {
    if (err instanceof MidnightUnavailableError || err instanceof MidnightPolicyRejectedError) {
      throw err;
    }
    const msg = String(err?.message || err || fallbackContext);
    const lower = msg.toLowerCase();
    if (
      lower.includes('econnrefused') ||
      lower.includes('fetch failed') ||
      lower.includes('unreachable') ||
      lower.includes('timeout') ||
      lower.includes('503')
    ) {
      throw new MidnightUnavailableError(`${fallbackContext}: ${msg}`);
    }
    if (lower.includes('kill switch')) {
      throw new MidnightPolicyRejectedError(msg, 423, 'GLOBAL_KILL_SWITCH_ACTIVE');
    }
    if (lower.includes('revoked')) {
      throw new MidnightPolicyRejectedError(msg, 403, 'REVOKED_ON_CHAIN');
    }
    if (lower.includes('replay') || lower.includes('nullifier')) {
      throw new MidnightPolicyRejectedError(msg, 403, 'NULLIFIER_REPLAY_REJECTED');
    }
    if (lower.includes('budget')) {
      throw new MidnightPolicyRejectedError(msg, 403, 'BUDGET_EXCEEDED');
    }
    throw new MidnightPolicyRejectedError(`${fallbackContext}: ${msg}`, 403, 'MIDNIGHT_CIRCUIT_REJECTED');
  }

  public async registerPolicy(params: { leaf: PolicyLeafData; adminSecret: string }) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.registerPolicy === 'function') {
        return await session.registerPolicy(params);
      }
      throw new MidnightUnavailableError(
        'Deployed Midnight contract session does not expose registerPolicy(). Ensure @keyhole/contracts is compiled and deployed.'
      );
    } catch (err) {
      this.mapContractError(err, 'Midnight register_policy failed');
    }
  }

  public async authorizeAndConsumeAction(params: {
    publicPolicyId: string;
    publicAgentId: string;
    publicNullifier: string;
    publicActionCost: bigint;
    publicEpoch: bigint;
    publicConnectorIdHash: string;
    leaf: PolicyLeafData;
    merklePath: MerklePathData;
    actionWitness: ActionRequestWitnessData;
  }) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.authorizeAndConsumeAction === 'function') {
        return await session.authorizeAndConsumeAction(params);
      }
      throw new MidnightUnavailableError(
        'Deployed Midnight contract session does not expose authorizeAndConsumeAction().'
      );
    } catch (err) {
      this.mapContractError(err, 'Midnight authorize_and_consume_action failed');
    }
  }

  public async recordSelectiveDisclosureAudit(params: {
    publicNullifier: string;
    publicDisclosureClaim: string;
    publicAuditCommitment: string;
    leaf: PolicyLeafData;
    auditWitness: AuditWitnessData;
  }) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.recordSelectiveDisclosureAudit === 'function') {
        return await session.recordSelectiveDisclosureAudit(params);
      }
      throw new MidnightUnavailableError(
        'Deployed Midnight contract session does not expose recordSelectiveDisclosureAudit().'
      );
    } catch (err) {
      this.mapContractError(err, 'Midnight record_selective_disclosure_audit failed');
    }
  }

  public async tripKillSwitch(adminSecret: string) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.tripKillSwitch === 'function') {
        return await session.tripKillSwitch(adminSecret);
      }
      throw new MidnightUnavailableError('Deployed Midnight contract session does not expose tripKillSwitch().');
    } catch (err) {
      this.mapContractError(err, 'Midnight trip_kill_switch failed');
    }
  }

  public async restoreKillSwitch(adminSecret: string) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.restoreKillSwitch === 'function') {
        return await session.restoreKillSwitch(adminSecret);
      }
      throw new MidnightUnavailableError('Deployed Midnight contract session does not expose restoreKillSwitch().');
    } catch (err) {
      this.mapContractError(err, 'Midnight restore_kill_switch failed');
    }
  }

  public async revokePolicy(policyIdBytes32: string, adminSecret: string) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.revokePolicy === 'function') {
        return await session.revokePolicy(policyIdBytes32, adminSecret);
      }
      throw new MidnightUnavailableError('Deployed Midnight contract session does not expose revokePolicy().');
    } catch (err) {
      this.mapContractError(err, 'Midnight revoke_policy failed');
    }
  }

  public async revokeAgent(agentIdBytes32: string, adminSecret: string) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.revokeAgent === 'function') {
        return await session.revokeAgent(agentIdBytes32, adminSecret);
      }
      throw new MidnightUnavailableError('Deployed Midnight contract session does not expose revokeAgent().');
    } catch (err) {
      this.mapContractError(err, 'Midnight revoke_agent failed');
    }
  }

  public async advanceEpoch(adminSecret: string) {
    try {
      const session = await this.ensureProvidersAndContract();
      if (typeof session.advanceEpoch === 'function') {
        return await session.advanceEpoch(adminSecret);
      }
      throw new MidnightUnavailableError('Deployed Midnight contract session does not expose advanceEpoch().');
    } catch (err) {
      this.mapContractError(err, 'Midnight advance_epoch failed');
    }
  }

  public async queryContractState(): Promise<OnChainContractState> {
    const health = await this.healthCheck();
    if (!health.indexerOk || !health.contractFound) {
      throw new MidnightUnavailableError(
        `Midnight Indexer unreachable at ${this.indexerUrl} or contract ${this.contractAddress} not found`
      );
    }

    const session = await this.ensureProvidersAndContract();
    if (typeof session.queryContractState === 'function') {
      return await session.queryContractState();
    }

    throw new MidnightUnavailableError(
      'Deployed Midnight contract session does not expose queryContractState().'
    );
  }

  public async verifyDisclosureClaim(params: { nullifier: string; expectedClaim: string }) {
    const session = await this.ensureProvidersAndContract();
    if (typeof session.verifyDisclosureClaim === 'function') {
      return await session.verifyDisclosureClaim(params);
    }
    throw new MidnightUnavailableError(
      'Deployed Midnight contract session does not expose verifyDisclosureClaim().'
    );
  }
}

/**
 * Strict fail-closed MidnightProofClient.
 * Zero fallback bitmask provers, zero fabricated tx hashes, zero dummyContractAddress().
 */
export class MidnightProofClient {
  public readonly txQueue: MidnightTxQueue;
  private readonly transport: MidnightTransport;

  constructor(configOrTransport: GatewayConfig | MidnightTransport, queueTimeoutMs = 30_000) {
    if ('authorizeAndConsumeAction' in configOrTransport) {
      this.transport = configOrTransport;
      this.txQueue = new MidnightTxQueue(queueTimeoutMs);
    } else {
      this.transport = new LiveMidnightTransport(configOrTransport);
      this.txQueue = new MidnightTxQueue(configOrTransport.midnightTxQueueTimeoutMs);
    }
  }

  public getContractAddress(): string {
    return this.transport.contractAddress;
  }

  public getNetworkId(): string {
    return this.transport.networkId;
  }

  public async initialize(): Promise<void> {
    const health = await this.transport.healthCheck();
    if (!health.nodeOk || !health.indexerOk || !health.proofServerOk || !health.contractFound) {
      throw new MidnightUnavailableError(
        `Midnight stack fail-closed startup check failed (node=${health.nodeOk}, indexer=${health.indexerOk}, proofServer=${health.proofServerOk}, contractFound=${health.contractFound})`
      );
    }
  }

  public async healthCheck(): Promise<MidnightHealthStatus> {
    return this.transport.healthCheck();
  }

  public async getContractState(): Promise<OnChainContractState> {
    return this.transport.queryContractState();
  }

  public async registerPolicyOnChain(
    leaf: PolicyLeafData,
    adminSecret: string
  ): Promise<{ leafHash: string; leafIndex: number; txId: string; blockHeight: number; policyRoot: string }> {
    return this.txQueue.runExclusive(() =>
      this.transport.registerPolicy({ leaf, adminSecret })
    );
  }

  public async authorizeAction(
    input: Phase2AuthorizationInput
  ): Promise<Phase2AuthorizationResult> {
    const requestedMask = fieldsToMaskVector(input.connectorId, input.requestedFields);
    const agentId = deriveAgentId(input.agentSecret);
    const publicPolicyId = stringToBytes32Hex(input.policyId);
    const publicConnectorIdHash = stringToBytes32Hex(input.connectorId);
    const publicNullifier = deriveNullifier(input.agentSecret, publicPolicyId, input.nonce);

    return this.txQueue.runExclusive(async () => {
      const res = await this.transport.authorizeAndConsumeAction({
        publicPolicyId,
        publicAgentId: agentId,
        publicNullifier,
        publicActionCost: input.actionCost,
        publicEpoch: input.epoch,
        publicConnectorIdHash,
        leaf: input.policyLeaf,
        merklePath: input.merklePath,
        actionWitness: {
          agentSecret: secretToBytes32Hex(input.agentSecret),
          nonce: stringToBytes32Hex(input.nonce),
          requestedMask,
          requestedRecords: input.requestedRecords,
          oldestRecordTimestamp: input.oldestRecordTimestamp,
          actionCost: input.actionCost,
          isMutation: input.isMutation,
          actionParamsHash: input.actionParamsHash
        }
      });

      return {
        nullifier: publicNullifier,
        agentId,
        actionCommit: res.actionCommit,
        authorizeTxId: res.txId,
        blockHeight: res.blockHeight,
        contractAddress: res.contractAddress,
        requestedMask,
        epoch: res.epoch
      };
    });
  }

  public async recordSelectiveDisclosureAudit(
    input: Phase4AuditInput,
    phase2: Phase2AuthorizationResult,
    requestId: string
  ): Promise<ProofResult> {
    const deliveredMask = fieldsToMaskVector(input.policyLeaf.connectorId, input.deliveredFields);
    const rawUpstreamHash = computeRawUpstreamHash(input.rawUpstreamPayload);
    const redactedPayloadHash = computeRawUpstreamHash(input.redactedPayload);
    const complianceTagLabel =
      input.complianceTag || `KEYHOLE_COMPLIANT:${input.policyLeaf.rawPolicyId}`;
    const complianceTag = stringToBytes32Hex(complianceTagLabel);
    const auditorSalt = input.auditorSalt || toHex32(crypto.randomBytes(32));

    const auditWitness: AuditWitnessData = {
      rawUpstreamHash,
      redactedPayloadHash,
      deliveredMask,
      deliveredRecords: input.deliveredRecords,
      actualOldestRecordTimestamp: input.actualOldestRecordTimestamp,
      requestedMask: input.requestedMask,
      requestedRecords: input.requestedRecords,
      isMutation: input.isMutation,
      actionParamsHash: input.actionParamsHash,
      complianceTag,
      auditorSalt
    };

    const publicDisclosureClaim = computeDisclosureClaimHash({
      nullifier: input.nullifier,
      complianceTag,
      redactedPayloadHash
    });
    const publicAuditCommitment = computeAuditCommitmentHash(auditWitness);

    const auditRes = await this.txQueue.runExclusive(() =>
      this.transport.recordSelectiveDisclosureAudit({
        publicNullifier: input.nullifier,
        publicDisclosureClaim,
        publicAuditCommitment,
        leaf: input.policyLeaf,
        auditWitness
      })
    );

    const allowedBig = maskVectorToBigInt(input.policyLeaf.allowedMask);
    const deliveredBig = maskVectorToBigInt(deliveredMask);
    const violationBits = deliveredBig & ~allowedBig;
    const leafHash = computePolicyLeafHash(input.policyLeaf);

    return {
      proofId: `proof_${requestId}`,
      policyId: input.policyLeaf.rawPolicyId || input.policyLeaf.policyId,
      contractAddress: auditRes.contractAddress,
      circuitName: 'keyhole_enforcer::authorize_and_consume_action+record_selective_disclosure_audit',
      policyCommitment: leafHash,
      responseCommitment: auditRes.auditCommitment,
      rawUpstreamHash,
      redactedPayloadHash,
      complianceTag: complianceTagLabel,
      disclosureClaim: auditRes.disclosureClaim,
      auditCommitment: auditRes.auditCommitment,
      nullifier: input.nullifier,
      actionCommit: phase2.actionCommit,
      authorizeTxId: phase2.authorizeTxId,
      auditTxId: auditRes.txId,
      midnightTxId: auditRes.txId || phase2.authorizeTxId,
      blockHeight: auditRes.blockHeight,
      allowedFieldMask: '0x' + allowedBig.toString(16).padStart(8, '0'),
      responseFieldMask: '0x' + deliveredBig.toString(16).padStart(8, '0'),
      violationBits: '0x' + violationBits.toString(16).padStart(8, '0'),
      isCompliant: violationBits === 0n,
      proverEngine: 'midnight-proof-server',
      timestamp: new Date().toISOString()
    };
  }

  public async verifyDisclosureOnChain(params: {
    nullifier: string;
    complianceTag: string;
    redactedPayloadHash: string;
  }): Promise<{
    verified: boolean;
    expectedClaim: string;
    onChainClaim: string | null;
    blockHeight: number;
    contractAddress: string;
    rawPayloadDisclosed: false;
  }> {
    const expectedClaim = computeDisclosureClaimHash({
      nullifier: params.nullifier,
      complianceTag: params.complianceTag,
      redactedPayloadHash: params.redactedPayloadHash
    });

    const result = await this.transport.verifyDisclosureClaim({
      nullifier: params.nullifier,
      expectedClaim
    });

    return {
      verified: result.verified,
      expectedClaim,
      onChainClaim: result.onChainClaim,
      blockHeight: result.blockHeight,
      contractAddress: result.contractAddress,
      rawPayloadDisclosed: false
    };
  }

  public async tripKillSwitch(adminSecret: string): Promise<{ txId: string; blockHeight: number }> {
    return this.txQueue.runExclusive(() => this.transport.tripKillSwitch(adminSecret));
  }

  public async restoreKillSwitch(adminSecret: string): Promise<{ txId: string; blockHeight: number }> {
    return this.txQueue.runExclusive(() => this.transport.restoreKillSwitch(adminSecret));
  }

  public async revokePolicy(
    policyId: string,
    adminSecret: string
  ): Promise<{ txId: string; blockHeight: number }> {
    const policyIdBytes32 = stringToBytes32Hex(policyId);
    return this.txQueue.runExclusive(() => this.transport.revokePolicy(policyIdBytes32, adminSecret));
  }

  public async revokeAgent(
    agentIdOrSecret: string,
    adminSecret: string
  ): Promise<{ txId: string; blockHeight: number }> {
    const agentIdBytes32 = /^0x[0-9a-fA-F]{64}$/.test(agentIdOrSecret)
      ? agentIdOrSecret.toLowerCase()
      : deriveAgentId(agentIdOrSecret);
    return this.txQueue.runExclusive(() => this.transport.revokeAgent(agentIdBytes32, adminSecret));
  }

  public async advanceEpoch(
    adminSecret: string
  ): Promise<{ txId: string; blockHeight: number; currentEpoch: bigint }> {
    return this.txQueue.runExclusive(() => this.transport.advanceEpoch(adminSecret));
  }

  public async close(): Promise<void> {
    if (typeof this.transport.close === 'function') {
      await this.transport.close();
    }
  }
}
