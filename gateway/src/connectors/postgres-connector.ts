import { DataConnector, FetchParams, RawRecord, ConnectorConfigResult } from './connector-interface.js';
import type { LocalSqliteBackend } from '../backends/local-sqlite-backend.js';

export class PostgresConnector implements DataConnector {
  public readonly id = 'postgres';
  public readonly displayName = 'PostgreSQL & SQL Enterprise Proxy';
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
    'passwords'
  ];

  private configured = false;
  private liveApi = false;
  private useLocalSqlite = false;
  private connectionUri: string | null = null;
  private identifier = 'Unconfigured (Sandbox available)';

  constructor(private readonly sqliteBackend?: LocalSqliteBackend) {
    const envUri = (process.env.POSTGRES_CONNECTION_URI || '').trim();
    if (envUri) {
      this.configured = true;
      this.liveApi = true;
      this.connectionUri = envUri;
      try {
        const parsed = new URL(envUri);
        this.identifier = `postgresql://${parsed.host}${parsed.pathname}`;
      } catch {
        this.identifier = 'postgresql://configured';
      }
    } else if (this.sqliteBackend) {
      this.configured = true;
      this.liveApi = true;
      this.useLocalSqlite = true;
      this.identifier = `sqlite://${this.sqliteBackend.dbPath} (Local SQLite Proxy)`;
    }
  }

  public isConfigured(): boolean {
    return this.configured;
  }

  public isLive(): boolean {
    return this.liveApi;
  }

  public getIdentifier(): string {
    return this.identifier;
  }

  public async configure(creds: Record<string, any>): Promise<ConnectorConfigResult> {
    const uri = (creds.connectionString || creds.uri || creds.genericInput1 || '').trim();

    if (!uri) {
      throw new Error('PostgreSQL Connection URI is required.');
    }

    if (uri === 'sqlite://local' || uri.startsWith('sqlite://')) {
      if (!this.sqliteBackend) {
        throw new Error('Local SQLite backend is not attached to PostgresConnector.');
      }
      this.configured = true;
      this.liveApi = true;
      this.useLocalSqlite = true;
      this.connectionUri = uri;
      this.identifier = `sqlite://${this.sqliteBackend.dbPath} (Live Local SQL)`;
      return {
        success: true,
        identifier: this.identifier,
        isLive: true,
        message: 'Connected to live local SQLite enterprise backend.'
      };
    }

    const isSandbox = uri.includes('demo') || uri.includes('prod-replica.aws.rds');
    const isValidFormat = uri.startsWith('postgresql://') || uri.startsWith('postgres://');

    if (!isValidFormat) {
      throw new Error(
        `Invalid PostgreSQL connection URI "${uri.substring(0, 15)}...". URIs must begin with 'postgresql://', 'postgres://', or 'sqlite://local'.`
      );
    }

    if (isSandbox) {
      this.configured = true;
      this.liveApi = false;
      this.useLocalSqlite = false;
      this.connectionUri = uri;
      this.identifier = 'postgresql://prod-replica.aws.rds:5432 (Sandbox)';
      return {
        success: true,
        identifier: this.identifier,
        isLive: false,
        message: 'Connected in Verified Sandbox Mode with sample enterprise database proxy tables.'
      };
    }

    // Live PostgreSQL connection validation (fail-closed)
    try {
      const parsed = new URL(uri);
      const pgMod: any = await import('pg' as string).catch(() => null);
      if (!pgMod || !pgMod.Client) {
        throw new Error(
          'Live PostgreSQL driver "pg" is not installed; install "pg" or configure sqlite://local.'
        );
      }

      const client = new pgMod.Client({ connectionString: uri, connectionTimeoutMillis: 4000 });
      await client.connect();
      try {
        await client.query('SELECT 1');
      } finally {
        await client.end().catch(() => {});
      }

      this.configured = true;
      this.liveApi = true;
      this.useLocalSqlite = false;
      this.connectionUri = uri;
      this.identifier = `postgresql://${parsed.host}${parsed.pathname}`;

      return {
        success: true,
        identifier: this.identifier,
        isLive: true,
        message: `Successfully connected to live PostgreSQL host ${parsed.host}.`
      };
    } catch (err: any) {
      throw new Error(`Live PostgreSQL connection failed: ${err.message}`);
    }
  }

  public disconnect(): void {
    this.configured = false;
    this.liveApi = false;
    this.useLocalSqlite = false;
    this.connectionUri = null;
    this.identifier = 'Unconfigured';
  }

  public async fetch(params: FetchParams): Promise<RawRecord[]> {
    const max = Math.max(1, Math.min(100, params.maxResults || 10));

    if (this.liveApi) {
      if (this.useLocalSqlite && this.sqliteBackend) {
        return this.sqliteBackend.queryCustomerAccounts(this.availableFields, max);
      }

      if (!this.connectionUri) {
        const err: any = new Error('Live PostgreSQL connector has no connection URI configured.');
        err.statusCode = 503;
        throw err;
      }

      const pgMod: any = await import('pg' as string).catch(() => null);
      if (!pgMod || !pgMod.Client) {
        const err: any = new Error(
          'Live PostgreSQL query failed: "pg" driver package is not installed.'
        );
        err.statusCode = 503;
        throw err;
      }

      const client = new pgMod.Client({
        connectionString: this.connectionUri,
        connectionTimeoutMillis: 5000
      });

      try {
        await client.connect();
        const result = await client.query(
          `SELECT id, row_id, customer_tier, subscription_status, region, last_active_date, credit_card_hash, pii_address, salary, passwords
           FROM customer_accounts
           ORDER BY row_id ASC
           LIMIT $1`,
          [max]
        );
        return result.rows || [];
      } catch (err: any) {
        const liveErr: any = new Error(`Live PostgreSQL fetch failed: ${err.message}`);
        liveErr.statusCode = 502;
        throw liveErr;
      } finally {
        await client.end().catch(() => {});
      }
    }

    // Explicit Sandbox Mode only
    const sampleDbRows: RawRecord[] = [
      {
        id: 'cust_row_8801',
        row_id: 'cust_row_8801',
        customer_tier: 'Enterprise Tier 1',
        subscription_status: 'ACTIVE_PAID',
        region: 'us-east-1',
        last_active_date: '2026-08-27T18:22:00Z',
        credit_card_hash: '4111-XXXX-XXXX-9912 (EXP: 12/28)',
        pii_address: '742 Evergreen Terrace, Springfield, OR',
        salary: '$185,000.00 USD',
        passwords: '$2a$12$e8Y9Uq0sL.8zN0n1F2j3K4l5M6n7O8p9Q'
      },
      {
        id: 'cust_row_8802',
        row_id: 'cust_row_8802',
        customer_tier: 'Growth Tier',
        subscription_status: 'ACTIVE_TRIAL',
        region: 'eu-central-1',
        last_active_date: '2026-08-28T04:10:00Z',
        credit_card_hash: '5500-XXXX-XXXX-4421 (EXP: 09/27)',
        pii_address: '10 Downing Street, London, UK',
        salary: '£140,000.00 GBP',
        passwords: '$2a$12$x7V6W5u4T3s2R1q0P9o8N7m6L5k4J3h2G'
      }
    ];

    return sampleDbRows.slice(0, max);
  }
}
