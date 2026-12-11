# Keyhole v2

> "Your AI agent gets a keyhole, not the whole room — and Midnight enforces it before the room ever opens."

[![Midnight Network](https://img.shields.io/badge/Midnight-Ledger_9_Devnet_(undeployed)-4f46e5?style=flat-square)](https://midnight.network)
[![Node.js](https://img.shields.io/badge/Node.js-24_LTS_(node:sqlite)-339933?style=flat-square)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-Apache_2.0-blue?style=flat-square)](LICENSE)

Keyhole is a **causal Zero-Knowledge security perimeter** for autonomous AI agents built on the **Midnight Network**. Instead of post-hoc JavaScript checks or simulated proof fallbacks, Keyhole gates every agent read and state mutation behind a two-phase on-chain Compact ZK proof settled on a real local Midnight devnet stack (`midnight-node`, `indexer-standalone`, `proof-server`).

If a proof fails, violates policy, replays a nullifier, exceeds an epoch budget, or hits an active kill switch, **the transaction never settles on Midnight and the upstream backend (`node:sqlite` or SaaS connector) is never invoked**.

---

## Core Architecture & Multi-Circuit Capabilities

Keyhole v2 replaces legacy single-slot circuits with a unified Ledger 9 multi-circuit contract (`contracts/keyhole-enforcer.compact`):

1. **Merkle Policy Membership (`HistoricMerkleTree<16, Bytes<32>>`)**:
   Policies (`PolicyLeaf`) are registered on-chain via `register_policy`. Agents prove membership in `policy_tree` without exposing policy rules publicly.
2. **Exact Per-Bit Subset Enforcement (`Vector<32, Boolean>`)**:
   Eliminates integer `<=` comparison bypasses by checking every field index `0..32` element-wise:
   ```compact
   for (const i of 0..32) {
     assert(!(requested_mask[i] && !leaf.allowed_mask[i]), "Scope violation");
   }
   ```
   Field indices are scoped per connector in `contracts/shared/field-masks.ts` (unmapped fields fail closed).
3. **Replay-Prevention Nullifiers (`used_nullifiers: Set<Bytes<32>>`)**:
   Derives `persistentHash([agent_secret, policy_id, nonce])` inside the circuit and rejects any reused nullifier.
4. **Epoch-Scoped Cumulative Budgets (`agent_epoch_spend: Map<Bytes<32>, Uint<64>>`)**:
   Tracks cumulative spend/rate limits per `(agent_id, policy_id, epoch)` on-chain and supports clean epoch resets via `advance_epoch()`.
5. **Emergency Kill Switch & Revocation (`global_kill_switch`, `revoked_policies`, `revoked_agents`)**:
   Admin-authenticated circuits (`trip_kill_switch`, `restore_kill_switch`, `revoke_policy`, `revoke_agent`) immediately halt unauthorized or compromised agents on-chain.
6. **Two-Phase Causal Execution & Selective-Disclosure Audits**:
   - **Phase 2 (`authorize_and_consume_action`)** settles on Midnight *before* upstream execution and records `pending_actions[nullifier]`.
   - **Phase 3** runs the SQLite `SELECT` or `BEGIN IMMEDIATE` mutation (`customer_accounts`, `expense_approvals`) or authenticated connector call.
   - **Phase 4 (`record_selective_disclosure_audit`)** links `pending_actions[nullifier]`, verifies delivered fields & post-fetch recency, and stores `audit_commitments[nullifier]` + `disclosure_claims[nullifier]`. On Phase 4 failure, SQLite rolls back (`ROLLBACK`) and the gateway withholds the HTTP response.

---

## Honest Trust Boundaries

Keyhole explicitly separates **cryptographically enforced on-chain guarantees** from **trusted off-chain gateway responsibilities**:

| Layer | Trust Level | What Is Enforced / Assumed |
|---|---|---|
| **Midnight Compact Contract** (`contracts/keyhole-enforcer.compact`) | **Trustless (ZK Soundness)** | Enforces `Vector<32, Boolean>` subset bounds, record count & timestamp bounds, `HistoricMerkleTree` policy membership, `used_nullifiers` replay protection, `agent_epoch_spend` budget caps, `global_kill_switch` / revocation state, and `pending_actions` ↔ `disclosure_claims` linkage on the Midnight ledger. |
| **Keyhole Gateway & Connectors** (`gateway/`) | **Trusted Off-Chain Enforcement Boundary** | Authenticates agent callers (JWT / `kh_live_` API keys), maps physical backend columns/fields to `0..31` bit indices, enforces the Node.js causal barrier (withholding upstream calls until Phase 2 finality and rolling back / withholding HTTP payloads if Phase 4 fails), and constructs honest private witnesses (`raw_upstream_hash`, `delivered_mask`) from upstream APIs/SQLite (because external SaaS APIs and SQLite do not natively emit Midnight ZK signatures). |
| **AI Agent / LLM & Chain Observers** | **Untrusted** | Agents are assumed potentially prompt-injected or adversarial. Public chain observers see only commitments, nullifiers, counters, and boolean flags — **0 bytes** of raw email bodies, PII, or credentials are published on-chain. |

---

## Prerequisites & Local Midnight Devnet Setup

Keyhole v2 requires:
- **Node.js >= 24.0.0** (provides built-in `node:sqlite` `DatabaseSync`) and **npm >= 10**
- **Docker** (via Docker Desktop or WSL2 Ubuntu) for the local Midnight devnet stack (`midnight-node`, `indexer-standalone`, `proof-server`)
- **Midnight `compact` CLI** (`0.36.1`, Linux/WSL2) to compile `contracts/keyhole-enforcer.compact`

### 1. Start Local Midnight Devnet
```bash
docker compose -f infra/midnight-devnet/docker-compose.yml up -d
```
Wait for health checks on:
- Midnight Node RPC: `http://127.0.0.1:9944`
- Midnight Indexer GraphQL: `http://127.0.0.1:8088/api/v4/graphql`
- Midnight Proof Server: `http://127.0.0.1:6300`

### 2. Install Dependencies, Compile & Deploy Contract
```bash
npm install
npm run compile:contracts
npm run deploy:devnet
```
`deploy:devnet` deploys `keyhole-enforcer.compact`, seeds initial policy leaves into `policy_tree`, and writes `contracts/deployment.devnet.json` with the live `contractAddress` and `deployTxId`.

### 3. Configure Environment
```bash
cp .env.example .env
# Populate JWT_SECRET (>= 32 chars), MIDNIGHT_CONTRACT_ADDRESS, MIDNIGHT_WALLET_SEED, and MIDNIGHT_ADMIN_SECRET
```

### 4. Build, Test, and Run
```bash
# Build contracts TS bindings, TypeScript SDK, Gateway, and Dashboard
npm run build

# Run contract circuit tests and gateway unit/adversarial tests
npm test

# Start Gateway (:4000) and Dashboard (:3000)
npm run dev

# Run the E2E autonomous agent workflow & verification test against running Gateway + Devnet
npm run demo:agent
npm run test:e2e
```

---

## Universal Agent SDKs

### TypeScript (`@keyhole/sdk`)
```typescript
import { KeyholeShield } from '@keyhole/sdk';

const shield = new KeyholeShield({
  gatewayUrl: process.env.KEYHOLE_GATEWAY_URL || 'http://127.0.0.1:4000',
  apiKey: process.env.KEYHOLE_API_KEY
});

const result = await shield.query(
  'conn_postgres_analytics',
  ['row_id', 'customer_tier', 'subscription_status', 'region'],
  { params: { table: 'customer_accounts', limit: 3 } }
);
console.log(result.proof.authorizeTxId, result.proof.auditTxId, result.proof.nullifier);
```

### Python (`sdk/python/keyhole`)
```python
from keyhole import KeyholeShield

shield = KeyholeShield(gateway_url="http://127.0.0.1:4000", api_key="...")
result = shield.query(
    connection_id="conn_postgres_analytics",
    requested_fields=["row_id", "customer_tier", "subscription_status", "region"],
    params={"table": "customer_accounts", "limit": 3},
)
print(result.proof.authorize_tx_id, result.proof.audit_tx_id, result.proof.nullifier)
```

---

## Deployment Note

Keyhole v2 is a **stateful** service requiring Node.js 24 (`node:sqlite` WAL transactions), `MidnightTxQueue` single-writer wallet serialization, and network access to Midnight Node/Indexer/Proof Server sidecars. Deploy via the included `Dockerfile` (`node:24-slim`), **not** stateless serverless functions (`api/index.ts` returns HTTP 501).

---

## License

Apache License 2.0.
