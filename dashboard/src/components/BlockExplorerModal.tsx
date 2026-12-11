import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Copy,
  Check,
  Layers,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Database,
  AlertCircle
} from 'lucide-react';
import { HugeCpuIcon } from './HugeIcons.tsx';

interface BlockExplorerModalProps {
  txHash?: string | null;
  authorizeTxId?: string | null;
  auditTxId?: string | null;
  contractAddress?: string | null;
  blockHeight?: number | null;
  epoch?: number | null;
  nullifier?: string | null;
  disclosureClaim?: string | null;
  policyName?: string;
  proofId?: string;
  allowedFields?: string[];
  deliveredFields?: string[];
  isCompliant?: boolean;
  onClose: () => void;
}

export const BlockExplorerModal: React.FC<BlockExplorerModalProps> = ({
  txHash,
  authorizeTxId,
  auditTxId,
  contractAddress,
  blockHeight,
  epoch,
  nullifier,
  disclosureClaim,
  policyName = 'Keyhole Scope Policy',
  proofId,
  allowedFields = [],
  isCompliant = true,
  onClose
}) => {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'raw_tx'>('overview');
  const [liveState, setLiveState] = useState<any>(null);

  useEffect(() => {
    fetch('/api/midnight/contract-state')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) setLiveState(data);
      })
      .catch(() => {});

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const effectiveTxHash = txHash || auditTxId || authorizeTxId || null;
  const effectiveContract = contractAddress ?? liveState?.contractAddress ?? null;
  const effectiveBlockHeight = blockHeight ?? liveState?.blockHeight ?? null;
  const effectiveEpoch = epoch ?? liveState?.ledgerState?.current_epoch ?? null;
  const effectiveNetwork = liveState?.network || liveState?.networkId || 'undeployed (Midnight Devnet)';
  const isSettled = Boolean(effectiveContract && effectiveTxHash);

  const handleCopy = () => {
    if (!effectiveTxHash) return;
    navigator.clipboard.writeText(effectiveTxHash);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150 z-[121]"
      >
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-500/30">
              <HugeCpuIcon size={22} className="text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-white tracking-tight">
                  Midnight Indexer Transaction Explorer
                </h2>
                {isSettled ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                    Settled on Midnight Ledger
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold">
                    Unsettled / No On-Chain Anchor
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Network: {effectiveNetwork}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-slate-100 bg-slate-50 px-5 pt-3 space-x-3">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-2.5 px-2 text-xs font-bold transition border-b-2 flex items-center space-x-1.5 ${
              activeTab === 'overview'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>State Transition Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('raw_tx')}
            className={`pb-2.5 px-2 text-xs font-bold transition border-b-2 flex items-center space-x-1.5 ${
              activeTab === 'raw_tx'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Raw Ledger Payload (JSON)</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 font-sans">
          {activeTab === 'overview' && (
            <div className="space-y-4 text-xs">
              {/* Transaction Hash Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-400">
                    Midnight Ledger Transaction ID
                  </span>
                  {isSettled ? (
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-100/70 px-2 py-0.5 rounded-full border border-emerald-200">
                      Indexer Finalized
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-700 font-semibold bg-amber-100/70 px-2 py-0.5 rounded-full border border-amber-200 flex items-center space-x-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>Not Settled</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-slate-200">
                  <span className="font-mono text-[11px] text-slate-800 break-all font-semibold select-all">
                    {effectiveTxHash || 'Unavailable (no settled transaction ID)'}
                  </span>
                  {effectiveTxHash && (
                    <button
                      onClick={handleCopy}
                      className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 transition flex-shrink-0 ml-2 flex items-center space-x-1 text-[10px]"
                    >
                      {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                {(authorizeTxId || auditTxId) && (
                  <div className="grid grid-cols-1 gap-1.5 pt-1 text-[10px] font-mono text-slate-600">
                    {authorizeTxId && (
                      <div className="truncate">
                        <span className="text-slate-400">Phase 2 Authorize Tx:</span> {authorizeTxId}
                      </div>
                    )}
                    {auditTxId && (
                      <div className="truncate">
                        <span className="text-slate-400">Phase 4 Audit Tx:</span> {auditTxId}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Grid Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px]">
                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-400 font-sans font-bold uppercase block">Block Height &amp; Epoch</span>
                  <span className="font-bold text-slate-900">
                    {effectiveBlockHeight != null
                      ? `#${effectiveBlockHeight}${effectiveEpoch != null ? ` (Epoch ${effectiveEpoch})` : ''}`
                      : 'Pending / Unavailable'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-400 font-sans font-bold uppercase block">Deployed Contract</span>
                  <span className="font-bold text-indigo-700 truncate block" title={effectiveContract || ''}>
                    {effectiveContract || 'Not deployed / Unavailable'}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-400 font-sans font-bold uppercase block">Enforced Policy</span>
                  <span className="font-bold text-slate-800 text-[11px] font-sans truncate block">{policyName}</span>
                </div>

                <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-1">
                  <span className="text-[10px] text-slate-400 font-sans font-bold uppercase block">Circuit Contract</span>
                  <span className="font-bold text-emerald-700">keyhole-enforcer.compact</span>
                </div>
              </div>

              {(nullifier || disclosureClaim) && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[10px] space-y-1.5">
                  {nullifier && (
                    <div className="break-all">
                      <span className="text-slate-400 font-sans font-bold uppercase">On-Chain Nullifier: </span>
                      <span className="text-slate-800">{nullifier}</span>
                    </div>
                  )}
                  {disclosureClaim && (
                    <div className="break-all">
                      <span className="text-slate-400 font-sans font-bold uppercase">Selective Disclosure Claim: </span>
                      <span className="text-indigo-700">{disclosureClaim}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Shielded Private Inputs vs Public Inputs */}
              <div className="space-y-2.5">
                <span className="font-bold text-slate-900 block text-xs">Cryptographic Witness Non-Disclosure Verification:</span>

                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="flex items-center space-x-1.5 font-bold text-emerald-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Public On-Chain State (Midnight Ledger):</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-emerald-800 font-mono space-y-1">
                    <li>
                      Allowed Fields:{' '}
                      <code className="bg-emerald-100 px-1 py-0.5 rounded text-emerald-950">
                        [{allowedFields.length > 0 ? allowedFields.join(', ') : 'Private in PolicyLeaf witness'}]
                      </code>
                    </li>
                    <li>
                      Circuit Constraint:{' '}
                      <code className="bg-emerald-100 px-1 py-0.5 rounded text-emerald-950">
                        Vector&lt;32, Boolean&gt; !(requested_mask[i] &amp;&amp; !allowed_mask[i])
                      </code>
                    </li>
                    <li>
                      Nullifier &amp; Audit Commitments:{' '}
                      <code className="bg-emerald-100 px-1 py-0.5 rounded text-emerald-950">
                        used_nullifiers + pending_actions + disclosure_claims
                      </code>
                    </li>
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 text-slate-200 space-y-2 font-mono">
                  <div className="flex items-center space-x-1.5 font-bold text-slate-100">
                    <Lock className="w-4 h-4 text-indigo-400" />
                    <span className="font-sans">Shielded Private Witnesses (Zero-Knowledge Protected):</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-1">
                    <li>Agent Secret &amp; Nonce Preimage: <span className="text-rose-400 font-bold">[SHIELDED - NEVER REVEALED]</span></li>
                    <li>PolicyLeaf &amp; MerkleTreePath: <span className="text-rose-400 font-bold">[SHIELDED - PRIVATE WITNESS]</span></li>
                    <li>Raw Upstream Payload &amp; Masked Columns: <span className="text-rose-400 font-bold">[SHIELDED - 0 BYTES ON-CHAIN]</span></li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'raw_tx' && (
            <div className="space-y-2">
              <span className="font-bold text-slate-900 block text-xs">Midnight Transaction Telemetry (JSON):</span>
              <pre className="p-4 rounded-2xl bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-[300px]">
{JSON.stringify(
  {
    network: effectiveNetwork,
    contractAddress: effectiveContract,
    txHash: effectiveTxHash,
    authorizeTxId: authorizeTxId || null,
    auditTxId: auditTxId || null,
    blockHeight: effectiveBlockHeight,
    epoch: effectiveEpoch,
    nullifier: nullifier || null,
    disclosureClaim: disclosureClaim || null,
    policyName,
    proof: {
      proofId: proofId || null,
      contract: 'keyhole-enforcer.compact',
      circuits: ['authorize_and_consume_action', 'record_selective_disclosure_audit'],
      prover: 'midnight-proof-server',
      status: isSettled
        ? isCompliant
          ? 'SETTLED_ON_CHAIN'
          : 'REJECTED_BY_CIRCUIT'
        : 'UNSETTLED',
      subsetConstraint: 'forall i in 0..32: !(requested_mask[i] && !allowed_mask[i])'
    }
  },
  null,
  2
)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-100 p-4 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono flex items-center space-x-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Midnight Indexer GraphQL Telemetry</span>
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition"
          >
            Close Explorer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
