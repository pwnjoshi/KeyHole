import crypto from 'node:crypto';
import { Response } from 'express';
import { supabase, isSupabaseConfigured } from './supabase.js';
import type { LocalSqliteBackend, ReconciliationStatus } from './backends/local-sqlite-backend.js';

export type AuditEventType = 'COMPLIANT' | 'BLOCKED';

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
  authorizeTxId?: string;
  auditTxId?: string;
  midnightTxId?: string;
  nullifier?: string;
  disclosureClaim?: string;
  redactedPayloadHash?: string;
  complianceTag?: string;
  reconciliationStatus?: ReconciliationStatus;
  clientIp?: string;
}

export class AuditLog {
  private events: AuditEvent[] = [];
  private sseClients: Set<Response> = new Set();
  private maxHistory = 500;
  private db?: LocalSqliteBackend;

  constructor(db?: LocalSqliteBackend) {
    this.db = db;
    if (this.db) {
      this.loadFromSqlite();
    } else {
      void this.syncFromSupabase();
    }
  }

  private loadFromSqlite(): void {
    if (!this.db) return;
    const rows = this.db.getAuditEvents(this.maxHistory);
    this.events = rows.map((r) => ({
      id: r.id,
      timestamp: r.timestamp,
      connectionId: r.connection_id,
      policyName: r.policy_name,
      connectorId: r.connector_id,
      type: r.type,
      reason: r.reason,
      requestedFields: JSON.parse(r.requested_fields_json || '[]'),
      allowedFields: JSON.parse(r.allowed_fields_json || '[]'),
      deliveredFieldCount: r.delivered_field_count,
      recordCount: r.record_count,
      proofId: r.proof_id || undefined,
      authorizeTxId: r.authorize_tx_id || undefined,
      auditTxId: r.audit_tx_id || undefined,
      midnightTxId: r.midnight_tx_id || undefined,
      nullifier: r.nullifier || undefined,
      disclosureClaim: r.disclosure_claim || undefined,
      redactedPayloadHash: r.redacted_payload_hash || undefined,
      complianceTag: r.compliance_tag || undefined,
      reconciliationStatus: r.reconciliation_status,
      clientIp: r.client_ip || undefined
    }));
  }

  private async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('audit_events')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(100);

      if (!error && data) {
        this.events = data.map((r) => ({
          id: r.id,
          timestamp: r.timestamp,
          connectionId: r.connection_id,
          policyName: r.policy_name,
          connectorId: r.connector_id,
          type: r.type as AuditEventType,
          reason: r.reason,
          requestedFields: Array.isArray(r.requested_fields)
            ? r.requested_fields
            : JSON.parse(r.requested_fields || '[]'),
          allowedFields: Array.isArray(r.allowed_fields)
            ? r.allowed_fields
            : JSON.parse(r.allowed_fields || '[]'),
          deliveredFieldCount: r.delivered_field_count,
          recordCount: r.record_count,
          proofId: r.proof_id,
          authorizeTxId: r.authorize_tx_id || undefined,
          auditTxId: r.audit_tx_id || undefined,
          midnightTxId: r.midnight_tx_id,
          nullifier: r.nullifier || undefined,
          disclosureClaim: r.disclosure_claim || undefined,
          redactedPayloadHash: r.redacted_payload_hash || undefined,
          complianceTag: r.compliance_tag || undefined,
          reconciliationStatus: (r.reconciliation_status as ReconciliationStatus) || 'SETTLED',
          clientIp: r.client_ip
        }));
      }
    } catch (e: any) {
      console.warn('[Supabase AuditLog] Optional sync warning:', e.message);
    }
  }

  public logEvent(event: Omit<AuditEvent, 'id' | 'timestamp'>): AuditEvent {
    const fullEvent: AuditEvent = {
      id: `evt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      timestamp: new Date().toISOString(),
      reconciliationStatus: event.reconciliationStatus || 'SETTLED',
      ...event
    };

    this.events.unshift(fullEvent);
    if (this.events.length > this.maxHistory) {
      this.events.pop();
    }

    if (this.db) {
      this.db.insertAuditEvent({
        id: fullEvent.id,
        timestamp: fullEvent.timestamp,
        connection_id: fullEvent.connectionId,
        policy_name: fullEvent.policyName,
        connector_id: fullEvent.connectorId,
        type: fullEvent.type,
        reason: fullEvent.reason,
        requested_fields_json: JSON.stringify(fullEvent.requestedFields || []),
        allowed_fields_json: JSON.stringify(fullEvent.allowedFields || []),
        delivered_field_count: fullEvent.deliveredFieldCount,
        record_count: fullEvent.recordCount,
        proof_id: fullEvent.proofId || null,
        authorize_tx_id: fullEvent.authorizeTxId || null,
        audit_tx_id: fullEvent.auditTxId || null,
        midnight_tx_id: fullEvent.midnightTxId || null,
        nullifier: fullEvent.nullifier || null,
        disclosure_claim: fullEvent.disclosureClaim || null,
        redacted_payload_hash: fullEvent.redactedPayloadHash || null,
        compliance_tag: fullEvent.complianceTag || null,
        reconciliation_status: fullEvent.reconciliationStatus || 'SETTLED',
        client_ip: fullEvent.clientIp || null
      });
    }

    if (isSupabaseConfigured() && supabase) {
      void Promise.resolve().then(async () => {
        try {
          await supabase!.from('audit_events').insert({
            id: fullEvent.id,
            timestamp: fullEvent.timestamp,
            connection_id: fullEvent.connectionId,
            policy_name: fullEvent.policyName,
            connector_id: fullEvent.connectorId,
            type: fullEvent.type,
            reason: fullEvent.reason,
            requested_fields: fullEvent.requestedFields,
            allowed_fields: fullEvent.allowedFields,
            delivered_field_count: fullEvent.deliveredFieldCount,
            record_count: fullEvent.recordCount,
            proof_id: fullEvent.proofId || null,
            midnight_tx_id: fullEvent.midnightTxId || null,
            client_ip: fullEvent.clientIp || null
          });
        } catch (err: any) {
          console.warn('[Supabase AuditLog] Optional insert warning:', err.message);
        }
      });
    }

    this.broadcast(fullEvent);
    return fullEvent;
  }

  public getEvents(limit = 100): AuditEvent[] {
    return this.events.slice(0, limit);
  }

  public getRecent(limit = 100): AuditEvent[] {
    return this.getEvents(limit);
  }

  public getByNullifier(nullifier: string): AuditEvent | undefined {
    const inMem = this.events.find((e) => e.nullifier === nullifier);
    if (inMem) return inMem;
    if (this.db) {
      const r = this.db.getAuditEventByNullifier(nullifier);
      if (r) {
        return {
          id: r.id,
          timestamp: r.timestamp,
          connectionId: r.connection_id,
          policyName: r.policy_name,
          connectorId: r.connector_id,
          type: r.type,
          reason: r.reason,
          requestedFields: JSON.parse(r.requested_fields_json || '[]'),
          allowedFields: JSON.parse(r.allowed_fields_json || '[]'),
          deliveredFieldCount: r.delivered_field_count,
          recordCount: r.record_count,
          proofId: r.proof_id || undefined,
          authorizeTxId: r.authorize_tx_id || undefined,
          auditTxId: r.audit_tx_id || undefined,
          midnightTxId: r.midnight_tx_id || undefined,
          nullifier: r.nullifier || undefined,
          disclosureClaim: r.disclosure_claim || undefined,
          redactedPayloadHash: r.redacted_payload_hash || undefined,
          complianceTag: r.compliance_tag || undefined,
          reconciliationStatus: r.reconciliation_status,
          clientIp: r.client_ip || undefined
        };
      }
    }
    return undefined;
  }

  public addSseClient(res: Response): void {
    this.sseClients.add(res);
    res.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  public addClient(res: Response): void {
    this.addSseClient(res);
  }

  public broadcast(event: AuditEvent): void {
    const data = JSON.stringify(event);
    for (const client of this.sseClients) {
      try {
        client.write(`data: ${data}\n\n`);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }

  public clearEvents(): void {
    this.events = [];
    if (this.db) {
      this.db.clearAuditEvents();
    }
    if (isSupabaseConfigured() && supabase) {
      void Promise.resolve().then(async () => {
        try {
          await supabase!.from('audit_events').delete().neq('id', '');
        } catch (err: any) {
          console.warn('[Supabase AuditLog] Optional clear warning:', err.message);
        }
      });
    }
  }

  public clear(): void {
    this.clearEvents();
  }
}
