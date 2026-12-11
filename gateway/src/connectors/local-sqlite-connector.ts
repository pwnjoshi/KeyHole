import {
  DataConnector,
  FetchParams,
  MutationParams,
  RawRecord,
  ConnectorConfigResult
} from './connector-interface.js';
import type { LocalSqliteBackend } from '../backends/local-sqlite-backend.js';

const ALL_CUSTOMER_COLUMNS = [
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
];

const ALL_EXPENSE_COLUMNS = [
  'id',
  'vendor',
  'subject',
  'amount_cents',
  'status',
  'approved_by',
  'tx_id',
  'created_at'
];

export class LocalSqliteConnector implements DataConnector {
  public readonly id = 'sqlite_enterprise';
  public readonly displayName = 'Local SQLite Enterprise DB (node:sqlite WAL)';
  public readonly isTransactional = true;
  public readonly availableFields = [
    'id',
    'row_id',
    'customer_tier',
    'subscription_status',
    'region',
    'last_active_date',
    'credit_card_hash',
    'pii_address',
    'salary',
    'passwords',
    'vendor',
    'subject',
    'amount_cents',
    'status',
    'approved_by',
    'tx_id',
    'created_at'
  ];

  constructor(private readonly db: LocalSqliteBackend) {}

  public isConfigured(): boolean {
    return true;
  }

  public isLive(): boolean {
    return true;
  }

  public getIdentifier(): string {
    return `sqlite://${this.db.dbPath} (WAL)`;
  }

  public async configure(): Promise<ConnectorConfigResult> {
    return {
      success: true,
      identifier: this.getIdentifier(),
      isLive: true,
      message: 'Connected to live local SQLite WAL enterprise database.'
    };
  }

  public async fetch(params: FetchParams): Promise<RawRecord[]> {
    const max = params.maxResults || 25;
    const requestedTable = params.table?.toLowerCase().trim();
    const isExpenseQuery =
      requestedTable === 'expense_approvals' ||
      Boolean(params.query && params.query.toLowerCase().includes('expense')) ||
      Boolean(
        params.requestedFields?.some((f) =>
          ['vendor', 'amount_cents', 'approved_by', 'tx_id', 'subject'].includes(f.toLowerCase())
        )
      );

    if (isExpenseQuery) {
      return this.db.queryExpenseApprovals(ALL_EXPENSE_COLUMNS, max);
    }

    // Return full real SQLite rows (including sensitive columns present in the DB)
    // so PolicyEngine computes rawUpstreamHash over actual DB rows and projects strictly to allowedFields.
    return this.db.queryCustomerAccounts(ALL_CUSTOMER_COLUMNS, max);
  }

  public beginTransaction(): void {
    this.db.beginImmediate();
  }

  public commitTransaction(): void {
    this.db.commitTransaction();
  }

  public rollbackTransaction(): void {
    this.db.rollbackTransaction();
  }

  public async mutate(params: MutationParams): Promise<RawRecord[]> {
    const payload = params.payload || {};
    const vendor = String(payload.vendor || '').trim();
    const subject = String(payload.subject || `${params.operation}: ${vendor || 'Expense'}`).trim();
    const amountCents = Number(payload.amount_cents ?? payload.amountCents ?? 0);

    if (!vendor) {
      throw new Error('Expense mutation requires a non-empty vendor.');
    }
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      throw new Error('Expense mutation requires a positive integer amount_cents.');
    }

    const row = this.db.insertExpenseApproval({
      id: payload.id ? String(payload.id) : undefined,
      vendor,
      subject,
      amount_cents: Math.trunc(amountCents),
      status: String(payload.status || 'APPROVED'),
      approved_by: String(payload.approved_by || params.actor || 'keyhole-agent'),
      tx_id: params.authorizeTxId ?? null
    });

    return [row];
  }

  public finalizeMutationTxId(recordIds: string[], auditTxId: string): void {
    for (const id of recordIds) {
      this.db.updateExpenseApprovalTxId(id, auditTxId);
    }
  }
}
