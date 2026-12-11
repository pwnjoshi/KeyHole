/**
 * Generic DataConnector interface.
 * Keyhole is connector-agnostic: the policy engine and Compact ZK circuit
 * operate strictly on field sets and records, with no direct dependencies on any provider.
 */

export interface FetchParams {
  query?: string;
  labelIds?: string[];
  maxResults?: number;
  timeMin?: Date;
  timeMax?: Date;
  table?: string;
  requestedFields?: string[];
}

export interface MutationParams {
  operation: 'approve_expense' | 'record_invoice' | string;
  table?: string;
  payload: Record<string, any>;
  actor?: string;
  authorizeTxId?: string;
}

export type RawRecord = Record<string, any>;

export interface ConnectorConfigResult {
  success: boolean;
  identifier: string;
  isLive: boolean;
  message?: string;
  error?: string;
}

export interface DataConnector {
  /** Unique connector identifier ('sqlite_enterprise', 'gmail', 'gcal', 'slack', 'github', 'm365', 'postgres', 'salesforce', 'notion', 'custom_rest') */
  readonly id: string;

  /** Human readable display name */
  readonly displayName: string;

  /** Full set of field identifiers this connector can theoretically return */
  readonly availableFields: string[];

  /** True when the connector supports atomic BEGIN IMMEDIATE / COMMIT / ROLLBACK transactions */
  readonly isTransactional?: boolean;

  /** True if credentials (OAuth tokens / API keys / Sandbox credentials) are configured and active */
  isConfigured(): boolean;

  /** True if connected to real live external/local production backend (not simulated sandbox) */
  isLive?(): boolean;

  /** Connected identifier (e.g. email, workspace domain, repo, db host) */
  getIdentifier?(): string;

  /** Validate credentials against live external API or sandbox profile */
  configure?(creds: Record<string, any>): Promise<ConnectorConfigResult>;

  /** Disconnect and wipe credentials */
  disconnect?(): void;

  /** Executes backend read call to retrieve raw records before policy filtering */
  fetch(params: FetchParams): Promise<RawRecord[]>;

  /** Optional transactional controls for local SQLite mutations */
  beginTransaction?(): void;
  commitTransaction?(): void;
  rollbackTransaction?(): void;
  mutate?(params: MutationParams): Promise<RawRecord[]>;
  finalizeMutationTxId?(recordIds: string[], auditTxId: string): void;
}
