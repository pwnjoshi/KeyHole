import { supabase, isSupabaseConfigured, INITIAL_DEFAULT_POLICIES } from './supabase.js';
import type { LocalSqliteBackend } from './backends/local-sqlite-backend.js';
import {
  MidnightProofClient,
  PolicyLeafData,
  MerklePathData,
  PolicyMerkleTree,
  computePolicyLeafHash,
  fieldsToMaskVector,
  stringToBytes32Hex
} from './proof-client.js';

export interface ScopePolicy {
  id: string;
  name: string;
  connectorId: string;
  description: string;
  allowedFields: string[];
  allowedLabels?: string[];
  maxMessageCount?: number;
  minAllowedTimestamp?: number;
  budgetCap?: number;
  allowMutation?: boolean;
  createdAt?: string;
  expiresAt?: string | null;
  canaryEnabled?: boolean;
  status: 'active' | 'paused' | 'revoked';
}

export interface PolicyMerkleBundle {
  leaf: PolicyLeafData;
  merklePath: MerklePathData;
  leafIndex: number;
  leafHash: string;
  registerTxId: string;
}

export class PolicyStore {
  private cache: Map<string, ScopePolicy> = new Map();
  private merkleTree: PolicyMerkleTree = new PolicyMerkleTree();
  private leafBundles: Map<string, { leafIndex: number; leafHash: string; leaf: PolicyLeafData; registerTxId: string }> =
    new Map();
  private db?: LocalSqliteBackend;

  constructor(db?: LocalSqliteBackend) {
    this.db = db;

    if (this.db) {
      this.loadFromSqlite();
    }

    if (this.cache.size === 0) {
      for (const p of INITIAL_DEFAULT_POLICIES) {
        const policy: ScopePolicy = {
          id: p.id,
          name: p.name,
          connectorId: p.connector_id,
          description: p.description,
          allowedFields: p.allowed_fields,
          allowedLabels: p.allowed_labels,
          maxMessageCount: p.max_records,
          minAllowedTimestamp: p.min_allowed_timestamp ?? 0,
          budgetCap: p.budget_cap ?? 500,
          allowMutation: Boolean(p.allow_mutation),
          status: p.status,
          expiresAt: p.expires_at,
          canaryEnabled: p.canary_enabled,
          createdAt: new Date().toISOString()
        };
        this.cache.set(policy.id, policy);
        if (this.db) {
          this.db.upsertPolicy(policy);
        }
      }
    }

    this.reconstructMerkleTree();
    void this.syncFromSupabase();
  }

  private loadFromSqlite(): void {
    if (!this.db) return;
    const rows = this.db.getAllPolicies();
    for (const r of rows) {
      const policy: ScopePolicy = {
        id: r.id,
        name: r.name,
        connectorId: r.connector_id,
        description: r.description || '',
        allowedFields: JSON.parse(r.allowed_fields_json || '[]'),
        allowedLabels: JSON.parse(r.allowed_labels_json || '[]'),
        maxMessageCount: Number(r.max_records) || 20,
        minAllowedTimestamp: Number(r.min_allowed_timestamp) || 0,
        budgetCap: Number(r.budget_cap) || 500,
        allowMutation: Boolean(r.allow_mutation),
        status: (r.status || 'active') as 'active' | 'paused' | 'revoked',
        expiresAt: r.expires_at || null,
        canaryEnabled: Boolean(r.canary_enabled),
        createdAt: r.created_at
      };
      this.cache.set(policy.id, policy);
    }
  }

  public toPolicyLeaf(policy: ScopePolicy): PolicyLeafData {
    const allowedMask = fieldsToMaskVector(policy.connectorId, policy.allowedFields);
    return {
      policyId: stringToBytes32Hex(policy.id),
      rawPolicyId: policy.id,
      connectorId: policy.connectorId,
      connectorIdHash: stringToBytes32Hex(policy.connectorId),
      allowedMask,
      maxRecords: policy.maxMessageCount ?? 20,
      minAllowedTimestamp: BigInt(policy.minAllowedTimestamp ?? 0),
      budgetCap: BigInt(policy.budgetCap ?? 500),
      allowMutation: Boolean(policy.allowMutation)
    };
  }

  public reconstructMerkleTree(): { root: string; leafCount: number } {
    this.merkleTree = new PolicyMerkleTree();
    this.leafBundles.clear();

    if (this.db) {
      const rows = this.db.getAllPolicyMerkleLeaves();
      for (const row of rows) {
        const parsed = JSON.parse(row.policy_leaf_json);
        const leaf: PolicyLeafData = {
          ...parsed,
          minAllowedTimestamp: BigInt(parsed.minAllowedTimestamp ?? '0'),
          budgetCap: BigInt(parsed.budgetCap ?? '500')
        };
        this.merkleTree.setLeaf(row.leaf_index, row.leaf_hash);
        this.leafBundles.set(row.policy_id, {
          leafIndex: row.leaf_index,
          leafHash: row.leaf_hash,
          leaf,
          registerTxId: row.register_tx_id
        });
      }
      return { root: this.merkleTree.getRoot(), leafCount: rows.length };
    }

    return { root: this.merkleTree.getRoot(), leafCount: 0 };
  }

  public getMerkleRoot(): string {
    return this.merkleTree.getRoot();
  }

  public getLeafCount(): number {
    return this.leafBundles.size;
  }

  public verifyAgainstOnChainRoot(onChainRoot: string): {
    matched: boolean;
    localRoot: string;
    onChainRoot: string;
    leafCount: number;
  } {
    const localRoot = this.merkleTree.getRoot();
    return {
      matched: localRoot.toLowerCase() === onChainRoot.toLowerCase(),
      localRoot,
      onChainRoot,
      leafCount: this.leafBundles.size
    };
  }

  public getPolicyMerkleBundle(policyId: string): PolicyMerkleBundle | undefined {
    const entry = this.leafBundles.get(policyId);
    if (!entry) return undefined;
    const merklePath = this.merkleTree.getPath(entry.leafIndex);
    return {
      leaf: entry.leaf,
      merklePath,
      leafIndex: entry.leafIndex,
      leafHash: entry.leafHash,
      registerTxId: entry.registerTxId
    };
  }

  public recordRegisteredLeaf(params: {
    policy: ScopePolicy;
    leaf: PolicyLeafData;
    leafIndex: number;
    leafHash: string;
    registerTxId: string;
  }): void {
    const serializedLeaf = JSON.stringify({
      ...params.leaf,
      minAllowedTimestamp: params.leaf.minAllowedTimestamp.toString(),
      budgetCap: params.leaf.budgetCap.toString()
    });

    this.merkleTree.setLeaf(params.leafIndex, params.leafHash);
    this.leafBundles.set(params.policy.id, {
      leafIndex: params.leafIndex,
      leafHash: params.leafHash,
      leaf: params.leaf,
      registerTxId: params.registerTxId
    });

    if (this.db) {
      this.db.upsertPolicy(params.policy);
      this.db.upsertPolicyMerkleLeaf({
        policyId: params.policy.id,
        leafIndex: params.leafIndex,
        leafHash: params.leafHash,
        policyLeafJson: serializedLeaf,
        registerTxId: params.registerTxId,
        status: params.policy.status
      });
    }
    this.cache.set(params.policy.id, params.policy);
  }

  public async registerPolicyOnChainAndPersist(
    policy: ScopePolicy,
    proofClient: MidnightProofClient,
    adminSecret: string
  ): Promise<{
    policy: ScopePolicy;
    leafIndex: number;
    leafHash: string;
    registerTxId: string;
    policyRoot: string;
  }> {
    const leaf = this.toPolicyLeaf(policy);
    const onChainRes = await proofClient.registerPolicyOnChain(leaf, adminSecret);

    this.recordRegisteredLeaf({
      policy,
      leaf,
      leafIndex: onChainRes.leafIndex,
      leafHash: onChainRes.leafHash || computePolicyLeafHash(leaf),
      registerTxId: onChainRes.txId
    });

    this.syncPolicyToSupabase(policy);

    return {
      policy,
      leafIndex: onChainRes.leafIndex,
      leafHash: onChainRes.leafHash,
      registerTxId: onChainRes.txId,
      policyRoot: this.merkleTree.getRoot()
    };
  }

  public async revokePolicyOnChainAndPersist(
    policyId: string,
    proofClient: MidnightProofClient,
    adminSecret: string
  ): Promise<{ revoked: boolean; txId: string; blockHeight: number }> {
    const existing = this.cache.get(policyId);
    if (!existing) {
      return { revoked: false, txId: '', blockHeight: 0 };
    }

    const res = await proofClient.revokePolicy(policyId, adminSecret);
    existing.status = 'revoked';
    this.cache.set(policyId, existing);

    if (this.db) {
      this.db.updatePolicyStatus(policyId, 'revoked');
      this.db.updatePolicyMerkleLeafStatus(policyId, 'revoked');
    }

    if (isSupabaseConfigured() && supabase) {
      void supabase.from('policies').update({ status: 'revoked' }).eq('id', policyId);
    }

    return { revoked: true, txId: res.txId, blockHeight: res.blockHeight };
  }

  public async ensureAllPoliciesRegisteredOnChain(
    proofClient: MidnightProofClient,
    adminSecret: string,
    policyIds?: string[]
  ): Promise<{ syncedCount: number; policyRoot: string }> {
    const filterSet =
      policyIds && policyIds.length > 0
        ? new Set(policyIds.map((id) => id.trim()).filter(Boolean))
        : null;
    let syncedCount = 0;
    for (const policy of this.cache.values()) {
      if (filterSet && !filterSet.has(policy.id)) {
        continue;
      }
      if (!this.leafBundles.has(policy.id)) {
        await this.registerPolicyOnChainAndPersist(policy, proofClient, adminSecret);
        syncedCount++;
      }
    }
    return { syncedCount, policyRoot: this.merkleTree.getRoot() };
  }

  private async syncFromSupabase(): Promise<void> {
    if (!isSupabaseConfigured() || !supabase) return;
    try {
      const { data, error } = await supabase
        .from('policies')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        for (const r of data) {
          const policy = this.mapRowToPolicy(r);
          if (!this.cache.has(policy.id)) {
            this.cache.set(policy.id, policy);
            if (this.db) this.db.upsertPolicy(policy);
          }
        }
      }
    } catch (e: any) {
      console.warn('[Supabase PolicyStore] Optional sync warning:', e.message);
    }
  }

  private syncPolicyToSupabase(policy: ScopePolicy): void {
    if (!isSupabaseConfigured() || !supabase) return;
    void Promise.resolve().then(async () => {
      try {
        await supabase!.from('policies').upsert({
          id: policy.id,
          name: policy.name,
          connector_id: policy.connectorId,
          description: policy.description || '',
          allowed_fields: policy.allowedFields || [],
          allowed_labels: policy.allowedLabels || [],
          max_records: policy.maxMessageCount || 10,
          status: policy.status || 'active',
          expires_at: policy.expiresAt || null,
          canary_enabled: policy.canaryEnabled !== false
        });
      } catch (err: any) {
        console.warn('[Supabase PolicyStore] Optional upsert warning:', err.message);
      }
    });
  }

  public get(id: string): ScopePolicy | undefined {
    return this.cache.get(id);
  }

  public getPolicy(id: string): ScopePolicy | undefined {
    return this.get(id);
  }

  public getAll(): ScopePolicy[] {
    return Array.from(this.cache.values());
  }

  public getAllPolicies(): ScopePolicy[] {
    return this.getAll();
  }

  public set(policy: ScopePolicy): ScopePolicy {
    const normalized: ScopePolicy = {
      ...policy,
      maxMessageCount: policy.maxMessageCount ?? 20,
      minAllowedTimestamp: policy.minAllowedTimestamp ?? 0,
      budgetCap: policy.budgetCap ?? 500,
      allowMutation: Boolean(policy.allowMutation),
      status: policy.status || 'active',
      createdAt: policy.createdAt || new Date().toISOString()
    };
    this.cache.set(normalized.id, normalized);
    if (this.db) {
      this.db.upsertPolicy(normalized);
    }
    this.syncPolicyToSupabase(normalized);
    return normalized;
  }

  public setPolicy(policy: ScopePolicy): void {
    this.set(policy);
  }

  public delete(id: string): boolean {
    const existed = this.cache.delete(id);
    this.leafBundles.delete(id);
    if (this.db) {
      this.db.deletePolicy(id);
    }
    if (isSupabaseConfigured() && supabase) {
      void Promise.resolve().then(async () => {
        try {
          await supabase!.from('policies').delete().eq('id', id);
        } catch (err: any) {
          console.warn('[Supabase PolicyStore] Optional delete warning:', err.message);
        }
      });
    }
    return existed;
  }

  public deletePolicy(id: string): boolean {
    return this.delete(id);
  }

  private mapRowToPolicy(row: any): ScopePolicy {
    return {
      id: row.id,
      name: row.name,
      connectorId: row.connector_id,
      description: row.description || '',
      allowedFields: Array.isArray(row.allowed_fields)
        ? row.allowed_fields
        : JSON.parse(row.allowed_fields || '[]'),
      allowedLabels: Array.isArray(row.allowed_labels)
        ? row.allowed_labels
        : JSON.parse(row.allowed_labels || '[]'),
      maxMessageCount: row.max_records,
      status: row.status as 'active' | 'paused' | 'revoked',
      expiresAt: row.expires_at || null,
      canaryEnabled: row.canary_enabled !== false && row.canary_enabled !== 0,
      createdAt: row.created_at
    };
  }
}
