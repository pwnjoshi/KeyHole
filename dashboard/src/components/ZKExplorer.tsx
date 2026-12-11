import React, { useState, useEffect, useCallback } from 'react';
import { HugeCpuIcon, HugeShieldCheckIcon } from './HugeIcons.tsx';
import {
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Binary,
  Play,
  RefreshCw,
  Layers,
  CheckCircle2,
  ShieldAlert,
  AlertCircle,
  Power,
  FastForward
} from 'lucide-react';
import { BlockExplorerModal } from './BlockExplorerModal.tsx';
import { AuthUser } from '../types.ts';
import { buildAuthHeaders } from './authSession.ts';

interface ZKExplorerProps {
  currentUser?: AuthUser | null;
}

export const ZKExplorer: React.FC<ZKExplorerProps> = ({ currentUser }) => {
  const [copied, setCopied] = useState(false);
  const [selectedService, setSelectedService] = useState<'gmail' | 'm365' | 'slack' | 'github' | 'postgres'>('gmail');
  const [codeTab, setCodeTab] = useState<'compact' | 'pipeline' | 'ledger'>('compact');
  const [ledgerData, setLedgerData] = useState<any>(null);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [selectedTxForExplorer, setSelectedTxForExplorer] = useState<string | null>(null);

  // Interactive Live Prover Playground states
  const [proverAllowed, setProverAllowed] = useState<string[]>(['sender', 'subject', 'date']);
  const [proverResponse, setProverResponse] = useState<string[]>(['sender', 'subject', 'date']);
  const [isProving, setIsProving] = useState(false);
  const [proofOutput, setProofOutput] = useState<any>(null);
  const [proverError, setProverError] = useState<string | null>(null);

  // Selective-disclosure verification form
  const [sdNullifier, setSdNullifier] = useState('');
  const [sdComplianceTag, setSdComplianceTag] = useState('');
  const [sdRedactedHash, setSdRedactedHash] = useState('');
  const [sdLoading, setSdLoading] = useState(false);
  const [sdResult, setSdResult] = useState<any>(null);
  const [sdError, setSdError] = useState<string | null>(null);

  // Admin controls
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  const fetchContractState = useCallback(() => {
    fetch('/api/midnight/contract-state')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) {
          setLedgerData(data);
          setLedgerError(null);
        } else {
          setLedgerError(data?.error || 'Failed to query live Midnight contract state');
        }
      })
      .catch((err) => {
        setLedgerError(err?.message || 'Unable to reach Gateway /api/midnight/contract-state');
      });
  }, []);

  useEffect(() => {
    fetchContractState();
  }, [fetchContractState]);

  const keyholeEnforcerCompact = `// contracts/keyhole-enforcer.compact
// Causal Multi-Circuit Zero-Knowledge Policy Enforcer on Midnight (Ledger 9)

pragma language_version >= 0.28.0;
import CompactStandardLibrary;

export struct PolicyLeaf {
  policy_id: Bytes<32>,
  connector_id_hash: Bytes<32>,
  allowed_mask: Vector<32, Boolean>,
  max_records: Uint<32>,
  min_allowed_timestamp: Uint<64>,
  budget_cap: Uint<64>,
  allow_mutation: Boolean
}

export ledger admin_commitment: Bytes<32>;
export ledger global_kill_switch: Boolean;
export ledger current_epoch: Uint<64>;
export ledger policy_tree: HistoricMerkleTree<16, Bytes<32>>;
export ledger revoked_policies: Set<Bytes<32>>;
export ledger revoked_agents: Set<Bytes<32>>;
export ledger used_nullifiers: Set<Bytes<32>>;
export ledger agent_epoch_spend: Map<Bytes<32>, Uint<64>>;
export ledger pending_actions: Map<Bytes<32>, Bytes<32>>;
export ledger audit_commitments: Map<Bytes<32>, Bytes<32>>;
export ledger disclosure_claims: Map<Bytes<32>, Bytes<32>>;
export ledger verification_counter: Counter;
export ledger blocked_or_revoked_counter: Counter;

export circuit authorize_and_consume_action(
  public_policy_id: Bytes<32>,
  public_agent_id: Bytes<32>,
  public_nullifier: Bytes<32>,
  public_action_cost: Uint<64>,
  public_epoch: Uint<64>,
  public_connector_id_hash: Bytes<32>
): Bytes<32> {
  assert(!global_kill_switch, "Emergency kill switch active");
  assert(!revoked_policies.member(disclose(public_policy_id)), "Policy revoked");
  assert(!revoked_agents.member(disclose(public_agent_id)), "Agent revoked");
  assert(disclose(public_epoch) == current_epoch, "Stale epoch");

  const leaf = get_policy_leaf();
  const path = get_policy_merkle_path();
  const leaf_hash = persistentHash<PolicyLeaf>(leaf);
  assert(path.leaf == leaf_hash, "Merkle leaf mismatch");
  assert(policy_tree.checkRoot(disclose(merkleTreePathRoot<16, Bytes<32>>(path))), "Invalid Merkle proof");

  const req = get_action_witness();
  assert(persistentHash<Bytes<32>>(req.agent_secret) == public_agent_id, "Agent identity mismatch");

  // Exact per-bit Boolean subset check (no integer <= bypass)
  for (const i of 0..32) {
    assert(!(req.requested_mask[i] && !leaf.allowed_mask[i]), "Scope violation");
  }

  assert(req.requested_records <= leaf.max_records, "Record limit exceeded");
  assert(req.oldest_record_timestamp >= leaf.min_allowed_timestamp, "Recency bound violated");
  assert(!(req.is_mutation && !leaf.allow_mutation), "Mutation not permitted");

  // Replay-prevention nullifier & epoch-scoped budget tracking
  const derived_nullifier = persistentHash<Vector<3, Bytes<32>>>([req.agent_secret, public_policy_id, req.nonce]);
  assert(derived_nullifier == public_nullifier, "Nullifier mismatch");
  assert(!used_nullifiers.member(disclose(public_nullifier)), "Replay detected");
  used_nullifiers.insert(disclose(public_nullifier));
  // ... cumulative agent_epoch_spend check + pending_actions commit ...
  verification_counter.increment(1);
  return disclose(action_commit);
}`;

  const causalPipelineText = `Phase 1 — Gateway Auth & Pre-Circuit Validation (Fail-Closed)
  • Verify JWT / API key and map connector-scoped fields to Vector<32, Boolean>
  • Compute action_params_hash = sha256(canonical(operation, paramsOrPayload))
  • Acquire MidnightTxQueue single-writer lock

Phase 2 — Pre-Execution Midnight ZK Proof + On-Chain Settlement (GATE)
  • Submit authorize_and_consume_action to Midnight Proof Server (:6300)
  • Settle balanced tx on Midnight Node (:9944) and confirm via Indexer (:8088)
  • Enforces: kill switch, revocations, epoch, Merkle policy_tree, Vector<32, Boolean> subset,
    max_records, recency, allow_mutation, used_nullifiers, and agent_epoch_spend
  • If Phase 2 fails: abort immediately — upstream connector.fetch()/mutate() is NEVER called

Phase 3 — Guarded Upstream Execution & Transactional Isolation
  • Execute SQLite SELECT / BEGIN IMMEDIATE mutation or authenticated SaaS call
  • Compute rawUpstreamHash, redactedPayloadHash, actualOldestRecordTimestamp

Phase 4 — Response Integrity & Selective-Disclosure Audit Settlement
  • Submit record_selective_disclosure_audit linking pending_actions[nullifier]
  • Stores audit_commitments[nullifier] + disclosure_claims[nullifier] on-chain
  • COMMIT SQLite tx on success; ROLLBACK and withhold HTTP payload on failure`;

  const serviceRegisters: Record<string, { name: string; mapping: Array<{ field: string; bit: number; hex: string; sensitive?: boolean }> }> = {
    gmail: {
      name: 'Google Gmail Register',
      mapping: [
        { field: 'id', bit: 0, hex: '0x0001' },
        { field: 'thread_id', bit: 1, hex: '0x0002' },
        { field: 'sender', bit: 2, hex: '0x0004' },
        { field: 'recipient', bit: 3, hex: '0x0008' },
        { field: 'subject', bit: 4, hex: '0x0010' },
        { field: 'date', bit: 5, hex: '0x0020' },
        { field: 'snippet', bit: 6, hex: '0x0040' },
        { field: 'labels', bit: 7, hex: '0x0080' },
        { field: 'body', bit: 8, hex: '0x0100', sensitive: true },
        { field: 'attachments', bit: 9, hex: '0x0200', sensitive: true },
        { field: 'raw_payload', bit: 10, hex: '0x0400', sensitive: true }
      ]
    },
    m365: {
      name: 'Microsoft 365 Outlook Register',
      mapping: [
        { field: 'id', bit: 0, hex: '0x0001' },
        { field: 'from', bit: 1, hex: '0x0002' },
        { field: 'to_recipients', bit: 2, hex: '0x0004' },
        { field: 'subject', bit: 3, hex: '0x0008' },
        { field: 'received_time', bit: 4, hex: '0x0010' },
        { field: 'has_attachments', bit: 5, hex: '0x0020' },
        { field: 'importance', bit: 6, hex: '0x0040' },
        { field: 'body_preview', bit: 7, hex: '0x0080' },
        { field: 'body_content', bit: 8, hex: '0x0100', sensitive: true },
        { field: 'attachments', bit: 9, hex: '0x0200', sensitive: true },
        { field: 'm365_tokens', bit: 10, hex: '0x0400', sensitive: true }
      ]
    },
    slack: {
      name: 'Slack Enterprise Register',
      mapping: [
        { field: 'id', bit: 0, hex: '0x0001' },
        { field: 'channel_name', bit: 1, hex: '0x0002' },
        { field: 'channel_type', bit: 2, hex: '0x0004' },
        { field: 'sender_name', bit: 3, hex: '0x0008' },
        { field: 'timestamp', bit: 4, hex: '0x0010' },
        { field: 'reaction_count', bit: 5, hex: '0x0020' },
        { field: 'message_text', bit: 6, hex: '0x0040', sensitive: true },
        { field: 'threads', bit: 7, hex: '0x0080', sensitive: true },
        { field: 'files', bit: 8, hex: '0x0100', sensitive: true },
        { field: 'dm_history', bit: 9, hex: '0x0200', sensitive: true }
      ]
    },
    github: {
      name: 'GitHub Enterprise Register',
      mapping: [
        { field: 'id', bit: 0, hex: '0x0001' },
        { field: 'repo_name', bit: 1, hex: '0x0002' },
        { field: 'issue_number', bit: 2, hex: '0x0004' },
        { field: 'issue_title', bit: 3, hex: '0x0008' },
        { field: 'author', bit: 4, hex: '0x0010' },
        { field: 'state', bit: 5, hex: '0x0020' },
        { field: 'labels', bit: 6, hex: '0x0040' },
        { field: 'source_code', bit: 7, hex: '0x0080', sensitive: true },
        { field: 'env_secrets', bit: 8, hex: '0x0100', sensitive: true },
        { field: 'private_keys', bit: 9, hex: '0x0200', sensitive: true }
      ]
    },
    postgres: {
      name: 'SQLite / PostgreSQL Enterprise Register',
      mapping: [
        { field: 'id', bit: 0, hex: '0x0001' },
        { field: 'row_id', bit: 1, hex: '0x0002' },
        { field: 'customer_tier', bit: 2, hex: '0x0004' },
        { field: 'subscription_status', bit: 3, hex: '0x0008' },
        { field: 'region', bit: 4, hex: '0x0010' },
        { field: 'last_active_date', bit: 5, hex: '0x0020' },
        { field: 'credit_card_hash', bit: 6, hex: '0x0040', sensitive: true },
        { field: 'pii_address', bit: 7, hex: '0x0080', sensitive: true },
        { field: 'salary', bit: 8, hex: '0x0100', sensitive: true },
        { field: 'passwords', bit: 9, hex: '0x0200', sensitive: true },
        { field: 'vendor', bit: 10, hex: '0x0400' },
        { field: 'amount_cents', bit: 12, hex: '0x1000' }
      ]
    }
  };

  const defaultFieldsByService: Record<string, { allowed: string[]; response: string[] }> = {
    gmail: { allowed: ['sender', 'subject', 'date'], response: ['sender', 'date'] },
    m365: { allowed: ['from', 'subject', 'received_time'], response: ['from', 'received_time'] },
    slack: { allowed: ['channel_name', 'sender_name', 'timestamp'], response: ['channel_name', 'timestamp'] },
    github: { allowed: ['repo_name', 'issue_title', 'author', 'state'], response: ['repo_name', 'issue_title'] },
    postgres: { allowed: ['row_id', 'customer_tier', 'subscription_status', 'region'], response: ['row_id', 'customer_tier'] }
  };

  const currentMapping = serviceRegisters[selectedService].mapping;

  const handleCopy = () => {
    navigator.clipboard.writeText(codeTab === 'compact' ? keyholeEnforcerCompact : causalPipelineText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRunProver = async () => {
    setIsProving(true);
    setProofOutput(null);
    setProverError(null);

    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/circuit/simulate-proof', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          allowedFields: proverAllowed,
          responseFields: proverResponse,
          connectorType: selectedService
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setProverError(data?.error || `Gateway circuit endpoint returned HTTP ${res.status}`);
        return;
      }

      setProofOutput({
        isCompliant: Boolean(data.isCompliant),
        allowedMaskHex: data.allowedMaskHex,
        responseMaskHex: data.responseMaskHex,
        violationHex: data.violationHex,
        unauthorizedFields: data.unauthorizedFields || [],
        midnightTxId: data.midnightTxId || data.proof?.midnightTxId || null,
        authorizeTxId: data.proof?.authorizeTxId || null,
        auditTxId: data.proof?.auditTxId || null,
        contractAddress: data.contractAddress ?? data.proof?.contractAddress ?? ledgerData?.contractAddress ?? null,
        policyCommitment: data.policyCommitment || data.proof?.policyCommitment || null,
        proverEngine: data.proof?.proverEngine || (data.mode === 'mask-preview' ? 'local-mask-preview' : 'local-mask-preview'),
        notice:
          data.notice ||
          'Local Mask Preview (Pre-Flight Diagnostic). Live ZK proofs are generated by midnight-proof-server during actual /api/query and /api/mutate execution.',
        zkLatencyMs: data.zkLatencyMs ?? data.proof?.proverLatencyMs ?? null
      });
      fetchContractState();
    } catch (e: any) {
      setProverError(e?.message || 'Unable to reach Gateway circuit prover endpoint (fail-closed).');
    } finally {
      setIsProving(false);
    }
  };

  const handleVerifyDisclosure = async (e: React.FormEvent) => {
    e.preventDefault();
    setSdLoading(true);
    setSdResult(null);
    setSdError(null);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/audit/verify-disclosure', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          nullifier: sdNullifier.trim(),
          complianceTag: sdComplianceTag.trim(),
          redactedPayloadHash: sdRedactedHash.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSdError(data?.error || `Verification returned HTTP ${res.status}`);
      } else {
        setSdResult(data);
      }
    } catch (err: any) {
      setSdError(err?.message || 'Network error calling /api/audit/verify-disclosure');
    } finally {
      setSdLoading(false);
    }
  };

  const handleToggleKillSwitch = async (enabled: boolean) => {
    setAdminBusy(true);
    setAdminMsg(null);
    try {
      const headers = await buildAuthHeaders(false);
      const endpoint = enabled ? '/api/midnight/admin/kill-switch' : '/api/midnight/admin/restore-kill-switch';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg(`Kill switch error (${res.status}): ${data?.error || 'Rejected'}`);
      } else {
        setAdminMsg(`On-chain global_kill_switch=${String(enabled)} settled (tx: ${data.txId || data.midnightTxId || 'confirmed'})`);
        fetchContractState();
      }
    } catch (err: any) {
      setAdminMsg(`Network error: ${err.message}`);
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdvanceEpoch = async () => {
    setAdminBusy(true);
    setAdminMsg(null);
    try {
      const headers = await buildAuthHeaders(false);
      const res = await fetch('/api/midnight/admin/advance-epoch', {
        method: 'POST',
        headers
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminMsg(`Epoch advance error (${res.status}): ${data?.error || 'Rejected'}`);
      } else {
        setAdminMsg(`On-chain epoch advanced (tx: ${data.txId || data.midnightTxId || 'confirmed'})`);
        fetchContractState();
      }
    } catch (err: any) {
      setAdminMsg(`Network error: ${err.message}`);
    } finally {
      setAdminBusy(false);
    }
  };

  const handlePresetCompliant = () => {
    const defaults = defaultFieldsByService[selectedService] || { allowed: ['sender', 'subject', 'date'], response: ['sender', 'date'] };
    setProverAllowed(defaults.allowed);
    setProverResponse(defaults.response);
    setProofOutput(null);
    setProverError(null);
  };

  const handlePresetViolation = () => {
    const defaults = defaultFieldsByService[selectedService] || { allowed: ['sender', 'subject', 'date'], response: ['sender', 'date'] };
    const sensitiveField = currentMapping.find((m) => m.sensitive)?.field || 'body';
    setProverAllowed(defaults.allowed);
    setProverResponse([...defaults.response, sensitiveField]);
    setProofOutput(null);
    setProverError(null);
  };

  const handleSelectAllAllowed = () => {
    setProverAllowed(currentMapping.map((m) => m.field));
    setProofOutput(null);
    setProverError(null);
  };

  const handleClearAll = () => {
    setProverAllowed([]);
    setProverResponse([]);
    setProofOutput(null);
    setProverError(null);
  };

  return (
    <div className="space-y-8 py-2">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-entrance">
        <div>
          <div className="flex items-center space-x-2">
            <HugeCpuIcon size={22} className="text-indigo-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Midnight Compact Smart Contract &amp; Ledger Explorer
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Live telemetry from <code className="font-mono text-indigo-700">contracts/keyhole-enforcer.compact</code> via Midnight Node, Indexer, and Proof Server.
          </p>
        </div>

        <button
          onClick={fetchContractState}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Live Ledger State</span>
        </button>
      </div>

      {/* 3 Core Architecture Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-entrance animate-delay-1">
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
          <div className="flex items-center space-x-2 text-indigo-600 font-bold text-xs">
            <Binary className="w-4 h-4" />
            <span>Vector&lt;32, Boolean&gt; Subset Check</span>
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Per-Bit Boolean Soundness</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Checks every index <code className="font-mono text-indigo-700 font-bold">0..32</code> with{' '}
            <code className="font-mono text-indigo-700 font-bold">!(requested_mask[i] &amp;&amp; !allowed_mask[i])</code>, eliminating integer comparison bypasses.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
          <div className="flex items-center space-x-2 text-purple-600 font-bold text-xs">
            <ShieldCheck className="w-4 h-4" />
            <span>Merkle Policies, Nullifiers &amp; Budgets</span>
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Stateful On-Chain Gates</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Enforces <code className="font-mono">HistoricMerkleTree&lt;16&gt;</code> policy membership, replay prevention via <code className="font-mono">used_nullifiers</code>, epoch spend caps, and emergency kill switch.
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-card space-y-2">
          <div className="flex items-center space-x-2 text-emerald-600 font-bold text-xs">
            <HugeShieldCheckIcon size={18} className="text-emerald-600" />
            <span>Selective-Disclosure Audits</span>
          </div>
          <h3 className="font-bold text-slate-900 text-sm">Two-Phase Causal Settlement</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Phase 2 settles <code className="font-mono">pending_actions</code> before backend execution; Phase 4 commits verifiable <code className="font-mono">disclosure_claims</code> on-chain.
          </p>
        </div>
      </div>

      {/* Main Code Viewer & Per-Connector Bit Register */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-entrance animate-delay-2">
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl shadow-card overflow-hidden flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800 text-xs font-mono gap-2">
            <div className="flex items-center space-x-1.5 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[11px]">
              <button
                onClick={() => setCodeTab('compact')}
                className={`px-2.5 py-1 rounded transition ${
                  codeTab === 'compact' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                keyhole-enforcer.compact
              </button>
              <button
                onClick={() => setCodeTab('pipeline')}
                className={`px-2.5 py-1 rounded transition ${
                  codeTab === 'pipeline' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Causal Pipeline
              </button>
              <button
                onClick={() => setCodeTab('ledger')}
                className={`px-2.5 py-1 rounded transition ${
                  codeTab === 'ledger' ? 'bg-indigo-600 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Live Midnight State
              </button>
            </div>

            <button
              onClick={handleCopy}
              className="flex items-center space-x-1 hover:text-white transition px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {codeTab === 'compact' && (
            <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed max-h-[460px]">
              <code>{keyholeEnforcerCompact}</code>
            </pre>
          )}

          {codeTab === 'pipeline' && (
            <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed max-h-[460px] bg-slate-950/60">
              <code>{causalPipelineText}</code>
            </pre>
          )}

          {codeTab === 'ledger' && (
            <div className="p-5 text-xs font-mono text-slate-200 space-y-4 max-h-[460px] overflow-y-auto">
              {ledgerError && (
                <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700 text-rose-200 text-xs">
                  {ledgerError}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <span className="text-indigo-400 text-[11px] font-bold block uppercase tracking-wider">
                  Live Deployed Contract Address (Indexer Query)
                </span>
                <p className="text-slate-200 break-all select-all font-bold">
                  {ledgerData?.contractAddress || 'Not deployed / Unavailable'}
                </p>
                <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 pt-1">
                  <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                    Network: {ledgerData?.network || ledgerData?.networkId || 'Unavailable'}
                  </span>
                  <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                    Block Height: {ledgerData?.blockHeight ?? 'Unavailable'}
                  </span>
                  <span className="bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                    Status: {ledgerData?.circuitStatus || 'Unknown'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">On-Chain Verifications</span>
                  <span className="text-emerald-400 font-bold text-sm">
                    {ledgerData?.ledgerState?.verification_counter ?? '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Blocked / Revoked Counter</span>
                  <span className="text-rose-400 font-bold text-sm">
                    {ledgerData?.ledgerState?.blocked_or_revoked_counter ?? '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Global Kill Switch</span>
                  <span className={`font-bold text-sm ${ledgerData?.ledgerState?.global_kill_switch ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {ledgerData?.ledgerState?.global_kill_switch != null
                      ? ledgerData.ledgerState.global_kill_switch
                        ? 'TRIPPED (BLOCKING ALL)'
                        : 'INACTIVE (NOMINAL)'
                      : '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Current Epoch</span>
                  <span className="text-indigo-300 font-bold text-sm">
                    {ledgerData?.ledgerState?.current_epoch ?? '—'}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5 text-[11px]">
                <span className="text-slate-400 font-bold block">On-Chain Policy Merkle Root:</span>
                <p className="text-slate-300 break-all text-[10px] select-all">
                  {ledgerData?.ledgerState?.policy_root || ledgerData?.ledgerState?.policyRoot || ledgerData?.policyRoot || 'Unavailable'}
                </p>
              </div>
            </div>
          )}

          <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>Contract: keyhole-enforcer.compact (Ledger 9)</span>
            <span className="text-indigo-400 font-bold">
              {ledgerData?.network || 'Midnight Devnet'}
            </span>
          </div>
        </div>

        {/* Multi-Service Vector<32, Boolean> Register Matrix */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Per-Connector Field Index Map</h3>
              <p className="text-[11px] text-slate-500">Canonical Vector&lt;32, Boolean&gt; Indices</p>
            </div>

            <div className="flex flex-wrap gap-1 p-0.5 rounded-lg bg-slate-100 text-[10px] font-semibold">
              {(['gmail', 'm365', 'slack', 'github', 'postgres'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSelectedService(s);
                    setProverAllowed(serviceRegisters[s].mapping.filter((m) => !m.sensitive).map((m) => m.field));
                    setProverResponse(serviceRegisters[s].mapping.filter((m) => !m.sensitive).map((m) => m.field));
                    setProofOutput(null);
                    setProverError(null);
                  }}
                  className={`px-2 py-0.5 rounded transition ${
                    selectedService === s ? 'bg-white text-indigo-700 font-bold shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {s === 'gmail' ? 'Gmail' : s === 'm365' ? 'M365' : s === 'slack' ? 'Slack' : s === 'github' ? 'GitHub' : 'SQL'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
            {currentMapping.map((item) => (
              <div
                key={item.field}
                className={`p-2 rounded-lg border text-xs font-mono flex items-center justify-between ${
                  item.sensitive
                    ? 'bg-rose-50/50 border-rose-200 text-rose-800 font-medium'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className="w-6 text-[10px] text-slate-400 font-bold">[{item.bit}]</span>
                  <span className="font-bold">{item.field}</span>
                  {item.sensitive && (
                    <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-rose-200 text-rose-800 font-sans font-bold">
                      Redacted
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-500 font-bold">{item.hex}</span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
            <p>
              <strong>Subset Constraint:</strong>{' '}
              <code className="font-mono text-indigo-600 font-bold">!(requested_mask[i] &amp;&amp; !allowed_mask[i])</code>
            </p>
            <p className="text-[10px] text-slate-400">
              Scoped per connector in <code className="font-mono">contracts/shared/field-masks.ts</code>; unmapped fields fail closed.
            </p>
          </div>
        </div>
      </div>

      {/* Admin Kill Switch & Epoch Controls (visible to admins) */}
      {currentUser?.role === 'admin' && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">On-Chain Admin Governance Controls</h3>
              <p className="text-xs text-slate-500">
                Execute <code className="font-mono">trip_kill_switch</code>, <code className="font-mono">restore_kill_switch</code>, or <code className="font-mono">advance_epoch</code> on Midnight.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleToggleKillSwitch(true)}
                disabled={adminBusy}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Trip Kill Switch</span>
              </button>
              <button
                onClick={() => handleToggleKillSwitch(false)}
                disabled={adminBusy}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center space-x-1.5 disabled:opacity-50"
              >
                <Power className="w-3.5 h-3.5" />
                <span>Restore Kill Switch</span>
              </button>
              <button
                onClick={handleAdvanceEpoch}
                disabled={adminBusy}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center space-x-1.5 disabled:opacity-50"
              >
                <FastForward className="w-3.5 h-3.5 text-indigo-400" />
                <span>Advance Epoch</span>
              </button>
            </div>
          </div>
          {adminMsg && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700">
              {adminMsg}
            </div>
          )}
        </div>
      )}

      {/* Selective-Disclosure Audit Verifier */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-card space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Selective-Disclosure Audit Verification</h3>
          <p className="text-xs text-slate-500">
            Independently verify a Phase 4 <code className="font-mono">disclosure_claims</code> entry against the live Midnight Indexer without disclosing raw payload contents.
          </p>
        </div>

        <form onSubmit={handleVerifyDisclosure} className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <input
            type="text"
            value={sdNullifier}
            onChange={(e) => setSdNullifier(e.target.value)}
            placeholder="Nullifier (0x...)"
            required
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
          />
          <input
            type="text"
            value={sdComplianceTag}
            onChange={(e) => setSdComplianceTag(e.target.value)}
            placeholder="Compliance Tag (0x...)"
            required
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
          />
          <input
            type="text"
            value={sdRedactedHash}
            onChange={(e) => setSdRedactedHash(e.target.value)}
            placeholder="Redacted Payload Hash (0x...)"
            required
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
          />
          <button
            type="submit"
            disabled={sdLoading}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
          >
            {sdLoading ? 'Verifying...' : 'Verify On-Chain Claim'}
          </button>
        </form>

        {sdResult && (
          <div className={`p-3 rounded-xl border text-xs font-mono ${sdResult.verified ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
            verified={String(sdResult.verified)} · contractAddress={sdResult.contractAddress || 'N/A'} · blockHeight={sdResult.blockHeight ?? 'N/A'} · rawPayloadDisclosed={String(sdResult.rawPayloadDisclosed)}
          </div>
        )}
        {sdError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {sdError}
          </div>
        )}
      </div>

      {/* Live Interactive Proof Circuit Sandbox */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-card space-y-6 animate-entrance animate-delay-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center space-x-2">
              <HugeShieldCheckIcon size={20} className="text-emerald-600" />
              <h3 className="text-lg font-bold text-slate-900">Local Mask Preview (Pre-Flight Diagnostic)</h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Pre-flight bitmask diagnostic via <code className="font-mono text-indigo-700">/api/circuit/simulate-proof</code>. Live ZK proofs are generated by <code className="font-mono text-indigo-700">midnight-proof-server</code> during actual <code className="font-mono text-indigo-700">/api/query</code> and <code className="font-mono text-indigo-700">/api/mutate</code> execution.
            </p>
          </div>

          <button
            onClick={handleRunProver}
            disabled={isProving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition flex items-center space-x-2 self-start sm:self-auto"
          >
            {isProving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>Run Local Mask Preview</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
          <span className="font-bold text-slate-800 text-xs">Presets:</span>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={handlePresetCompliant} className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 text-xs">
              In-Scope Subset
            </button>
            <button onClick={handlePresetViolation} className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold border border-rose-200 text-xs">
              Out-of-Scope Breach
            </button>
            <button onClick={handleSelectAllAllowed} className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-xs">
              Select All
            </button>
            <button onClick={handleClearAll} className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-xs">
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 block">1. Policy Allowed Vector&lt;32, Boolean&gt;:</span>
              <span className="text-[10px] font-mono text-indigo-700 font-bold">{proverAllowed.length} fields</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {currentMapping.map((m) => {
                const isSelected = proverAllowed.includes(m.field);
                return (
                  <button
                    key={m.field}
                    onClick={() => {
                      setProverAllowed(isSelected ? proverAllowed.filter((f) => f !== m.field) : [...proverAllowed, m.field]);
                      setProofOutput(null);
                    }}
                    className={`p-1.5 rounded text-[11px] font-mono transition text-left truncate ${
                      isSelected ? 'bg-indigo-600 text-white font-bold' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {m.field}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 block">2. Requested / Delivered Vector&lt;32, Boolean&gt;:</span>
              <span className="text-[10px] font-mono text-slate-700 font-bold">{proverResponse.length} fields</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {currentMapping.map((m) => {
                const isSelected = proverResponse.includes(m.field);
                return (
                  <button
                    key={m.field}
                    onClick={() => {
                      setProverResponse(isSelected ? proverResponse.filter((f) => f !== m.field) : [...proverResponse, m.field]);
                      setProofOutput(null);
                    }}
                    className={`p-1.5 rounded text-[11px] font-mono transition text-left truncate ${
                      isSelected
                        ? m.sensitive ? 'bg-rose-600 text-white font-bold' : 'bg-emerald-600 text-white font-bold'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {m.field}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {proverError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{proverError}</span>
          </div>
        )}

        {proofOutput && (
          <div className={`p-5 rounded-2xl border font-mono text-xs space-y-4 ${
            proofOutput.isCompliant
              ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
              : 'bg-rose-50/70 border-rose-300 text-rose-950'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div className="flex items-center space-x-2 font-bold text-sm">
                {proofOutput.isCompliant ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>LOCAL MASK PREVIEW PASSED (PRE-FLIGHT DIAGNOSTIC)</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-5 h-5 text-rose-600" />
                    <span>LOCAL MASK PREVIEW VIOLATED (PRE-FLIGHT REJECTION)</span>
                  </>
                )}
              </div>
              {proofOutput.zkLatencyMs != null && (
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/80 border border-slate-200">
                  {proofOutput.zkLatencyMs}ms ({proofOutput.proverEngine})
                </span>
              )}
            </div>

            {proofOutput.notice && (
              <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200 text-[11px] font-sans text-slate-700">
                {proofOutput.notice}
              </div>
            )}

            {!proofOutput.isCompliant && proofOutput.unauthorizedFields?.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-100/80 border border-rose-200 text-rose-900">
                Unauthorized fields: [{proofOutput.unauthorizedFields.join(', ')}] — rejected by Vector&lt;32, Boolean&gt; subset check.
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/80 text-[10px] text-slate-600 font-mono flex flex-col sm:flex-row justify-between gap-2 items-start sm:items-center">
              <span className="truncate">
                Tx: {proofOutput.midnightTxId || 'No tx settled'} · Contract: {proofOutput.contractAddress || 'N/A'}
              </span>
              {proofOutput.midnightTxId && (
                <button
                  onClick={() => setSelectedTxForExplorer(proofOutput.midnightTxId)}
                  className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] transition flex items-center space-x-1"
                >
                  <Layers className="w-3 h-3 text-indigo-400" />
                  <span>Open in Explorer</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {selectedTxForExplorer && (
        <BlockExplorerModal
          txHash={selectedTxForExplorer}
          contractAddress={ledgerData?.contractAddress ?? null}
          blockHeight={ledgerData?.blockHeight ?? null}
          onClose={() => setSelectedTxForExplorer(null)}
        />
      )}
    </div>
  );
};
