import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
import * as ledgerV9 from '@midnightntwrk/ledger-v9';
import { Contract, ledger, type ActionCommit, type ActionRequestWitness, type AuditWitness, type Ledger, type PolicyLeaf, type Witnesses } from '@keyhole/contracts/contract';
export type MerkleTreeDigest = __compactRuntime.MerkleTreeDigest;
export type MerkleTreePath = __compactRuntime.MerkleTreePath<Uint8Array>;
export { Contract, ledger };
export type { ActionCommit, ActionRequestWitness, AuditWitness, Ledger, PolicyLeaf, Witnesses };
export declare const ZK_CONFIG_PATH: string;
export declare const POLICY_TREE_DEPTH = 16;
export declare function bytes32ToHex(bytes: Uint8Array): string;
export declare function normalizeHex32(hex: string): string;
export declare function hexToBytes32(input: string | Uint8Array): Uint8Array;
export declare function secretInputToBytes32(secret: string | Uint8Array): Uint8Array;
export interface PolicyLeafData {
    policyId: string;
    rawPolicyId?: string;
    connectorId?: string;
    connectorIdHash: string;
    allowedMask: boolean[];
    maxRecords: number;
    minAllowedTimestamp: bigint;
    budgetCap: bigint;
    allowMutation: boolean;
}
export interface MerklePathEntry {
    sibling: string;
    goesLeft: boolean;
}
export interface MerklePathData {
    leaf: string;
    path: MerklePathEntry[];
}
export interface ActionRequestWitnessData {
    agentSecret: string;
    nonce: string;
    requestedMask: boolean[];
    requestedRecords: number;
    oldestRecordTimestamp: bigint;
    actionCost: bigint;
    isMutation: boolean;
    actionParamsHash: string;
}
export interface AuditWitnessData {
    rawUpstreamHash: string;
    redactedPayloadHash: string;
    deliveredMask: boolean[];
    deliveredRecords: number;
    actualOldestRecordTimestamp: bigint;
    requestedMask: boolean[];
    requestedRecords: number;
    isMutation: boolean;
    actionParamsHash: string;
    complianceTag: string;
    auditorSalt: string;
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
export type PolicyLeafInput = PolicyLeaf | PolicyLeafData;
export type ActionRequestWitnessInput = ActionRequestWitness | ActionRequestWitnessData;
export type AuditWitnessInput = AuditWitness | AuditWitnessData;
export type ActionCommitInput = ActionCommit | {
    policyId: string | Uint8Array;
    leafHash: string | Uint8Array;
    requestedMask: boolean[];
    requestedRecords: number;
    isMutation: boolean;
    actionParamsHash: string | Uint8Array;
    nullifier: string | Uint8Array;
};
export declare function toCompactPolicyLeaf(leaf: PolicyLeafInput): PolicyLeaf;
export declare function toCompactActionRequestWitness(w: ActionRequestWitnessInput): ActionRequestWitness;
export declare function toCompactAuditWitness(w: AuditWitnessInput): AuditWitness;
export declare function toCompactActionCommit(c: ActionCommitInput): ActionCommit;
export declare function toCompactMerklePath(pathData: MerkleTreePath | MerklePathData | {
    leaf: string | Uint8Array;
    path: Array<{
        sibling: string | bigint | {
            field: bigint;
        };
        goesLeft?: boolean;
        goes_left?: boolean;
    }>;
}): MerkleTreePath;
export declare function computeCompactAdminCommitment(adminSecret: string | Uint8Array): string;
export declare function deriveCompactAgentId(agentSecret: string | Uint8Array): string;
export declare function deriveCompactNullifier(agentSecret: string | Uint8Array, policyIdBytes32: string | Uint8Array, nonce: string | Uint8Array): string;
export declare function computeCompactPolicyLeafHash(leaf: PolicyLeafInput): string;
export declare function computeCompactActionCommitHash(commit: ActionCommitInput): string;
export declare function computeCompactDisclosureClaimHash(params: {
    nullifier: string | Uint8Array;
    complianceTag: string | Uint8Array;
    redactedPayloadHash: string | Uint8Array;
} | {
    nullifier: string | Uint8Array;
    compliance_tag: string | Uint8Array;
    redacted_payload_hash: string | Uint8Array;
}): string;
export declare function computeCompactAuditCommitmentHash(audit: AuditWitnessInput): string;
export declare class CompactPolicyMerkleTree {
    private tree;
    private leaves;
    constructor();
    get size(): number;
    insert(leafHash: string | Uint8Array): number;
    insertAt(index: number, leafHash: string | Uint8Array): void;
    getRootDigest(): MerkleTreeDigest;
    getRootBigInt(): bigint;
    getRoot(): string;
    getCompactPath(index: number): MerkleTreePath;
    getPath(index: number): MerklePathData;
}
export interface KeyholePrivateState {
    readonly initialized: boolean;
}
export interface KeyholeWitnessSlot {
    adminSecret?: Uint8Array;
    policyLeaf?: PolicyLeaf;
    merklePath?: MerkleTreePath;
    actionWitness?: ActionRequestWitness;
    auditWitness?: AuditWitness;
}
export declare function createKeyholeWitnesses(slot: KeyholeWitnessSlot): Witnesses<KeyholePrivateState>;
export interface MidnightConnectionParams {
    networkId?: string;
    nodeUrl?: string;
    indexerUrl?: string;
    indexerWsUrl?: string;
    proofServerUrl?: string;
    walletSeed?: string;
    privateStateDbDir?: string;
    privateStoragePassword?: string;
    ttlSeconds?: number;
}
export interface KeyholeContractSession {
    readonly contractAddress: string;
    readonly networkId: string;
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
    tripKillSwitch(adminSecret: string): Promise<{
        txId: string;
        blockHeight: number;
    }>;
    restoreKillSwitch(adminSecret: string): Promise<{
        txId: string;
        blockHeight: number;
    }>;
    revokePolicy(policyIdBytes32: string, adminSecret: string): Promise<{
        txId: string;
        blockHeight: number;
    }>;
    revokeAgent(agentIdBytes32: string, adminSecret: string): Promise<{
        txId: string;
        blockHeight: number;
    }>;
    advanceEpoch(adminSecret: string): Promise<{
        txId: string;
        blockHeight: number;
        currentEpoch: bigint;
    }>;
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
    close(): Promise<void>;
}
export interface DeployKeyholeParams extends MidnightConnectionParams {
    adminSecret: string | Uint8Array;
    signingKey?: ledgerV9.SigningKey;
    privateStateId?: string;
}
export interface DeployKeyholeResult {
    contractAddress: string;
    deployTxId: string;
    blockHeight: number;
    policyRoot: string;
    adminCommitment: string;
    networkId: string;
    session: KeyholeContractSession;
}
export declare function deployKeyholeEnforcer(params: DeployKeyholeParams): Promise<DeployKeyholeResult>;
export interface CreateSessionParams extends MidnightConnectionParams {
    contractAddress: string;
    privateStateId?: string;
}
export declare function createDeployedContractSession(params: CreateSessionParams): Promise<KeyholeContractSession>;
//# sourceMappingURL=proof-helper.d.ts.map