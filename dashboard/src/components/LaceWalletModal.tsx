import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { HugeWalletIcon, HugeShieldCheckIcon } from './HugeIcons.tsx';
import { X, ExternalLink, RefreshCw, CheckCircle2, AlertCircle, Copy, Check } from 'lucide-react';

interface LaceWalletModalProps {
  walletAddress: string | null;
  onConnect: (address: string) => void;
  onDisconnect: () => void;
  onClose: () => void;
}

export const LaceWalletModal: React.FC<LaceWalletModalProps> = ({
  walletAddress,
  onConnect,
  onDisconnect,
  onClose
}) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [manualAddress, setManualAddress] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [dustBalance, setDustBalance] = useState<string>('—');
  const [balanceSource, setBalanceSource] = useState<'live' | 'unqueried'>('unqueried');
  const [contractState, setContractState] = useState<any>(null);

  useEffect(() => {
    fetch('/api/midnight/contract-state')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success) setContractState(data);
      })
      .catch(() => {});

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleConnectBrowserExtension = async () => {
    setIsConnecting(true);
    setErrorMessage(null);

    try {
      const cardano = (window as any).cardano;
      const midnight = (window as any).midnight;

      if (midnight?.mnLace) {
        const api = await midnight.mnLace.enable();
        const address = await api.getChangeAddress();
        try {
          const rawBalance = await api.getBalance();
          setDustBalance(rawBalance ? String(rawBalance) : '—');
          setBalanceSource('live');
        } catch {
          setDustBalance('Unavailable via CIP-30');
          setBalanceSource('unqueried');
        }
        onConnect(address);
        return;
      } else if (cardano?.lace) {
        const api = await cardano.lace.enable();
        const usedAddresses = await api.getUsedAddresses();
        const address = usedAddresses[0] || (await api.getChangeAddress());
        try {
          const rawBalance = await api.getBalance();
          setDustBalance(rawBalance ? String(rawBalance) : '—');
          setBalanceSource('live');
        } catch {
          setDustBalance('Unavailable via CIP-30');
          setBalanceSource('unqueried');
        }
        onConnect(address);
        return;
      } else {
        setErrorMessage(
          'Lace Wallet browser extension was not detected in this browser. Install Lace or enter a Midnight address manually below.'
        );
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'User rejected wallet connection request.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAddress.trim()) {
      setErrorMessage('Please enter a valid Midnight address');
      return;
    }
    setDustBalance('— (Read-only address; connect CIP-30 extension for balance)');
    setBalanceSource('unqueried');
    onConnect(manualAddress.trim());
  };

  const handleCopyAddress = () => {
    if (walletAddress) {
      navigator.clipboard.writeText(walletAddress);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const activeNetworkLabel = contractState?.network || contractState?.networkId || 'undeployed (Midnight Devnet)';
  const activeContractAddress = contractState?.contractAddress || 'Not deployed / Unavailable';

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto z-[101]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
              <HugeWalletIcon size={20} className="text-indigo-600" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Midnight Lace Wallet</h3>
              <p className="text-xs text-slate-500">CIP-30 On-Chain Governance &amp; Identity</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Explanation */}
        <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-xs text-slate-600 space-y-1.5 leading-relaxed">
          <div className="flex items-center space-x-1.5 font-bold text-indigo-950">
            <HugeShieldCheckIcon size={16} className="text-indigo-600" />
            <span>Midnight Network Wallet Connection</span>
          </div>
          <p className="text-[11px] text-slate-600">
            Connect your Midnight Lace CIP-30 extension to inspect your live address and balance. Note that gateway server-side agent transactions are funded by the gateway&apos;s configured devnet wallet seed.
          </p>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {walletAddress ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-emerald-800 font-bold text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Midnight Wallet Connected</span>
                </div>
                <button
                  onClick={handleCopyAddress}
                  className="p-1 text-slate-500 hover:text-slate-800 text-xs flex items-center space-x-1"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="text-[10px] font-mono">{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="p-2.5 rounded-xl bg-white border border-emerald-200 font-mono text-[11px] text-slate-800 break-all select-all">
                {walletAddress}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2 text-slate-700">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="font-bold text-slate-900">Active Gateway Network:</span>
                <span className="font-mono text-indigo-700 font-bold bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {activeNetworkLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Deployed Contract:</span>
                <span className="font-mono font-bold text-slate-800 truncate max-w-[230px]" title={activeContractAddress}>
                  {activeContractAddress}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">CIP-30 Balance ({balanceSource === 'live' ? 'Live' : 'Not Queried'}):</span>
                <span className="font-mono font-bold text-slate-800">{dustBalance}</span>
              </div>
            </div>

            <button
              onClick={onDisconnect}
              className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs border border-rose-200 transition"
            >
              Disconnect Lace Wallet
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              onClick={handleConnectBrowserExtension}
              disabled={isConnecting}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-sm transition flex items-center justify-center space-x-2"
            >
              {isConnecting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Connecting to Lace Extension...</span>
                </>
              ) : (
                <>
                  <HugeWalletIcon size={16} />
                  <span>Connect Installed Lace Extension (CIP-30)</span>
                </>
              )}
            </button>

            <div className="flex items-center my-2">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-[10px] text-slate-400 font-mono uppercase">or enter address manually</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Midnight / Cardano Address
                </label>
                <input
                  type="text"
                  value={manualAddress}
                  onChange={(e) => setManualAddress(e.target.value)}
                  placeholder="mn_shield-addr_undeployed1... or addr_test1..."
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-200 transition"
              >
                Set Midnight Address
              </button>
            </form>

            <div className="pt-1 text-center">
              <a
                href="https://www.lace.io/"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-slate-500 hover:text-indigo-600 font-medium inline-flex items-center space-x-1"
              >
                <span>Don&apos;t have Lace installed? Visit lace.io</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 text-center text-[10px] text-slate-400 font-mono">
          Midnight Network · CIP-30 Wallet Connector ({activeNetworkLabel})
        </div>
      </div>
    </div>,
    document.body
  );
};
