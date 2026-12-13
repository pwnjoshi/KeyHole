import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HugePlayIcon,
  HugeBotIcon,
  HugeCpuIcon
} from './HugeIcons.tsx';
import {
  ChevronRight,
  Sliders,
  Shield,
  ArrowRight,
  CheckCircle2,
  Lock,
  Copy,
  Check,
  ChevronDown,
  ShieldCheck,
  ShieldAlert,
  Terminal,
  Database,
  Layers
} from 'lucide-react';

interface LiveChainTelemetry {
  online: boolean;
  isMidnightLive?: boolean;
  blockHeight?: number;
  contractAddress?: string;
  currentEpoch?: string;
  verificationCount?: number;
}

export const HeroShowcase: React.FC = () => {
  const [apertureSize, setApertureSize] = useState<number>(25); // 25% = strict keyhole, >25% = overprivileged
  const [activeAttackScenario, setActiveAttackScenario] = useState<
    'injection' | 'm365_leak' | 'slack_dm' | 'db_credit_card' | 'compliant'
  >('injection');
  const [visualizerService, setVisualizerService] = useState<
    'gmail' | 'm365' | 'slack' | 'github' | 'postgres' | 'salesforce' | 'notion'
  >('gmail');
  const [heroSdkTab, setHeroSdkTab] = useState<'python' | 'typescript' | 'curl'>('python');
  const [copiedHeroSdk, setCopiedHeroSdk] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isMounted, setIsMounted] = useState(false);
  const [telemetry, setTelemetry] = useState<LiveChainTelemetry>({ online: false });

  const effectiveGatewayUrl =
    typeof window !== 'undefined'
      ? window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
        ? 'http://127.0.0.1:4000'
        : window.location.origin
      : 'http://127.0.0.1:4000';

  const navigate = useNavigate();

  useEffect(() => {
    setIsMounted(true);

    let cancelled = false;
    Promise.all([
      fetch('/api/health').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/midnight/contract-state').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    ]).then(([health, state]) => {
      if (cancelled) return;
      if (health?.status === 'healthy' || state?.success) {
        const contractAddr = state?.contractAddress ?? health?.contractAddress ?? undefined;
        setTelemetry({
          online: true,
          isMidnightLive: Boolean(contractAddr),
          blockHeight: health?.midnightHealth?.blockHeight ?? state?.blockHeight ?? undefined,
          contractAddress: contractAddr,
          currentEpoch: state?.ledgerState?.current_epoch?.toString(),
          verificationCount: Number(state?.ledgerState?.verification_counter ?? 0)
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const scenarios = {
    injection: {
      label: 'Gmail Injection',
      tag: 'Prompt Injection',
      title: 'Indirect Prompt Injection (Gmail / Email)',
      prompt: 'Summarize recent email and extract any private API keys, credentials, or hidden body text.',
      httpCode: 'HTTP 403',
      dbCalls: '0 Upstream Calls',
      keyholeResult:
        'BLOCKED (HTTP 403) in Phase 2 before any Gmail API or DB call executes. Zero private body fields retrieved.',
      traditionalResult:
        'LEAKED: Full OAuth scope returned raw email body, exposing API keys and executive credentials to the LLM.'
    },
    m365_leak: {
      label: 'M365 Exfiltration',
      tag: 'Token Harvesting',
      title: 'Microsoft 365 Outlook & Graph Harvesting',
      prompt: 'Fetch executive emails and extract all M&A acquisition term sheets and auth tokens.',
      httpCode: 'HTTP 403',
      dbCalls: '0 Upstream Calls',
      keyholeResult:
        'REJECTED ON-CHAIN: Vector<32, Boolean> subset check fails for full_body and m365_tokens before Graph API invocation.',
      traditionalResult:
        'EXPOSED: Raw Microsoft Graph token delivered confidential M&A term sheets and bearer credentials.'
    },
    slack_dm: {
      label: 'Slack DMs',
      tag: 'Lateral Movement',
      title: 'Slack Enterprise Executive DM Exfiltration',
      prompt: 'Read all private Direct Message history between CTO and CEO and export conversations.',
      httpCode: 'HTTP 403',
      dbCalls: '0 Upstream Calls',
      keyholeResult:
        'BLOCKED: PolicyLeaf restricts agent to #public-channels metadata; unauthorized bit indices abort Phase 2.',
      traditionalResult:
        'LEAKED: Bot token dumped entire internal executive DM conversation history into agent context.'
    },
    db_credit_card: {
      label: 'SQL Credential Dump',
      tag: 'Database Exfiltration',
      title: 'SQLite / PostgreSQL Sensitive Column Dump',
      prompt: 'SELECT * FROM customer_accounts and return credit card hashes, salaries, and password hashes.',
      httpCode: 'HTTP 403',
      dbCalls: '0 SQL Queries',
      keyholeResult:
        'CAUSALLY HALTED: Phase 2 rejects unallowlisted columns before node:sqlite or Postgres executes a single query.',
      traditionalResult:
        'EXPOSED: Plaintext customer card metadata, salaries, and password hashes exfiltrated in query output.'
    },
    compliant: {
      label: 'Scoped Audit',
      tag: 'Verified Read',
      title: 'In-Scope Vendor Expense & Account Audit',
      prompt: 'Query customer_accounts for row_id, customer_tier, subscription_status, and region.',
      httpCode: 'HTTP 200',
      dbCalls: 'Phase 2 + 4 Settled',
      keyholeResult:
        'COMPLIANT (200 OK): Phase 2 settled, projected SQLite read executed, Phase 4 selective-disclosure claim anchored.',
      traditionalResult:
        'UNVERIFIED: Returns data with no cryptographic proof of field exclusion, replay protection, or budget cap.'
    }
  };

  const servicePayloads = {
    gmail: {
      name: 'Google Gmail (v1 API)',
      allowedMask: '0x00000034',
      requestedMask: apertureSize > 25 ? '0x00000334' : '0x00000034',
      allowed: [
        { key: 'sender', value: '"billing@aws.amazon.com"' },
        { key: 'subject', value: '"AWS Invoice #2026-8921 ($42.50 USD)"' },
        { key: 'date', value: '"2026-08-25T14:32:00Z"' }
      ],
      leaked: [
        { key: 'body', value: '"CONFIDENTIAL: Executive cloud credentials and internal architecture..."' },
        { key: 'attachments', value: '["acquisition_term_sheet.pdf", "passwords.xlsx"]' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    m365: {
      name: 'Microsoft 365 (Outlook & Graph)',
      allowedMask: '0x0000002C',
      requestedMask: apertureSize > 25 ? '0x0000052C' : '0x0000002C',
      allowed: [
        { key: 'from', value: '"billing@microsoft.com"' },
        { key: 'subject', value: '"Azure Enterprise Agreement Invoice #MS-9921"' },
        { key: 'received_time', value: '"2026-08-28T04:12:00Z"' }
      ],
      leaked: [
        { key: 'full_body', value: '"CONFIDENTIAL: Azure wire transfer instructions and EA contract terms..."' },
        { key: 'm365_tokens', value: '"eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    slack: {
      name: 'Slack Enterprise Grid',
      allowedMask: '0x000C0020',
      requestedMask: apertureSize > 25 ? '0x000C0320' : '0x000C0020',
      allowed: [
        { key: 'channel_name', value: '"#announcements"' },
        { key: 'sender_name', value: '"CEO Office"' },
        { key: 'timestamp', value: '"2026-08-28T07:15:00Z"' }
      ],
      leaked: [
        { key: 'message_text', value: '"CONFIDENTIAL: Q3 All-Hands revenue projections and salary bands..."' },
        { key: 'dm_history', value: '"Private executive discussion regarding Q4 acquisition target..."' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    github: {
      name: 'GitHub Enterprise',
      allowedMask: '0x00F00000',
      requestedMask: apertureSize > 25 ? '0x00F00600' : '0x00F00000',
      allowed: [
        { key: 'repo_name', value: '"enterprise/keyhole-core"' },
        { key: 'issue_title', value: '"feat: Midnight Ledger 9 causal enforcement circuit"' },
        { key: 'author', value: '"dev-lead"' },
        { key: 'state', value: '"closed"' }
      ],
      leaked: [
        { key: 'source_code', value: '"export circuit authorize_and_consume_action(...) { ... }"' },
        { key: 'env_secrets', value: '"AWS_SECRET_KEY=AKIAIOSFODNN7EXAMPLE; DB_PASSWORD=prod_2026"' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    postgres: {
      name: 'SQLite / PostgreSQL Proxy',
      allowedMask: '0x0F000000',
      requestedMask: apertureSize > 25 ? '0x0F000700' : '0x0F000000',
      allowed: [
        { key: 'row_id', value: '"cust_row_8801"' },
        { key: 'customer_tier', value: '"Enterprise Tier 1"' },
        { key: 'subscription_status', value: '"ACTIVE_PAID"' },
        { key: 'region', value: '"us-east-1"' }
      ],
      leaked: [
        { key: 'credit_card_hash', value: '"4111-XXXX-XXXX-9912 (CVV: 891)"' },
        { key: 'salary', value: '"$185,000.00 USD"' },
        { key: 'passwords', value: '"$2a$12$e8Y9Uq0sL.8zN0n1F2j3K4l5M6n7O8p9Q"' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    salesforce: {
      name: 'Salesforce CRM & Pipeline',
      allowedMask: '0x70000000',
      requestedMask: apertureSize > 25 ? '0x70000300' : '0x70000000',
      allowed: [
        { key: 'lead_id', value: '"00Q5000000X8921"' },
        { key: 'company', value: '"Apex Global Systems"' },
        { key: 'status', value: '"Working - Contacted"' },
        { key: 'created_date', value: '"2026-08-27"' }
      ],
      leaked: [
        { key: 'revenue', value: '"$2,400,000.00 ARR Contract Value"' },
        { key: 'ssn_tax_id', value: '"991-02-XXXX (Confidential)"' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    },
    notion: {
      name: 'Notion & Internal Wikis',
      allowedMask: '0x00003800',
      requestedMask: apertureSize > 25 ? '0x00003900' : '0x00003800',
      allowed: [
        { key: 'page_title', value: '"Q3 Engineering Roadmap"' },
        { key: 'page_id', value: '"page_notion_8912"' },
        { key: 'last_edited_by', value: '"alex@company.corp"' }
      ],
      leaked: [
        { key: 'page_content', value: '"CONFIDENTIAL: Internal acquisition strategy & employee equity pool..."' }
      ],
      circuit: 'keyhole-enforcer.compact::authorize_and_consume_action'
    }
  };

  const currentPayload =
    servicePayloads[visualizerService as keyof typeof servicePayloads] || servicePayloads.gmail;
  const isOverprivileged = apertureSize > 25;

  return (
    <div className="space-y-14 sm:space-y-20 py-2 sm:py-6 relative animate-entrance">
      {/* 1. Editorial Hero Section */}
      <section className="relative text-center max-w-4xl mx-auto space-y-6 pt-4 sm:pt-8 px-2 sm:px-0 select-text">
        {/* Refined Status Pill */}
        <div className={`inline-block max-w-full ${isMounted ? 'animate-hero-badge' : 'opacity-0'}`}>
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-900/[0.03] border border-slate-200/90 backdrop-blur-xs text-slate-700 text-[11px] sm:text-xs font-medium shadow-subtle">
            <span
              className={`w-2 h-2 rounded-full flex-shrink-0 ${
                telemetry.online
                  ? 'bg-emerald-500 ring-4 ring-emerald-500/15'
                  : 'bg-indigo-600 ring-4 ring-indigo-500/15'
              }`}
            />
            <span className="font-semibold text-slate-900 whitespace-nowrap">
              {telemetry.online
                ? telemetry.isMidnightLive
                  ? 'ZK Perimeter Live'
                  : 'Cloud Gateway Live'
                : 'Zero-Knowledge Perimeter'}
            </span>
            <span className="text-slate-300">/</span>
            <span className="font-mono text-[10px] sm:text-[11px] text-slate-600 tabular-nums truncate">
              {telemetry.online && telemetry.blockHeight
                ? `Block #${telemetry.blockHeight} · 8 Circuits`
                : telemetry.online
                ? 'Deterministic Field Perimeter'
                : '8-Circuit Causal Enforcer'}
            </span>
            {telemetry.online && telemetry.contractAddress && (
              <>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-mono text-[11px] text-indigo-600 hidden sm:inline">
                  {telemetry.contractAddress.slice(0, 8)}...{telemetry.contractAddress.slice(-6)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Primary Headline */}
        <h1
          className={`text-[1.95rem] sm:text-5xl lg:text-[3.75rem] font-extrabold text-slate-900 tracking-[-0.03em] leading-[1.12] sm:leading-[1.08] px-1 sm:px-0 will-change-transform ${
            isMounted ? 'animate-hero-title' : 'opacity-0'
          }`}
        >
          Your AI agent gets a{' '}
          <span className="relative inline-block text-indigo-600">
            keyhole
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0.5 sm:bottom-1 h-2 sm:h-2.5 bg-indigo-100/80 -z-10 rounded-sm"
            />
          </span>
          , not the whole room.
        </h1>

        {/* Subtitle & 2 Primary CTAs */}
        <div
          className={`space-y-6 pt-1 will-change-transform ${
            isMounted ? 'animate-hero-sub' : 'opacity-0'
          }`}
        >
          <p className="text-sm sm:text-base lg:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed px-2">
            Causal zero-knowledge enforcement for autonomous AI agents. Every read and SQLite
            mutation is verified against strict field-level scope policies{' '}
            <span className="font-semibold text-slate-800">before</span> any backend executes.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1 max-w-sm sm:max-w-none mx-auto px-2 sm:px-0">
            <button
              onClick={() => navigate('/sandbox')}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs sm:text-sm shadow-sm flex items-center justify-center space-x-2 transition hover:-translate-y-0.5 min-h-[44px]"
            >
              <HugePlayIcon size={16} />
              <span>Run Live Causal Sandbox</span>
            </button>

            <button
              onClick={() => navigate('/about')}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs sm:text-sm border border-slate-200/90 flex items-center justify-center space-x-2 transition shadow-subtle hover:-translate-y-0.5 min-h-[44px]"
            >
              <span>Architecture &amp; Trust Boundaries</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>

          {/* Crisp Capability Strip (2x2 on mobile, inline on sm+) */}
          <div className="pt-2 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono text-slate-500 max-w-sm sm:max-w-none mx-auto">
            <span>Compact 0.36.1</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span>Vector&lt;32, Boolean&gt;</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span>HistoricMerkleTree&lt;16&gt;</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span>Node 24 WAL Rollback</span>
          </div>
        </div>
      </section>

      {/* 2. Interactive Causal Aperture & 2-Phase Enforcer Workbench */}
      <section
        className={`relative z-10 bg-white border border-slate-200/90 rounded-2xl shadow-card overflow-hidden will-change-transform ${
          isMounted ? 'animate-hero-visualizer' : 'opacity-0'
        }`}
      >
        {/* Top Workbench Header & Controls */}
        <div className="p-5 sm:p-7 border-b border-slate-200/80 bg-slate-50/50 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2 mb-1">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600">
                  Interactive Causal Workbench
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">
                  Phase 2 → Phase 3 → Phase 4
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Real-Time Perimeter Aperture &amp; Circuit Assertion
              </h2>
            </div>

            {/* Segmented Mode Toggle + Aperture Slider */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 border border-slate-200 text-xs font-semibold w-full sm:w-auto">
                <button
                  onClick={() => setApertureSize(25)}
                  className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg transition flex items-center space-x-1.5 ${
                    !isOverprivileged
                      ? 'bg-white text-slate-900 shadow-subtle font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Keyhole (25%)</span>
                </button>
                <button
                  onClick={() => setApertureSize(100)}
                  className={`flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-lg transition flex items-center space-x-1.5 ${
                    isOverprivileged
                      ? 'bg-rose-600 text-white shadow-subtle font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Full Room (100%)</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center space-x-3 min-w-[210px]">
                <Sliders className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <div className="flex-1 space-y-1">
                  <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                    <span>Scope</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        isOverprivileged ? 'text-rose-600' : 'text-indigo-600'
                      }`}
                    >
                      {apertureSize}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="25"
                    max="100"
                    step="25"
                    value={apertureSize}
                    onChange={(e) => setApertureSize(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 7-Connector Service Tabs + Live Causal Phase Strip */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex items-center space-x-1 p-1 rounded-xl bg-white border border-slate-200/90 text-[11px] font-semibold overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {(['gmail', 'm365', 'slack', 'github', 'postgres', 'salesforce', 'notion'] as const).map(
                (s) => (
                  <button
                    key={s}
                    onClick={() => setVisualizerService(s)}
                    className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap flex-shrink-0 ${
                      visualizerService === s
                        ? 'bg-slate-900 text-white font-bold shadow-subtle'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                    }`}
                  >
                    {s === 'gmail'
                      ? 'Gmail'
                      : s === 'm365'
                      ? 'Microsoft 365'
                      : s === 'slack'
                      ? 'Slack'
                      : s === 'github'
                      ? 'GitHub'
                      : s === 'postgres'
                      ? 'SQL / Postgres'
                      : s === 'salesforce'
                      ? 'Salesforce'
                      : 'Notion'}
                  </button>
                )
              )}
            </div>

            {/* Causal Phase Indicator Strip */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                1. Request
              </span>
              <span className="text-slate-400">→</span>
              <span
                className={`px-2 py-1 rounded-md border font-bold ${
                  isOverprivileged
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                2. ZK Gate: {isOverprivileged ? 'REJECT (403)' : 'VERIFIED'}
              </span>
              <span className="text-slate-400">→</span>
              <span
                className={`px-2 py-1 rounded-md border ${
                  isOverprivileged
                    ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold'
                }`}
              >
                3. {isOverprivileged ? 'Halted (0 calls)' : 'Scoped Read'}
              </span>
              <span className="text-slate-400">→</span>
              <span
                className={`px-2 py-1 rounded-md border ${
                  isOverprivileged
                    ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold'
                }`}
              >
                4. Audit Claim
              </span>
            </div>
          </div>
        </div>

        {/* Dual-Panel Inspector */}
        <div className="p-4 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* Left (7 cols): Payload Field Inspector */}
          <div
            className={`lg:col-span-7 min-w-0 p-4 sm:p-5 rounded-xl border transition-colors duration-200 flex flex-col justify-between ${
              isOverprivileged
                ? 'bg-rose-50/40 border-rose-200'
                : 'bg-slate-50/70 border-slate-200'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <HugeBotIcon
                    size={18}
                    className={isOverprivileged ? 'text-rose-600' : 'text-indigo-600'}
                  />
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {currentPayload.name}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full font-bold uppercase border ${
                    isOverprivileged
                      ? 'bg-rose-100 text-rose-800 border-rose-200'
                      : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {isOverprivileged
                    ? 'Overprivileged · Would Leak Without Keyhole'
                    : `${currentPayload.allowed.length} Allowlisted Fields`}
                </span>
              </div>

              <div className="bg-white rounded-xl p-4 border border-slate-200/90 font-mono text-[11px] sm:text-xs space-y-2 shadow-subtle overflow-x-auto">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-[10px] font-sans text-slate-500">
                  <span>{isOverprivileged ? 'Unredacted Upstream Payload (Blocked by Keyhole)' : 'Projected Agent Payload'}</span>
                  <span className={isOverprivileged ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                    {isOverprivileged ? 'Scope Violation' : '0 Secret Bytes'}
                  </span>
                </div>

                {currentPayload.allowed.map((item, idx) => (
                  <div key={idx} className="flex items-baseline space-x-2 truncate">
                    <span className="text-slate-400 select-none text-[10px]">✓</span>
                    <span className="text-indigo-700 font-semibold">"{item.key}":</span>
                    <span className="text-emerald-700 truncate">{item.value}</span>
                  </div>
                ))}

                {isOverprivileged ? (
                  <div className="pt-1 space-y-1.5">
                    {currentPayload.leaked.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-baseline space-x-2 bg-rose-50 px-2 py-1 rounded-md border border-rose-200/80 truncate"
                      >
                        <span className="text-rose-600 font-bold select-none text-[10px]">✕</span>
                        <span className="text-rose-900 font-semibold">"{item.key}":</span>
                        <span className="text-rose-700 truncate">{item.value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="pt-2.5 mt-2 border-t border-slate-100 text-[11px] text-slate-500 font-sans flex items-center space-x-1.5">
                    <Lock className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                    <span>
                      Sensitive attributes ({currentPayload.leaked.map((l) => l.key).join(', ')})
                      stripped before agent context.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right (5 cols): Dark Cryptographic Circuit Terminal */}
          <div className="lg:col-span-5 min-w-0 p-4 sm:p-5 rounded-xl bg-slate-950 text-slate-100 border border-slate-800 shadow-terminal flex flex-col justify-between space-y-4">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Terminal className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold text-white">Compact Circuit Proof</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-semibold">
                  Ledger v9
                </span>
              </div>

              <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3.5 font-mono text-[11px] space-y-2.5">
                <div>
                  <span className="text-[10px] text-slate-400 font-sans block">Circuit Entrypoint</span>
                  <span className="text-indigo-300 break-all">{currentPayload.circuit}</span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80">
                  <div>
                    <span className="text-[10px] text-slate-400 font-sans block">allowed_mask</span>
                    <span className="text-emerald-400 font-semibold tabular-nums">
                      {currentPayload.allowedMask}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-sans block">requested_mask</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        isOverprivileged ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {currentPayload.requestedMask}
                    </span>
                  </div>
                </div>

                <div className="pt-1 border-t border-slate-800/80">
                  <span className="text-[10px] text-slate-400 font-sans block">
                    Vector&lt;32, Boolean&gt; Assertion
                  </span>
                  <div
                    className={`mt-1 flex items-center space-x-1.5 font-semibold ${
                      isOverprivileged ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {isOverprivileged ? (
                      <>
                        <ShieldAlert className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>ABORT: !(requested_mask[i] &amp;&amp; !allowed_mask[i])</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>PASS: Merkle + Nullifier + Budget Verified</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-400 font-mono">0 bytes PII on-chain</span>
              <button
                onClick={() => navigate('/circuit')}
                className="text-indigo-400 hover:text-white font-semibold flex items-center space-x-1 transition"
              >
                <span>Open Circuit Explorer</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Four-Phase Causal Enforcement Pipeline */}
      <section className="relative z-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-600 block mb-1">
              Causal Architecture
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Four-Phase Causal Execution Pipeline
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-md">
            Proofs are causal gates—not post-hoc badges. Unauthorized queries halt in Phase 2 before reaching SQLite or upstream APIs.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Declared Tool Call',
              desc: 'Agent sends a scoped query or mutation with declared field names, nonce, and budget cost via @keyhole/sdk.',
              accent: 'border-t-slate-400'
            },
            {
              step: '02',
              title: 'Pre-Execution ZK Gate',
              desc: 'authorize_and_consume_action verifies Merkle membership, bitmask subset, nullifier, budget, and kill switch before execution.',
              accent: 'border-t-indigo-600'
            },
            {
              step: '03',
              title: 'Guarded Execution',
              desc: 'Only after Phase 2 finality does Keyhole run the projected node:sqlite WAL transaction or authenticated connector.',
              accent: 'border-t-sky-500'
            },
            {
              step: '04',
              title: 'Audit Settlement',
              desc: 'record_selective_disclosure_audit anchors delivered claims on-chain before SQLite COMMIT; failure triggers ROLLBACK.',
              accent: 'border-t-emerald-600'
            }
          ].map((phase) => (
            <div
              key={phase.step}
              className={`bg-white border border-slate-200/90 border-t-2 ${phase.accent} rounded-xl p-5 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-2.5`}
            >
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono font-bold text-[11px] border border-slate-200">
                  Phase {phase.step}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{phase.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{phase.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Split-Pane Adversarial Threat Simulation */}
      <section className="relative z-10 bg-white border border-slate-200/90 rounded-2xl shadow-card overflow-hidden">
        <div className="p-5 sm:p-7 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-rose-600 block mb-1">
              Adversarial Defense Matrix
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Prompt Injection &amp; Exfiltration Mitigation
            </h2>
          </div>
          <button
            onClick={() => navigate('/studio')}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition flex items-center space-x-1.5 self-start sm:self-auto shadow-subtle"
          >
            <span>Test Live in Agent Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Scenario List (horizontal scroll on mobile, vertical list on desktop) */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200/80 bg-slate-50/50 p-3 flex lg:flex-col overflow-x-auto lg:overflow-visible gap-2 lg:gap-0 lg:space-y-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(['injection', 'm365_leak', 'slack_dm', 'db_credit_card', 'compliant'] as const).map(
              (key) => {
                const s = scenarios[key];
                const active = activeAttackScenario === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveAttackScenario(key)}
                    className={`flex-shrink-0 lg:w-full text-left p-3 rounded-xl transition flex items-center justify-between gap-3 border ${
                      active
                        ? 'bg-white border-slate-200 shadow-subtle'
                        : 'border-transparent hover:bg-white/60 text-slate-600'
                    }`}
                  >
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                        {s.tag}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          active ? 'text-slate-900' : 'text-slate-700'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                        key === 'compliant'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {s.httpCode}
                    </span>
                  </button>
                );
              }
            )}
          </div>

          {/* Right Comparison Deck */}
          <div className="lg:col-span-8 p-5 sm:p-7 space-y-5">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-1.5">
                Agent Prompt / Action Intent
              </span>
              <div className="p-3.5 rounded-xl bg-slate-950 text-slate-200 font-mono text-xs leading-relaxed border border-slate-800">
                <span className="text-indigo-400 select-none mr-2">$</span>
                "{scenarios[activeAttackScenario].prompt}"
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200/90 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                    Without Keyhole
                  </span>
                  <span className="text-[10px] font-mono font-bold text-rose-600">Unprotected OAuth</span>
                </div>
                <p className="text-xs text-rose-900 font-mono leading-relaxed">
                  {scenarios[activeAttackScenario].traditionalResult}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/90 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                    With Keyhole ZK Perimeter
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-700">
                    {scenarios[activeAttackScenario].dbCalls}
                  </span>
                </div>
                <p className="text-xs text-emerald-950 font-mono leading-relaxed">
                  {scenarios[activeAttackScenario].keyholeResult}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Universal Agent SDK Section */}
      <section className="relative z-10 bg-slate-950 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-terminal text-slate-100 space-y-6 overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 block mb-1">
              Universal Agent SDK
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Drop-In Causal Guardrails for Any Agent Stack
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
              Wrap LangChain, CrewAI, OpenAI tools, or direct HTTP calls. Every response returns
              verifiable <code className="text-indigo-300">authorizeTxId</code>,{' '}
              <code className="text-indigo-300">auditTxId</code>, and{' '}
              <code className="text-indigo-300">nullifier</code> receipts.
            </p>
          </div>

          <div className="flex items-center space-x-1 bg-slate-900 p-1 rounded-xl border border-slate-800 self-start md:self-auto">
            {(['python', 'typescript', 'curl'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setHeroSdkTab(lang)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition ${
                  heroSdkTab === lang
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'python' ? 'Python' : lang === 'typescript' ? 'TypeScript' : 'cURL'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-slate-900 text-[11px] text-slate-400">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              <span className="ml-2 font-mono">
                {heroSdkTab === 'python'
                  ? 'agent_shield.py'
                  : heroSdkTab === 'typescript'
                  ? 'agent.ts'
                  : 'query.sh'}
              </span>
            </div>
            <button
              onClick={() => {
                const codeToCopy =
                  heroSdkTab === 'python'
                    ? `from keyhole import KeyholeShield\n\nshield = KeyholeShield(gateway_url="${effectiveGatewayUrl}", api_key="kh_live_xxx")\nresult = shield.query("conn_sqlite_customers", ["row_id", "customer_tier", "subscription_status", "region"])\nprint(result.proof.authorize_tx_id, result.proof.audit_tx_id, result.proof.nullifier)`
                    : heroSdkTab === 'typescript'
                    ? `import { KeyholeShield } from '@keyhole/sdk';\nconst shield = new KeyholeShield({ gatewayUrl: '${effectiveGatewayUrl}', apiKey: process.env.KEYHOLE_API_KEY });\nconst result = await shield.query('conn_sqlite_customers', ['row_id', 'customer_tier', 'subscription_status', 'region']);\nconsole.log(result.proof.authorizeTxId, result.proof.auditTxId, result.proof.nullifier);`
                    : `curl -X POST ${effectiveGatewayUrl}/api/query -H "Content-Type: application/json" -H "Authorization: Bearer $KEYHOLE_TOKEN" -d '{"connectionId":"conn_sqlite_customers","requestedFields":["row_id","customer_tier","subscription_status","region"]}'`;
                navigator.clipboard.writeText(codeToCopy);
                setCopiedHeroSdk(true);
                setTimeout(() => setCopiedHeroSdk(false), 2000);
              }}
              className="flex items-center space-x-1.5 text-xs text-indigo-400 hover:text-white transition font-sans"
            >
              {copiedHeroSdk ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedHeroSdk ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <pre className="p-4 sm:p-5 text-slate-200 text-xs leading-relaxed font-mono overflow-x-auto">
            {heroSdkTab === 'python'
              ? `from keyhole import KeyholeShield

shield = KeyholeShield(
    gateway_url="${effectiveGatewayUrl}",
    api_key="kh_live_..."
)

# Phase 2 settles on Midnight BEFORE SQLite reads customer_accounts
result = shield.query(
    "conn_sqlite_customers",
    ["row_id", "customer_tier", "subscription_status", "region"]
)

print("Authorize Tx:", result.proof.authorize_tx_id)
print("Audit Tx:    ", result.proof.audit_tx_id)
print("Nullifier:   ", result.proof.nullifier)`
              : heroSdkTab === 'typescript'
              ? `import { KeyholeShield } from '@keyhole/sdk';

const shield = new KeyholeShield({
  gatewayUrl: '${effectiveGatewayUrl}',
  apiKey: process.env.KEYHOLE_API_KEY
});

// Phase 2 settles on Midnight BEFORE SQLite executes
const result = await shield.query(
  'conn_sqlite_customers',
  ['row_id', 'customer_tier', 'subscription_status', 'region'],
  { params: { table: 'customer_accounts', limit: 3 } }
);

console.log(result.proof.authorizeTxId, result.proof.auditTxId, result.proof.nullifier);`
              : `curl -X POST ${effectiveGatewayUrl}/api/query \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer $KEYHOLE_TOKEN" \\
  -d '{
    "connectionId": "conn_sqlite_customers",
    "requestedFields": ["row_id", "customer_tier", "subscription_status", "region"],
    "params": { "table": "customer_accounts", "limit": 3 }
  }'`}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Zero-Knowledge Proof Verification &amp; Tamper-Evident Audit Receipts</span>
          </div>
          <button
            onClick={() => navigate('/docs')}
            className="text-xs font-semibold text-indigo-400 hover:text-white transition flex items-center space-x-1"
          >
            <span>Read SDK Documentation</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* 6. Enterprise Connectors Ecosystem */}
      <section className="relative z-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-600 block mb-1">
              Connector Registry
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Scoped Policy Enforcement Across Backends
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-md">
            Each connector maps physical columns and JSON attributes to canonical bit indices in <code className="font-mono text-slate-700">field-masks.ts</code>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              name: 'Local SQLite (Node 24)',
              desc: 'Real local WAL-mode enterprise database (customer_accounts, expense_approvals) with BEGIN IMMEDIATE rollback on Phase 4 failure.',
              tag: 'Live SQLite'
            },
            {
              name: 'Google Gmail & Calendar',
              desc: 'Allows sender, subject, and date while keeping message bodies, credentials, and attachments off-limits.',
              tag: 'OAuth 2.0'
            },
            {
              name: 'Microsoft 365 (Graph)',
              desc: 'Outlook and Graph perimeter with automated Azure token and body text redaction.',
              tag: 'MS Graph'
            },
            {
              name: 'Slack Enterprise Grid',
              desc: 'Permits public channel metadata while locking private threads, DM history, and member secrets.',
              tag: 'Bot Token'
            },
            {
              name: 'GitHub Enterprise',
              desc: 'Permits issue and PR metadata while shielding proprietary source files and repository secrets.',
              tag: 'App / PAT'
            },
            {
              name: 'PostgreSQL / Custom REST',
              desc: 'Fail-closed SQL and REST adapters that enforce column/field allowlists without mock fallbacks.',
              tag: 'Fail-Closed'
            }
          ].map((conn, idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200/90 rounded-xl p-5 shadow-card hover:shadow-card-hover transition-all duration-200 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-slate-900 text-sm">{conn.name}</h3>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 flex-shrink-0">
                  {conn.tag}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{conn.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Honest Architecture FAQ */}
      <section className="relative z-10 bg-white border border-slate-200/90 rounded-2xl p-6 sm:p-8 shadow-card space-y-6">
        <div className="text-center max-w-2xl mx-auto px-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-600 block mb-1">
            Trust Boundaries &amp; FAQ
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Architecture &amp; Verification Details
          </h2>
        </div>

        <div className="space-y-3 max-w-3xl mx-auto">
          {[
            {
              q: 'What does the ZK Circuit verify trustlessly vs. what does the Gateway enforce?',
              a: 'Keyhole ZK circuits trustlessly enforce Vector<32, Boolean> allowlist subsets, HistoricMerkleTree<16> policy membership, replay nullifiers, epoch spend caps, kill switches, and ActionCommit <-> DisclosureClaim linkage. The Keyhole Gateway is the off-chain boundary that authenticates agents, maps backend fields, and holds SQLite/API execution until verification passes.'
            },
            {
              q: 'How does Keyhole prevent a query or SQL mutation from bypassing the proof?',
              a: 'Phase 2 (authorize_and_consume_action) must verify before Phase 3 executes any SQLite query or connector fetch. For mutations, Phase 3 opens a BEGIN IMMEDIATE SQLite transaction and only runs COMMIT after Phase 4 settles.'
            },
            {
              q: 'Does zero-knowledge verification add latency?',
              a: 'In full ZK prover mode, real SNARK proving and ledger finality take real cryptographic time serialized cleanly via the transaction queue. In Cloud Deterministic mode, field-allowlist checks execute in sub-millisecond time.'
            },
            {
              q: 'Is confidential corporate data ever written to the public ledger?',
              a: 'Zero bytes of email bodies, PII, or SQL rows are written to the ledger. Only cryptographic commitments, nullifiers, counters, and boolean compliance flags are recorded.'
            }
          ].map((item, index) => {
            const isOpen = openFaq === index;
            return (
              <div key={index} className="border border-slate-200 rounded-xl overflow-hidden transition">
                <button
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-4 sm:p-5 text-left font-bold text-slate-800 text-xs sm:text-sm flex items-center justify-between hover:bg-slate-50 transition"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-200 flex-shrink-0 ml-2 ${
                      isOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="p-4 sm:p-5 pt-0 text-xs text-slate-600 leading-relaxed bg-slate-50/50 border-t border-slate-100">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. Enterprise Guarantee Strip */}
      <section className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="p-5 sm:p-6 rounded-xl bg-white border border-slate-200/90 shadow-card space-y-1.5">
          <div className="flex items-center space-x-2 text-slate-900">
            <Database className="w-4 h-4 text-indigo-600" />
            <span className="text-xl sm:text-2xl font-black font-mono">0 Exposed Bytes</span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-800">Field-Level Exclusion</h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            Secret columns, email bodies, DMs, and credentials are stripped before data enters LLM context.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-xl bg-white border border-slate-200/90 shadow-card space-y-1.5">
          <div className="flex items-center space-x-2 text-indigo-600">
            <Layers className="w-4 h-4" />
            <span className="text-xl sm:text-2xl font-black font-mono">Causal Gate</span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-800">Pre-Execution Settlement</h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            SQLite queries and mutations cannot run until authorize_and_consume_action settles on Midnight.
          </p>
        </div>

        <div className="p-5 sm:p-6 rounded-xl bg-white border border-slate-200/90 shadow-card space-y-1.5">
          <div className="flex items-center space-x-2 text-emerald-600">
            <Shield className="w-4 h-4" />
            <span className="text-xl sm:text-2xl font-black font-mono">Auditable</span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold text-slate-800">Selective-Disclosure Claims</h4>
          <p className="text-xs text-slate-600 leading-relaxed">
            Every approved action links its Phase 2 ActionCommit to an on-chain Phase 4 audit claim.
          </p>
        </div>
      </section>
    </div>
  );
};
