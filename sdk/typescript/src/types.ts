export interface KeyholeConfig {
  gatewayUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}

export interface KeyholeProof {
  proofId: string;
  contractAddress: string | null;
  circuitName?: string;
  authorizeTxId?: string;
  auditTxId?: string;
  midnightTxId?: string;
  nullifier?: string;
  disclosureClaim?: string;
  auditCommitment?: string;
  policyCommitment: string;
  responseCommitment: string;
  rawUpstreamHash?: string;
  redactedPayloadHash?: string;
  complianceTag?: string;
  policyId?: string;
  allowedFieldMask?: string;
  responseFieldMask?: string;
  violationBits?: string;
  blockHeight?: number | null;
  complianceVerified: boolean;
  isCompliant?: boolean;
  proverLatencyMs: number;
  proverEngine: string;
  timestamp?: string;
}

export interface KeyholeQueryOptions {
  nonce?: string;
  params?: Record<string, unknown>;
  actionCost?: number;
  model?: string;
  operation?: string;
  payload?: Record<string, unknown>;
  requestedFields?: string[];
}

export interface KeyholeQueryResult {
  success: boolean;
  status?: string;
  records: Record<string, unknown>[];
  data?: Record<string, unknown>[];
  recordCount?: number;
  proof: KeyholeProof;
  connectionId: string;
  policyName?: string;
  redactedFields: string[];
  allowedFields?: string[];
  isLiveSource?: boolean;
  dataSource?: string;
  executionLatencyMs?: number;
}

export interface DisclosureVerificationRequest {
  nullifier: string;
  complianceTag: string;
  redactedPayloadHash: string;
}

export interface DisclosureVerificationResult {
  success: boolean;
  verified: boolean;
  blockHeight: number | null;
  contractAddress: string | null;
  onChainClaim: string | null;
  rawPayloadDisclosed: boolean;
}
