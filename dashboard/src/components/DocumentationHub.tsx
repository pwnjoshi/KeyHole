import React, { useState } from 'react';
import { 
  Zap, 
  Layers, 
  Cpu, 
  Copy, 
  Check, 
  ChevronRight, 
  Flame, 
  Award, 
  HelpCircle, 
  Code2, 
  Server 
} from 'lucide-react';
import { HugeBotIcon, HugeShieldIcon, HugeCpuIcon } from './HugeIcons.tsx';

export const DocumentationHub: React.FC = () => {
  const [activeSection, setActiveSection] = useState('quickstart');
  const [copiedSnippet, setCopiedSnippet] = useState<string | null>(null);
  const [sdkTab, setSdkTab] = useState<'python' | 'typescript' | 'curl'>('python');

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:4000';
  const effectiveGatewayUrl = currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1') ? 'http://127.0.0.1:4000' : currentOrigin;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippet(id);
    setTimeout(() => setCopiedSnippet(null), 2000);
  };

  const navSections = [
    { id: 'quickstart', label: '1. Quickstart (60s)', icon: Zap },
    { id: 'architecture', label: '2. Zero-Trust Architecture', icon: Server },
    { id: 'sdk', label: '3. Universal SDK Reference', icon: Code2 },
    { id: 'connectors', label: '4. Enterprise Connectors', icon: Layers },
    { id: 'canary', label: '5. Canary Trap Defense', icon: Flame },
    { id: 'midnight', label: '6. Midnight ZK Contract', icon: Cpu },
    { id: 'compliance', label: '7. SOC 2 & Compliance', icon: Award },
    { id: 'faq', label: '8. Frequently Asked Questions', icon: HelpCircle },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 animate-entrance space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex items-center space-x-2.5">
            <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 font-mono text-[10px] font-bold uppercase tracking-wider border border-indigo-500/30">
              Official Keyhole Documentation
            </span>
            <span className="text-[10px] font-mono text-slate-400">v2.0.0 · Compact &gt;= 0.28.0 / Ledger 9</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Keyhole Developer &amp; Architecture Guide
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Everything you need to deploy, integrate, and verify zero-knowledge privacy perimeters for autonomous AI agents.
          </p>
        </div>
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-indigo-600/10 to-transparent pointer-events-none" />
      </div>

      {/* Main Documentation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Sticky Sidebar Nav */}
        <div className="lg:col-span-3 sticky top-20 space-y-2 bg-white p-4 rounded-2xl border border-slate-200 shadow-card">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-3 py-1">
            Table of Contents
          </div>
          <nav className="space-y-1">
            {navSections.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  onClick={() => {
                    setActiveSection(sec.id);
                    document.getElementById(sec.id)?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition text-left ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-900 font-bold border border-indigo-200'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <span className="truncate">{sec.label}</span>
                  </div>
                  <ChevronRight className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-300'}`} />
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Content Sections */}
        <div className="lg:col-span-9 space-y-12">

          {/* Section 1: Quickstart */}
          <section id="quickstart" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">1. Quickstart Guide (Under 60 Seconds)</h2>
                <p className="text-xs text-slate-500">Universal 1-line drop-in for LangChain, CrewAI, AutoGen, or OpenAI</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Keyhole operates as a <strong>Zero-Trust Autonomous Proxy</strong> between your AI agents and enterprise APIs. You do not need to rewrite your agent prompts or hardcode scope logic in your code.
              </p>

              {/* Language Switcher Tabs */}
              <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
                <button
                  onClick={() => setSdkTab('python')}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition ${
                    sdkTab === 'python' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Python (CrewAI / LangChain)
                </button>
                <button
                  onClick={() => setSdkTab('typescript')}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition ${
                    sdkTab === 'typescript' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  TypeScript (OpenAI / Vercel)
                </button>
                <button
                  onClick={() => setSdkTab('curl')}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold transition ${
                    sdkTab === 'curl' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  REST / cURL
                </button>
              </div>

              {/* Code Snippet Box */}
              <div className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs relative overflow-x-auto shadow-inner">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-3 text-[11px] text-slate-400">
                  <span>{sdkTab === 'python' ? 'python · agent_shield.py' : sdkTab === 'typescript' ? 'typescript · agent.ts' : 'shell · terminal'}</span>
                  <button
                    onClick={() => handleCopy(
                      sdkTab === 'python' ? `from keyhole import KeyholeShield
from crewai import Agent

# 1. Initialize client with Keyhole Gateway
shield = KeyholeShield(gateway_url="${effectiveGatewayUrl}", api_key="kh_live_xxx")

# 2. Attach scoped tools to agent
agent = Agent(
    role="Finance Audit Agent",
    goal="Extract receipt metadata while shielding bodies and credentials",
    tools=shield.get_tools(["gmail", "m365", "slack", "github", "postgres"]),
    verbose=True
)

# 3. Execute with verifiable Midnight ZK proof
result = agent.execute("Scan recent vendor invoices.")
print("Verified Data:", result.data)
print("Midnight ZK Proof Tx:", result.proof.midnight_tx_id)`
                      : sdkTab === 'typescript' ? `import { KeyholeShield } from '@keyhole/sdk';
import OpenAI from 'openai';

const openai = new OpenAI();
const shield = new KeyholeShield({ gatewayUrl: '${effectiveGatewayUrl}', apiKey: process.env.KEYHOLE_API_KEY });
const tools = await shield.getTools();

const response = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Scan recent vendor invoices and candidate emails' }],
  tools
});`
                      : `curl -X POST ${effectiveGatewayUrl}/api/agent/run \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer kh_live_xxx" \\
  -d '{"connectionId": "auto", "prompt": "Scan recent vendor invoices"}'`,
                      sdkTab
                    )}
                    className="flex items-center space-x-1 hover:text-white transition"
                  >
                    {copiedSnippet === sdkTab ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSnippet === sdkTab ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="leading-relaxed font-mono">
{sdkTab === 'python' ? `# Install: pip install keyhole-shield crewai langchain
from keyhole import KeyholeShield
from crewai import Agent

# 1. Initialize client with Keyhole Gateway
shield = KeyholeShield(
    gateway_url="${effectiveGatewayUrl}",
    api_key="kh_live_your_api_key"
)

# 2. Attach scoped tools to agent
agent = Agent(
    role="Finance Audit Agent",
    goal="Extract receipt metadata while shielding bodies and credentials",
    tools=shield.get_tools(["gmail", "m365", "slack", "github", "postgres"]),
    verbose=True
)

# 3. Execute with verifiable Midnight ZK proof
result = agent.execute("Scan recent vendor invoices.")
print("Verified Data:", result.data)
print("Midnight ZK Proof Tx:", result.proof.midnight_tx_id)`
: sdkTab === 'typescript' ? `// Install: npm install @keyhole/sdk openai
import { KeyholeShield } from '@keyhole/sdk';
import OpenAI from 'openai';

const openai = new OpenAI();

// 1. Initialize Keyhole Shield client
const shield = new KeyholeShield({
  gatewayUrl: '${effectiveGatewayUrl}',
  apiKey: process.env.KEYHOLE_API_KEY
});

// 2. Discover active scoped tools from Keyhole Gateway
const tools = await shield.getTools();

// 3. Dispatch agent call with field-level boundary enforcement
const response = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [{ role: 'user', content: 'Scan recent vendor invoices and applicant emails' }],
  tools
});`
: `# Keyhole Zero-Trust Gateway Direct Query
curl -X POST ${effectiveGatewayUrl}/api/agent/run \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer kh_live_your_api_key" \\
  -d '{
    "connectionId": "auto",
    "prompt": "Scan recent vendor invoices and return sender, subject, and date."
  }'`}
                </pre>
              </div>
            </div>
          </section>

          {/* Section 2: Zero-Trust Architecture */}
          <section id="architecture" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">2. Zero-Trust Security Pipeline</h2>
                <p className="text-xs text-slate-500">How Keyhole intercepts prompts, redacts server-side, and proves compliance</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Unlike client-side sanitizers that rely on prompt engineering, Keyhole v2 enforces a <strong>causal on-chain perimeter</strong> in 4 distinct phases:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">1</span>
                    <h4 className="font-bold text-slate-900 text-xs">Auth &amp; Field Canonicalization</h4>
                  </div>
                  <p className="text-xs text-slate-600">
                    Validates JWT / API keys and maps connector-scoped fields to <code className="text-indigo-600 font-bold">Vector&lt;32, Boolean&gt;</code>. Unknown fields or canary traps fail closed with <strong>HTTP 403 / 423</strong> before proof generation.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">2</span>
                    <h4 className="font-bold text-slate-900 text-xs">Pre-Execution Midnight ZK Gate</h4>
                  </div>
                  <p className="text-xs text-slate-600">
                    The gateway proves and settles <code className="text-indigo-600 font-bold">authorize_and_consume_action</code> on Midnight before any backend call, checking <code className="text-indigo-600 font-bold">!(requested_mask[i] &amp;&amp; !allowed_mask[i])</code>, Merkle policy membership, replay nullifiers, epoch budgets, and kill-switch state.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">3</span>
                    <h4 className="font-bold text-slate-900 text-xs">Guarded Upstream Execution</h4>
                  </div>
                  <p className="text-xs text-slate-600">
                    Only after Phase 2 finality, executes projected queries or <code className="text-indigo-600 font-bold">node:sqlite</code> WAL <code className="text-indigo-600 font-bold">BEGIN IMMEDIATE</code> transactions and strips unpermitted keys off-chain before computing upstream hashes.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">4</span>
                    <h4 className="font-bold text-slate-900 text-xs">Selective-Disclosure Audit Settlement</h4>
                  </div>
                  <p className="text-xs text-slate-600">
                    Settles <code className="text-indigo-600 font-bold">record_selective_disclosure_audit</code> on Midnight linking <code className="text-indigo-600 font-bold">pending_actions</code> &amp; <code className="text-indigo-600 font-bold">disclosure_claims</code>, then commits SQLite (<code className="text-indigo-600 font-bold">COMMIT</code>) or rolls back (<code className="text-indigo-600 font-bold">ROLLBACK</code>) on failure.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Universal SDK Reference */}
          <section id="sdk" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">3. Universal SDK Reference (Python &amp; TypeScript)</h2>
                <p className="text-xs text-slate-500">API methods, parameters, and auto-intent routing configuration</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <h3 className="font-bold text-slate-900 text-sm">KeyholeShield Class</h3>
              <p>The universal client library handles authentication, connection pooling, and tool wrapping.</p>

              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[11px] text-slate-700">
                    <tr>
                      <th className="p-3">Method</th>
                      <th className="p-3">Parameters</th>
                      <th className="p-3">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">KeyholeShield(config)</td>
                      <td className="p-3 text-slate-500">gateway_url, api_key</td>
                      <td className="p-3 font-sans text-slate-700">Initializes the gateway client session (defaults to <code className="font-mono">http://127.0.0.1:4000</code>).</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">getTools / get_tools</td>
                      <td className="p-3 text-slate-500">connectors?: string[]</td>
                      <td className="p-3 font-sans text-slate-700">Returns OpenAI / CrewAI / LangChain compatible shielded tool schemas.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">query(...)</td>
                      <td className="p-3 text-slate-500">connectionId, requestedFields, options?</td>
                      <td className="p-3 font-sans text-slate-700">Structured read via <code className="font-mono">POST /api/query</code> with Phase 2+4 Midnight proof settlement.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">mutate(...)</td>
                      <td className="p-3 text-slate-500">connectionId, operation, payload, requestedFields?</td>
                      <td className="p-3 font-sans text-slate-700">Transactional state mutation via <code className="font-mono">POST /api/mutate</code> wrapped in Midnight causal settlement.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">executeQuery / execute_query</td>
                      <td className="p-3 text-slate-500">prompt, connectionId?, options?</td>
                      <td className="p-3 font-sans text-slate-700">Dispatches natural-language or structured agent execution via <code className="font-mono">POST /api/agent/run</code>.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-indigo-600">verifyDisclosure / verify_disclosure</td>
                      <td className="p-3 text-slate-500">nullifier, complianceTag, redactedPayloadHash</td>
                      <td className="p-3 font-sans text-slate-700">Verifies a Phase 4 selective-disclosure claim on-chain via <code className="font-mono">POST /api/audit/verify-disclosure</code>.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Section 4: Enterprise Connectors */}
          <section id="connectors" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">4. Enterprise Connectors &amp; Nango Integration</h2>
                <p className="text-xs text-slate-500">1-Click OAuth, Service Accounts, and local WAL SQLite for 9 connectors</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Keyhole supports <strong>9 enterprise connectors</strong> plus the built-in <code className="font-mono text-indigo-600">node:sqlite</code> WAL backend, with Managed OAuth (Nango), Google Service Account delegation, or explicit Sandbox mode:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">📧 Google Workspace (Gmail &amp; GCal)</span>
                  <p className="text-[11px] text-slate-500">Filters invoices, receipts, and scheduling conflicts. Masks bodies, attachments, and passwords.</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">💼 Microsoft 365 (Outlook &amp; Graph)</span>
                  <p className="text-[11px] text-slate-500">Audits enterprise cloud billing while stripping full email bodies and bearer tokens.</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">💬 Slack Enterprise Grid</span>
                  <p className="text-[11px] text-slate-500">Allows public announcement digests while quarantining executive DMs and private threads.</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">🐙 GitHub &amp; GitLab</span>
                  <p className="text-[11px] text-slate-500">Triages issue titles, PR authors, and states. Redacts source code blobs and SSH private keys.</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">🐘 PostgreSQL Database Proxy</span>
                  <p className="text-[11px] text-slate-500">Permits subscription tiers and metadata while stripping credit card hashes and employee salaries.</p>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <span className="font-bold text-slate-900 text-xs block">☁️ Salesforce CRM</span>
                  <p className="text-[11px] text-slate-500">Allows lead pipeline tracking while masking confidential contract valuations and Tax IDs.</p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 5: Canary Trap Defense */}
          <section id="canary" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">5. Active Canary Honeypot Defense</h2>
                <p className="text-xs text-slate-500">Synthetic variable injection and automated session quarantine</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                When an adversarial prompt injection attempts to probe or exfiltrate sensitive data, Keyhole's <strong>Canary Engine</strong> activates:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Keyhole registers synthetic canary honeypot parameters into the pre-fetch schema.</li>
                <li>If the prompt or tool invocation references these honeypot fields, the request is flagged as an unauthorized exfiltration attempt.</li>
                <li>Keyhole returns <strong>HTTP 423 Locked</strong> and suspends the agent's query session at the gateway.</li>
              </ul>
            </div>
          </section>

          {/* Section 6: Midnight ZK Contract */}
          <section id="midnight" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">6. Midnight ZK Contract (<code className="font-mono text-base">keyhole-enforcer.compact</code>)</h2>
                <p className="text-xs text-slate-500">Ledger 9 multi-circuit enforcement, Merkle policies, nullifiers, and budgets</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Keyhole compiles a unified Compact contract (<code className="font-mono text-indigo-600">contracts/keyhole-enforcer.compact</code>) targeting Midnight Ledger 9 and <code className="font-mono text-indigo-600">midnight-proof-server</code>:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Per-Bit Subset Enforcement:</strong> Checks <code className="font-mono text-indigo-600">!(requested_mask[i] &amp;&amp; !allowed_mask[i])</code> over <code className="font-mono text-indigo-600">Vector&lt;32, Boolean&gt;</code> for every connector bit index <code className="font-mono">0..31</code>.</li>
                <li><strong>Merkle Policy Membership:</strong> Verifies each <code className="font-mono text-indigo-600">PolicyLeaf</code> against the on-chain <code className="font-mono text-indigo-600">HistoricMerkleTree&lt;16, Bytes&lt;32&gt;&gt;</code> root (<code className="font-mono">policy_tree</code>).</li>
                <li><strong>Replay &amp; Budget Guards:</strong> Consumes single-use <code className="font-mono text-indigo-600">used_nullifiers</code> and enforces epoch-scoped cumulative spend caps in <code className="font-mono text-indigo-600">agent_epoch_spend</code>.</li>
                <li><strong>Admin Governance:</strong> Supports emergency <code className="font-mono text-indigo-600">global_kill_switch</code>, policy/agent revocation, and epoch advancement gated by <code className="font-mono text-indigo-600">admin_commitment</code>.</li>
              </ul>
            </div>
          </section>

          {/* Section 7: SOC 2 & Compliance */}
          <section id="compliance" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">7. SOC 2 &amp; Selective-Disclosure Compliance</h2>
                <p className="text-xs text-slate-500">Verifiable audit claims and non-disclosure compliance certificates</p>
              </div>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
              <p>
                Every compliant query or mutation settles a Phase 4 <code className="font-mono text-indigo-600">record_selective_disclosure_audit</code> transaction linking the Phase 2 <code className="font-mono">pending_actions</code> commitment to public <code className="font-mono">disclosure_claims</code> without publishing raw payloads on-chain.
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong>Independent Claim Verification:</strong> Auditors verify <code className="font-mono">(nullifier, complianceTag, redactedPayloadHash)</code> against the live Midnight Indexer via <code className="font-mono text-indigo-600">POST /api/audit/verify-disclosure</code>.</li>
                <li><strong>Exportable Attestations:</strong> <code className="font-mono text-indigo-600">GET /api/compliance/certificate</code> aggregates policy Merkle roots and settled on-chain commitments for SOC 2 Type II, HIPAA § 164.312, GDPR Art. 25, and ISO/IEC 27001 reporting.</li>
              </ul>
            </div>
          </section>

          {/* Section 8: Frequently Asked Questions (FAQ) */}
          <section id="faq" className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-card space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-slate-100">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">8. Frequently Asked Questions (FAQ)</h2>
                <p className="text-xs text-slate-500">Common developer and enterprise questions</p>
              </div>
            </div>

            <div className="space-y-4 divide-y divide-slate-100">
              <div className="pt-4 space-y-1.5">
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm">Q: How does Keyhole choose which policy to apply?</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Keyhole features <strong>Smart Intent Auto-Routing</strong>. When an agent queries in plain English, Keyhole analyzes the prompt and binds the query to the minimum necessary least-privilege policy (e.g. AWS bills &rarr; Expense Auditor, Interviews &rarr; Candidate Screener).
                </p>
              </div>

              <div className="pt-4 space-y-1.5">
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm">Q: What if our agent genuinely needs to read an invoice number from the email body?</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  You have two options: (1) Use Keyhole's <strong>Structured Entity Extraction</strong>, which extracts only safe fields like <code className="text-indigo-600 font-bold">extracted_invoice_total</code> without leaking the raw body, or (2) Enable the <code className="text-indigo-600 font-bold">body</code> field in the Policy Console while leaving Keyhole's server-side PII Masker enabled.
                </p>
              </div>

              <div className="pt-4 space-y-1.5">
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm">Q: Does Keyhole store our company's emails or passwords on the blockchain?</h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  <strong>Never.</strong> Only cryptographic zero-knowledge proofs and state commitment hashes are anchored to the Midnight blockchain. Your raw emails and enterprise data never touch the public network.
                </p>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
};
