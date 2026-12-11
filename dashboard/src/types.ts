export interface ScopePolicyConstraints {
  maxRecordsPerQuery?: number;
  maxAgeDays?: number;
  requireZeroKnowledgeProof?: boolean;
  budgetCap?: number;
  allowMutation?: boolean;
}

export interface ScopePolicy {
  id: string;
  name: string;
  connectorId: string;
  description: string;
  allowedFields: string[];
  allowedLabels?: string[];
  maxMessageCount?: number;
  budgetCap?: number;
  allowMutation?: boolean;
  createdAt?: string;
  status: 'active' | 'paused' | 'revoked';
  constraints?: ScopePolicyConstraints;
}

export type AuditEventType = 'COMPLIANT' | 'BLOCKED' | 'INIT';

export interface ProofDetails {
  midnightTxId?: string;
  authorizeTxId?: string;
  auditTxId?: string;
  contractAddress?: string | null;
  circuitId?: string;
  circuitName?: string;
  policyCommitment: string;
  responseCommitment: string;
  rawUpstreamHash?: string;
  disclosureClaim?: string;
  auditCommitment?: string;
  nullifier?: string;
  complianceTag?: string;
  redactedPayloadHash?: string;
  policyId?: string;
  blockHeight?: number | null;
  proverEngine?: string;
  zkProofVerified: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  connectionId: string;
  policyName: string;
  connectorId: string;
  type: AuditEventType;
  reason: string;
  requestedFields: string[];
  allowedFields: string[];
  deliveredFieldCount: number;
  recordCount: number;
  proofId?: string;
  midnightTxId?: string;
  authorizeTxId?: string;
  auditTxId?: string;
  nullifier?: string;
  disclosureClaim?: string;
  complianceTag?: string;
  redactedPayloadHash?: string;
  blockHeight?: number | null;
  reconciliationStatus?: 'SETTLED' | 'ROLLED_BACK' | 'PENDING_AUDIT';
  clientIp?: string;
  proofDetails?: ProofDetails;
}

export interface ConnectorInfo {
  id: string;
  displayName: string;
  availableFields: string[];
  isConfigured: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  role: 'admin' | 'security_auditor' | 'developer' | 'agent' | 'sandbox_demo';
  name: string;
}
