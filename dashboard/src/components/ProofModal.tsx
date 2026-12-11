import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { HugeCpuIcon, HugeShieldCheckIcon } from './HugeIcons.tsx';
import { X, CheckCircle2, ExternalLink, Copy, Check, Layers, Sparkles, ShieldCheck, AlertCircle } from 'lucide-react';
import { AuditEvent } from '../types.ts';
import { BlockExplorerModal } from './BlockExplorerModal.tsx';
import { buildAuthHeaders } from './authSession.ts';

interface ProofModalProps {
  event?: AuditEvent | null;
  proof?: any;
  onClose: () => void;
}

export const ProofModal: React.FC<ProofModalProps> = ({ event, proof, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [manualRedactedHash, setManualRedactedHash] = useState('');

  const details = event?.proofDetails;
  const proofId = proof?.proofId || event?.proofId || null;
  const authorizeTxId = proof?.authorizeTxId || details?.authorizeTxId || event?.authorizeTxId || null;
  const auditTxId = proof?.auditTxId || details?.auditTxId || event?.auditTxId || null;
  const txId = proof?.midnightTxId || details?.midnightTxId || event?.midnightTxId || auditTxId || authorizeTxId || null;
  const contractAddress = proof?.contractAddress ?? details?.contractAddress ?? null;
  const blockHeight = proof?.blockHeight ?? details?.blockHeight ?? event?.blockHeight ?? null;
  const nullifier = proof?.nullifier || details?.nullifier || event?.nullifier || null;
  const disclosureClaim = proof?.disclosureClaim || details?.disclosureClaim || event?.disclosureClaim || null;
  const resolvedPolicyId = event?.connectionId || proof?.policyId || proof?.connectionId || null;
  const complianceTag =
    proof?.complianceTag ||
    details?.complianceTag ||
    event?.complianceTag ||
    (resolvedPolicyId ? `KEYHOLE_COMPLIANT:${resolvedPolicyId}` : null);
  const redactedPayloadHash =
    proof?.redactedPayloadHash || details?.redactedPayloadHash || event?.redactedPayloadHash || null;
  const effectiveRedactedPayloadHash = redactedPayloadHash || manualRedactedHash.trim() || null;
  const circuitName = proof?.circuitName || details?.circuitName || details?.circuitId || 'keyhole-enforcer.compact:authorize_and_consume_action';
  const proverEngine = proof?.proverEngine || details?.proverEngine || 'midnight-proof-server';
  const isCompliant = proof ? Boolean(proof.isCompliant ?? proof.complianceVerified) : event?.type === 'COMPLIANT';
  const policyName = event?.policyName || proof?.policyId || 'Keyhole Policy';
  const allowedFields = event?.allowedFields || [];
  const rawUpstreamHash = proof?.rawUpstreamHash || details?.rawUpstreamHash || null;

  const handleVerifyDisclosure = async () => {
    if (!nullifier || !complianceTag || !effectiveRedactedPayloadHash) {
      setVerifyError('Missing selective-disclosure preimage fields (nullifier, complianceTag, redactedPayloadHash). Provide the redactedPayloadHash to verify.');
      return;
    }
    setVerifyLoading(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const headers = await buildAuthHeaders(true);
      const res = await fetch('/api/audit/verify-disclosure', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          nullifier,
          complianceTag,
          redactedPayloadHash: effectiveRedactedPayloadHash
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyError(data.error || `Verification returned HTTP ${res.status}`);
      } else {
        setVerifyResult(data);
      }
    } catch (err: any) {
      setVerifyError(err.message || 'Verification request failed');
    } finally {
      setVerifyLoading(false);
    }
  };

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl max-w-xl w-full shadow-2xl max-h-[90vh] flex flex-col overflow-hidden z-[101] animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 sm:px-8 sm:py-5 border-b border-slate-100 flex-shrink-0 bg-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <HugeCpuIcon size={20} className="text-indigo-600" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Midnight ZK Proof Inspector</h3>
              <p className="text-xs text-slate-500">Causal Compact circuit &amp; selective-disclosure attestation</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-5 flex-grow">
          {/* Verification Status */}
          <div className={`p-4 rounded-2xl border flex items-center justify-between ${
            isCompliant ? 'bg-emerald-50/80 border-emerald-200' : 'bg-rose-50/80 border-rose-200'
          }`}>
            <div className="flex items-center space-x-3">
              <HugeShieldCheckIcon size={22} className={isCompliant ? 'text-emerald-600' : 'text-rose-600'} />
              <div>
                <span className={`font-bold text-xs block ${isCompliant ? 'text-emerald-900' : 'text-rose-900'}`}>
                  {isCompliant ? 'On-Chain Midnight ZK Proof Settled' : 'Policy Gate / Circuit Rejected'}
                </span>
                <span className={`text-[11px] font-mono ${isCompliant ? 'text-emerald-700' : 'text-rose-700'}`}>
                  Vector&lt;32, Boolean&gt;: !(requested_mask[i] &amp;&amp; !allowed_mask[i])
                </span>
              </div>
            </div>
            <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border uppercase ${
              isCompliant ? 'bg-white text-emerald-800 border-emerald-200' : 'bg-white text-rose-800 border-rose-200'
            }`}>
              {isCompliant ? 'Verified' : 'Blocked'}
            </span>
          </div>

          {/* Prover Engine Transparency Badge */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 text-white font-mono text-[11px]">
            <div className="flex items-center space-x-2">
              <HugeCpuIcon size={16} className="text-indigo-400" />
              <span className="font-sans font-semibold text-xs text-slate-200">Prover Engine:</span>
            </div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              <Sparkles className="w-3 h-3 mr-1 text-emerald-400" />
              {proverEngine}
            </span>
          </div>

          {/* Details Grid */}
          <div className="space-y-3 font-mono text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 font-sans block font-semibold">Proof &amp; Contract Address:</span>
              <div className="font-bold text-slate-800 break-all">
                {proofId || 'Unavailable'}
              </div>
              <div className="text-[11px] text-indigo-700 break-all">
                Contract: {contractAddress || 'Not anchored'} {blockHeight != null ? `· Block #${blockHeight}` : ''}
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <span className="text-[10px] text-slate-400 font-sans block font-semibold">Compact Circuit Target:</span>
              <div className="font-bold text-indigo-700 break-all">{circuitName}</div>
            </div>

            {authorizeTxId && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-sans block font-semibold">Phase 2 Authorize Tx ID:</span>
                <div className="font-bold text-slate-800 break-all text-[11px]">{authorizeTxId}</div>
              </div>
            )}

            {auditTxId && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-sans block font-semibold">Phase 4 Selective-Disclosure Audit Tx ID:</span>
                <div className="font-bold text-slate-800 break-all text-[11px]">{auditTxId}</div>
              </div>
            )}

            {nullifier && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-sans block font-semibold">Replay-Prevention Nullifier:</span>
                <div className="font-bold text-slate-700 break-all text-[11px]">{nullifier}</div>
              </div>
            )}

            {disclosureClaim && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-sans block font-semibold">On-Chain Selective Disclosure Claim:</span>
                <div className="font-bold text-indigo-700 break-all text-[11px]">{disclosureClaim}</div>
              </div>
            )}

            {rawUpstreamHash && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                <span className="text-[10px] text-slate-400 font-sans block font-semibold">Upstream Payload SHA-256 Digest (Private Witness):</span>
                <div className="font-bold text-slate-700 break-all text-[11px]">{rawUpstreamHash}</div>
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-sans font-semibold">
                <span>Primary Midnight Tx ID:</span>
                {txId && (
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(txId);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="text-indigo-600 hover:underline flex items-center space-x-1"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              <div className="font-bold text-slate-800 break-all">{txId || 'Unavailable (not settled on-chain)'}</div>
            </div>
          </div>

          {/* Live Selective-Disclosure Verification Action */}
          {nullifier && complianceTag && (
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-950 flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <span>Selective-Disclosure On-Chain Audit Check</span>
                </span>
                <button
                  onClick={handleVerifyDisclosure}
                  disabled={verifyLoading || !effectiveRedactedPayloadHash}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition disabled:opacity-50"
                >
                  {verifyLoading ? 'Querying Indexer...' : 'Verify Claim'}
                </button>
              </div>
              <div className="text-[10px] font-mono text-indigo-900/80 break-all">
                complianceTag: {complianceTag}
              </div>
              {!redactedPayloadHash && (
                <input
                  type="text"
                  value={manualRedactedHash}
                  onChange={(e) => setManualRedactedHash(e.target.value)}
                  placeholder="Enter redactedPayloadHash (0x...) to verify historical audit event"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 font-mono text-[11px] text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              )}
              {verifyResult && (
                <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-[11px] font-mono text-emerald-800">
                  verified={String(verifyResult.verified)} · blockHeight={verifyResult.blockHeight ?? 'N/A'} · rawPayloadDisclosed={String(verifyResult.rawPayloadDisclosed)}
                </div>
              )}
              {verifyError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 flex items-center space-x-1.5">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{verifyError}</span>
                </div>
              )}
            </div>
          )}

          {/* Action Button: View in Midnight Block Explorer */}
          <div>
            <button
              onClick={() => setShowExplorer(true)}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition flex items-center justify-center space-x-2 shadow-sm"
            >
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Open in Midnight Indexer Explorer</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>

          {/* Footer Note */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Contract: keyhole-enforcer.compact</span>
            <span className="text-emerald-700 font-semibold flex items-center space-x-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>0 Raw Bytes Published On-Chain</span>
            </span>
          </div>

          {showExplorer && (
            <BlockExplorerModal
              txHash={txId}
              authorizeTxId={authorizeTxId}
              auditTxId={auditTxId}
              contractAddress={contractAddress}
              blockHeight={blockHeight}
              nullifier={nullifier}
              disclosureClaim={disclosureClaim}
              policyName={policyName}
              proofId={proofId || undefined}
              allowedFields={allowedFields}
              isCompliant={isCompliant}
              onClose={() => setShowExplorer(false)}
            />
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
