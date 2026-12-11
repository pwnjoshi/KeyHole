import React from 'react';
import { HugeKeyholeIcon, HugeShieldCheckIcon, HugeCpuIcon } from './HugeIcons.tsx';
import { Shield, Lock, CheckCircle2, Code, ArrowRight, EyeOff, Server } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-12 py-2">
      
      {/* Header */}
      <div className="max-w-3xl space-y-4 animate-entrance">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
          <HugeKeyholeIcon size={14} className="text-indigo-600" />
          <span>About Keyhole v2 · Causal ZK Architecture &amp; Trust Boundaries</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          Causal On-Chain Privacy Perimeters for Autonomous AI Agents
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Keyhole v2 gates every AI agent read and state mutation behind a two-phase Midnight Compact zero-knowledge proof settled on-chain before any database query, SQLite write, or external API call can execute.
        </p>
      </div>

      {/* 1. The Core Problem: Why OAuth 2.0 Fails for AI Agents */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-6 animate-entrance animate-delay-1">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-600">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">The Problem: Coarse-Grained OAuth vs. Autonomous Tool-Use</h2>
            <p className="text-xs text-slate-500">Why legacy API authorization and post-hoc JS checks break in the generative AI era</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-600 leading-relaxed">
          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">1. OAuth Scopes Are Too Broad</h3>
            <p>
              When an enterprise connects an autonomous agent (e.g. an invoice processor) to Google Workspace, OAuth grants coarse-grained scopes like <code className="text-indigo-600 font-mono">gmail.readonly</code>. That gives the agent access to <strong>every email body, password reset link, board memo, and financial spreadsheet</strong>.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">2. Indirect Prompt Injection &amp; Post-Hoc Failure</h3>
            <p>
              Adversaries embed hidden prompts in incoming emails, database rows, or calendar invites. If an enforcement check runs <em>after</em> data is fetched or mutated, prompt injections can exfiltrate data or trigger side effects before a policy rejection ever fires.
            </p>
          </div>
        </div>
      </div>

      {/* 2. The Keyhole v2 Solution: 4-Phase Causal On-Chain Enforcement */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-8 animate-entrance animate-delay-2">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600">
            <HugeKeyholeIcon size={20} className="text-indigo-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Keyhole v2 Causal On-Chain Enforcement Architecture</h2>
            <p className="text-xs text-slate-500">Strict 4-phase causal pipeline — no upstream DB or API call runs until Midnight settles Phase 2</p>
          </div>
        </div>

        {/* Visual Architecture Flow Diagram */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-900/50 text-white shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative z-10">
            {/* Phase 1 */}
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-indigo-300 uppercase px-2 py-0.5 rounded bg-indigo-500/20">Phase 01</span>
                <span className="text-[11px] text-slate-400">Fail-Closed</span>
              </div>
              <h4 className="font-bold text-sm text-white">Auth &amp; Field Canonicalization</h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Verifies JWT / API key, maps connector-scoped fields into <code className="text-indigo-300 font-mono">Vector&lt;32, Boolean&gt;</code>, hashes canonical action params, and acquires the <code className="text-indigo-300 font-mono">MidnightTxQueue</code> lock.
              </p>
              <div className="pt-2">
                <span className="text-[10px] font-mono text-slate-400 block truncate">Unknown fields fail closed</span>
              </div>
            </div>

            {/* Phase 2 */}
            <div className="p-4 rounded-xl bg-indigo-950/60 border border-indigo-500/40 space-y-2 backdrop-blur-sm shadow-lg ring-1 ring-indigo-500/30">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-emerald-300 uppercase px-2 py-0.5 rounded bg-emerald-500/20">Phase 02</span>
                <span className="text-[11px] text-emerald-400 font-semibold">Causal Gate</span>
              </div>
              <h4 className="font-bold text-sm text-white">Pre-Execution Midnight ZK Gate</h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Settles <code className="text-emerald-200 font-mono">authorize_and_consume_action</code> on Midnight: Merkle policy tree, <code className="text-emerald-200 font-mono">used_nullifiers</code>, epoch <code className="text-emerald-200 font-mono">agent_epoch_spend</code>, kill switch, and <code className="text-emerald-200 font-mono">ActionCommit</code> BEFORE any DB/API call.
              </p>
              <div className="pt-2">
                <span className="text-[10px] font-mono text-emerald-300 block">Rejects 403 / 423 / 503 if unsettled</span>
              </div>
            </div>

            {/* Phase 3 */}
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-indigo-300 uppercase px-2 py-0.5 rounded bg-indigo-500/20">Phase 03</span>
                <span className="text-[11px] text-slate-400">WAL / Connectors</span>
              </div>
              <h4 className="font-bold text-sm text-white">Guarded Upstream Execution</h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Only after Phase 2 finality: executes <code className="text-indigo-300 font-mono">node:sqlite</code> WAL <code className="text-indigo-300 font-mono">BEGIN IMMEDIATE</code> transactions or authenticated connectors, computing upstream &amp; redacted hashes.
              </p>
              <div className="pt-2">
                <span className="text-[10px] font-mono text-slate-400 block">9 Connectors + SQLite Backend</span>
              </div>
            </div>

            {/* Phase 4 */}
            <div className="p-4 rounded-xl bg-indigo-900/30 border border-indigo-400/30 space-y-2 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold text-indigo-200 uppercase px-2 py-0.5 rounded bg-indigo-500/30">Phase 04</span>
                <span className="text-[11px] text-indigo-300 font-semibold">Audit Commit</span>
              </div>
              <h4 className="font-bold text-sm text-white">Selective-Disclosure Settlement</h4>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Settles <code className="text-indigo-200 font-mono">record_selective_disclosure_audit</code> binding <code className="text-indigo-200 font-mono">pending_actions</code> &amp; <code className="text-indigo-200 font-mono">disclosure_claims</code>, triggering SQLite <code className="text-indigo-200 font-mono">COMMIT</code> or <code className="text-indigo-200 font-mono">ROLLBACK</code>.
              </p>
              <div className="pt-2">
                <span className="text-[10px] font-mono text-indigo-300 block truncate">Withholds HTTP payload on failure</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-600 leading-relaxed">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
              01
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Causal Pre-Execution Gate</h3>
            <p>
              No database query, SQLite mutation, or external connector request can run until <code className="text-indigo-700 font-mono">authorize_and_consume_action</code> is proven via Midnight Proof Server and finalized on the Indexer.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
              02
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Stateful On-Chain Controls</h3>
            <p>
              The unified contract atomically enforces <code className="text-indigo-700 font-mono">HistoricMerkleTree</code> policy membership, single-use replay nullifiers, epoch-scoped spend caps, and admin-signed kill switch &amp; revocation state.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
              03
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Transactional Audit Binding</h3>
            <p>
              Phase 4 verifies delivered fields and post-fetch recency against the Phase 2 <code className="text-indigo-700 font-mono">ActionCommit</code> before SQLite executes <code className="text-indigo-700 font-mono">COMMIT</code>; failures trigger <code className="text-indigo-700 font-mono">ROLLBACK</code> and withhold data.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Compact Smart Contract Specifications */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-6 animate-entrance animate-delay-3">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600">
              <HugeCpuIcon size={20} className="text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Midnight Compact Multi-Circuit Specification</h2>
              <p className="text-xs text-slate-500">Element-wise Vector&lt;32, Boolean&gt; subset, Merkle policies, nullifiers &amp; budgets in Compact &gt;= 0.28.0 / Ledger 9</p>
            </div>
          </div>
          
          <Link
            to="/circuit"
            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center space-x-1"
          >
            <span>View Full Circuit Source</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto shadow-inner">
          <pre>{`// contracts/keyhole-enforcer.compact — Midnight Ledger 9 Multi-Circuit Enforcer
pragma language_version >= 0.28.0;
import CompactStandardLibrary;

export ledger global_kill_switch: Boolean;
export ledger current_epoch: Uint<64>;
export ledger policy_tree: HistoricMerkleTree<16, Bytes<32>>;
export ledger used_nullifiers: Set<Bytes<32>>;
export ledger agent_epoch_spend: Map<Bytes<32>, Uint<64>>;
export ledger pending_actions: Map<Bytes<32>, Bytes<32>>;
export ledger disclosure_claims: Map<Bytes<32>, Bytes<32>>;

export circuit authorize_and_consume_action(
  public_policy_id: Bytes<32>,
  public_agent_id: Bytes<32>,
  public_nullifier: Bytes<32>,
  public_action_cost: Uint<64>,
  public_epoch: Uint<64>,
  public_connector_id_hash: Bytes<32>
): Bytes<32> {
  assert(!global_kill_switch, "Keyhole ZK Error: Emergency kill switch active");
  assert(disclose(public_epoch) == current_epoch, "Keyhole ZK Error: Stale epoch");

  const leaf = get_policy_leaf();
  const path = get_policy_merkle_path();
  assert(policy_tree.checkRoot(disclose(merkleTreePathRoot<16, Bytes<32>>(path))), "Invalid Merkle proof");

  const req = get_action_witness();
  for (const i of 0..32) {
    assert(!(req.requested_mask[i] && !leaf.allowed_mask[i]), "Requested field outside policy allowlist");
  }

  assert(!used_nullifiers.member(disclose(public_nullifier)), "Replay detected - nullifier already used");
  used_nullifiers.insert(disclose(public_nullifier));
  // Updates agent_epoch_spend and inserts ActionCommit into pending_actions[public_nullifier]
  return disclose(action_commit);
}`}</pre>
        </div>
      </div>

      {/* 4. Honest Cryptographic Trust Boundaries */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-6 animate-entrance">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-700">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Cryptographic Trust Boundaries</h2>
            <p className="text-xs text-slate-500">Exact separation between trustless on-chain Midnight proofs and trusted off-chain gateway boundaries</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600 leading-relaxed">
          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
              Trustless · On-Chain (Midnight + Compact)
            </span>
            <h3 className="font-bold text-slate-900 text-sm">Cryptographically Enforced</h3>
            <ul className="space-y-1.5 list-disc pl-4">
              <li><code className="font-mono text-emerald-900">HistoricMerkleTree</code> policy membership &amp; connector binding.</li>
              <li>Element-wise <code className="font-mono text-emerald-900">Vector&lt;32, Boolean&gt;</code> allowlist subset, record cap, recency, and mutation permissions.</li>
              <li>Replay prevention via <code className="font-mono text-emerald-900">used_nullifiers</code> and epoch-scoped <code className="font-mono text-emerald-900">agent_epoch_spend</code> budgets.</li>
              <li>Admin-gated <code className="font-mono text-emerald-900">global_kill_switch</code>, policy/agent revocations, and Phase 2 &harr; Phase 4 <code className="font-mono text-emerald-900">ActionCommit</code> &amp; <code className="font-mono text-emerald-900">disclosure_claims</code> linkage.</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
              Trusted Off-Chain Boundary (Gateway)
            </span>
            <h3 className="font-bold text-slate-900 text-sm">Keyhole Runtime &amp; Connectors</h3>
            <ul className="space-y-1.5 list-disc pl-4">
              <li>Authenticating caller JWTs / <code className="font-mono text-amber-900">kh_live_</code> API keys and mapping physical SQL/API columns to <code className="font-mono text-amber-900">0..31</code> field indices.</li>
              <li>Enforcing the Node.js causal barrier so upstream APIs and <code className="font-mono text-amber-900">node:sqlite</code> transactions never run prior to Phase 2 finality.</li>
              <li>Constructing honest private witnesses (<code className="font-mono text-amber-900">raw_upstream_hash</code>, <code className="font-mono text-amber-900">delivered_mask</code>) and executing <code className="font-mono text-amber-900">COMMIT</code> / <code className="font-mono text-amber-900">ROLLBACK</code> or withholding payloads if Phase 4 fails (because external SaaS APIs &amp; SQLite do not natively sign Midnight ZK proofs).</li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-bold">
              Untrusted Actors
            </span>
            <h3 className="font-bold text-slate-900 text-sm">AI Agents &amp; Public Observers</h3>
            <ul className="space-y-1.5 list-disc pl-4">
              <li><strong>AI Agents / LLMs:</strong> Treated as potentially prompt-injected or adversarial; cannot bypass Phase 2 proof settlement or read unpermitted fields.</li>
              <li><strong>Public Chain Observers:</strong> See only commitments, nullifiers, counters, and boolean compliance flags on Midnight &mdash; zero bytes of raw email bodies, PII, or credentials are published on-chain.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* 5. Enterprise Compliance Mapping (SOC2 / HIPAA / GDPR) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-6 animate-entrance animate-delay-4">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
            <HugeShieldCheckIcon size={20} className="text-emerald-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Enterprise Regulatory Compliance</h2>
            <p className="text-xs text-slate-500">How Keyhole proofs satisfy enterprise security audit standards</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-slate-600">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
              SOC 2 Type II
            </span>
            <h4 className="font-bold text-slate-900 text-sm">Trust Services Criteria CC6.1 &amp; CC6.3</h4>
            <p>
              Provides cryptographic evidence of logical access boundaries, pre-execution gating, and selective-disclosure audit commitments for external auditors.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
              HIPAA Security Rule
            </span>
            <h4 className="font-bold text-slate-900 text-sm">45 CFR § 164.312 Minimum Necessary</h4>
            <p>
              Guarantees AI assistants only process approved schema columns (timestamps, tiers, IDs) without accessing clinical text or unpermitted PII.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
              GDPR Article 25
            </span>
            <h4 className="font-bold text-slate-900 text-sm">Data Protection by Design &amp; Default</h4>
            <p>
              Enforces technical pre-execution measures so only fields strictly authorized in <code className="font-mono text-slate-800">PolicyLeaf</code> are queried and disclosed.
            </p>
          </div>
        </div>
      </div>

      {/* 6. Production Personas & SDK Integration Workflow */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-8 animate-entrance">
        <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
          <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600">
            <Code className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">How Keyhole Works in Practice</h2>
            <p className="text-xs text-slate-500">Developer SDK integration vs. Executive compliance console</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Persona 1: AI Developer SDK */}
          <div className="p-6 rounded-2xl bg-slate-900 text-white space-y-4 shadow-xl border border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/30 text-indigo-300 border border-indigo-500/40">
                  FOR DEVELOPERS
                </span>
                <span className="text-xs font-semibold text-slate-200">3-Line SDK Integration</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">Python / TS</span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Developers install the Keyhole SDK in their LangChain, CrewAI, or OpenAI agents. Every query and mutation passes through causal Midnight ZK settlement before reaching the backend.
            </p>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-200 overflow-x-auto">
              <pre>{`from keyhole import KeyholeShield

# 1. Initialize client with scoped API key
kh = KeyholeShield(gateway_url="http://127.0.0.1:4000", api_key="kh_live_...")

# 2. Query SQLite / SaaS connector with causal Midnight ZK gate
res = kh.query(
    connection_id="conn_postgres_analytics",
    requested_fields=["row_id", "customer_tier", "subscription_status", "region"],
)

# 3. Inspect real authorize_tx_id, audit_tx_id, and nullifier
print(res.proof.authorize_tx_id, res.proof.audit_tx_id)`}</pre>
            </div>
          </div>

          {/* Persona 2: Business & Security Admin */}
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                  FOR CISOS &amp; SECURITY TEAMS
                </span>
                <span className="text-xs font-bold text-slate-900">Zero-Trust Management Console</span>
              </div>
              <span className="text-[10px] font-mono text-slate-500 font-bold">Live Dashboard</span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Security administrators use the web console to audit agent queries, manage Merkle policy leaves, verify selective-disclosure claims, and trigger emergency kill-switch or epoch rotations.
            </p>

            <div className="space-y-2.5 text-xs text-slate-700">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span><strong>Causal Pre-Execution Gate:</strong> Blocks unauthorized scopes, replayed nullifiers, and exhausted budgets before DB/API execution.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span><strong>Midnight Selective-Disclosure Audit:</strong> Verifies on-chain <code className="font-mono text-indigo-700">disclosure_claims</code> without revealing raw upstream payloads.</span>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span><strong>Enterprise Connectors &amp; Local SQLite:</strong> Connect corporate Gmail, Microsoft 365, Slack, GitHub, Salesforce, Notion, REST, and WAL SQLite.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
