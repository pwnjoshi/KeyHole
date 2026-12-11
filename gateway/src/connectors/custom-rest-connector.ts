import { DataConnector, FetchParams, RawRecord, ConnectorConfigResult } from './connector-interface.js';

export class CustomRestConnector implements DataConnector {
  public readonly id = 'custom_rest';
  public readonly displayName = 'Custom REST / OpenAPI Webhook';
  public readonly availableFields = [
    'endpoint',
    'status_code',
    'timestamp',
    'response_time_ms',
    'service_name',
    'declared_json_keys',
    'authorization_header',
    'session_jwt',
    'internal_server_ip',
    'unauthorized_payload_fields'
  ];

  private configured = false;
  private liveApi = false;
  private endpointUrl: string | null = null;
  private authHeader: string | null = null;
  private identifier = 'https://api.internal.corp/v1/telemetry (Sandbox)';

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
    const url = (creds.genericInput1 || creds.url || creds.endpoint || '').trim();
    const authHeader = (creds.genericInput2 || creds.token || creds.authHeader || '').trim();

    if (!url) {
      throw new Error('Endpoint URL is required for Custom REST Webhook.');
    }

    const isSandbox =
      url.includes('internal.corp') || url.includes('demo') || authHeader.includes('demo');

    if (isSandbox) {
      this.configured = true;
      this.liveApi = false;
      this.endpointUrl = url;
      this.authHeader = authHeader || null;
      this.identifier = 'https://api.internal.corp/v1/telemetry (Sandbox)';
      return {
        success: true,
        identifier: this.identifier,
        isLive: false,
        message: 'Connected in Verified Sandbox Mode with sample internal telemetry microservice payloads.'
      };
    }

    let parsed: URL;
    try {
      parsed = new URL(url);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Only http:// and https:// endpoints are supported.');
      }
    } catch (err: any) {
      throw new Error('Invalid URL structure: ' + err.message);
    }

    // Verify endpoint reachability in live mode
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (authHeader) {
      headers['Authorization'] = authHeader.startsWith('Bearer ')
        ? authHeader
        : `Bearer ${authHeader}`;
    }

    const res = await fetch(url, { method: 'GET', headers });
    if (!res.ok) {
      throw new Error(`Live REST endpoint verification failed (${res.status} ${res.statusText}).`);
    }

    this.configured = true;
    this.liveApi = true;
    this.endpointUrl = url;
    this.authHeader = authHeader || null;
    this.identifier = parsed.protocol + '//' + parsed.host + parsed.pathname;

    return {
      success: true,
      identifier: this.identifier,
      isLive: true,
      message: 'Successfully connected and verified live custom REST endpoint at ' + parsed.host + '.'
    };
  }

  public disconnect(): void {
    this.configured = false;
    this.liveApi = false;
    this.endpointUrl = null;
    this.authHeader = null;
    this.identifier = 'Unconfigured';
  }

  public async fetch(params: FetchParams): Promise<RawRecord[]> {
    const max = params.maxResults || 5;

    if (this.liveApi) {
      if (!this.endpointUrl) {
        const err: any = new Error('Live Custom REST connector has no endpoint URL configured.');
        err.statusCode = 503;
        throw err;
      }

      const headers: Record<string, string> = { Accept: 'application/json' };
      if (this.authHeader) {
        headers['Authorization'] = this.authHeader.startsWith('Bearer ')
          ? this.authHeader
          : `Bearer ${this.authHeader}`;
      }

      const start = performance.now();
      let res: Response;
      try {
        res = await fetch(this.endpointUrl, { headers });
      } catch (networkErr: any) {
        const err: any = new Error(`Live REST fetch failed: ${networkErr.message}`);
        err.statusCode = 502;
        throw err;
      }

      if (!res.ok) {
        const err: any = new Error(`Live REST endpoint returned HTTP ${res.status} ${res.statusText}`);
        err.statusCode = 502;
        throw err;
      }

      const latencyMs = Number((performance.now() - start).toFixed(2));
      const body: any = await res.json();
      const rows: any[] = Array.isArray(body) ? body : Array.isArray(body?.records) ? body.records : [body];

      return rows.slice(0, max).map((item) => ({
        endpoint: item.endpoint || new URL(this.endpointUrl!).pathname,
        status_code: item.status_code ?? res.status,
        timestamp: item.timestamp || new Date().toISOString(),
        response_time_ms: item.response_time_ms ?? latencyMs,
        service_name: item.service_name || new URL(this.endpointUrl!).host,
        declared_json_keys: item.declared_json_keys ?? item,
        authorization_header: item.authorization_header,
        session_jwt: item.session_jwt,
        internal_server_ip: item.internal_server_ip,
        unauthorized_payload_fields: item.unauthorized_payload_fields
      }));
    }

    // Explicit Sandbox Mode only
    const sampleRestPayloads: RawRecord[] = [
      {
        endpoint: '/v1/telemetry/health',
        status_code: 200,
        timestamp: '2026-08-30T07:15:00Z',
        response_time_ms: 18.4,
        service_name: 'payment-gateway-svc',
        declared_json_keys: { status: 'ok', nodes_active: 12, uptime_seconds: 884910 },
        authorization_header: 'Bearer SANDBOX_REDACTED_TOKEN_1',
        session_jwt: 'jwt_sandbox_9921827410298371',
        internal_server_ip: '10.240.12.88',
        unauthorized_payload_fields: { raw_vault_master_key: '0x9f8a2b3c4d5e6f7a' }
      },
      {
        endpoint: '/v1/orders/summary',
        status_code: 200,
        timestamp: '2026-08-30T06:45:00Z',
        response_time_ms: 24.1,
        service_name: 'order-processing-svc',
        declared_json_keys: { total_orders_today: 1420, currency: 'USD', success_rate: '99.8%' },
        authorization_header: 'Bearer SANDBOX_REDACTED_TOKEN_2',
        session_jwt: 'jwt_sandbox_8837192038102983',
        internal_server_ip: '10.240.14.19',
        unauthorized_payload_fields: { customer_billing_addresses: ['742 Evergreen Terrace, Springfield'] }
      },
      {
        endpoint: '/v1/inventory/status',
        status_code: 200,
        timestamp: '2026-08-30T05:30:00Z',
        response_time_ms: 12.8,
        service_name: 'warehouse-logistics-svc',
        declared_json_keys: { sku_count: 8420, low_stock_items: 3, warehouse_region: 'us-central' },
        authorization_header: 'Bearer SANDBOX_REDACTED_TOKEN_3',
        session_jwt: 'jwt_sandbox_7726190284719203',
        internal_server_ip: '10.240.18.52',
        unauthorized_payload_fields: { warehouse_security_gate_code: '98214' }
      }
    ];

    return sampleRestPayloads.slice(0, max);
  }
}
