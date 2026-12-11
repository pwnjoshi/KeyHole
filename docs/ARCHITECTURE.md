# Keyhole v2 System Architecture

Keyhole v2 is a causal zero-knowledge runtime perimeter that gates AI agent reads and state mutations behind on-chain Midnight Compact proof settlement before any upstream backend is touched.

---

## 1. Causal 4-Phase Execution Pipeline

```text
AI Agent (JWT / kh_live_ API Key + connectionId + requestedFields + params/mutation + optional nonce)
  │
  ▼
[Phase 1: Gateway Auth & Pre-Circuit Validation] (Fail-Closed)
  │  - Verify JWT / API key (`requireAuth`)
  │  - Map connector-scoped fields via `contracts/shared/field-masks.ts` to Vector<32, Boolean>
  │  - Compute canonical `action_params_hash` and generate CSPRNG 32-byte nonce if omitted
  │  - Acquire `MidnightTxQueue` single-writer lock (bounded timeout)
  │
  ▼
[Phase 2: Pre-Execution Midnight Proof & On-Chain Settlement (GATE)]
  │  - Construct private witnesses: agentSecret, PolicyLeaf, MerkleTreePath, ActionRequestWitness
  │  - Prove `authorize_and_consume_action` via Midnight Proof Server (:6300)
  │  - Submit tx to Midnight Node (:9944) and confirm finality on Indexer (:8088)
  │  - Contract atomically checks & updates:
  │      1. `!global_kill_switch`, `!revoked_policies`, `!revoked_agents`, `epoch == current_epoch`
  │      2. `policy_tree.checkRoot(...)` Merkle membership of `PolicyLeaf`
  │      3. `Vector<32, Boolean>` subset: `!(requested_mask[i] && !allowed_mask[i])`
  │      4. `requested_records <= max_records`, `oldest_record_timestamp >= min_allowed_timestamp`, `allow_mutation`
  │      5. Nullifier freshness in `used_nullifiers`
  │      6. Cumulative `agent_epoch_spend[budget_key] + cost <= budget_cap`
  │      7. Inserts `pending_actions[nullifier] = action_commit`
  │  - ON FAILURE: release lock & return HTTP 403/423/503. Backend is NEVER invoked.
  │
  ▼
[Phase 3: Guarded Upstream Execution]
  │  - Local SQLite (`node:sqlite`): `SELECT` or `BEGIN IMMEDIATE` mutation (`expense_approvals`)
  │  - External connectors: fail-closed live APIs or explicit sandbox dataset
  │  - Compute `rawUpstreamHash`, `redactedPayloadHash`, `actualOldestRecordTimestamp`
  │
  ▼
[Phase 4: Selective-Disclosure Audit Settlement]
     - Prove & settle `record_selective_disclosure_audit` on Midnight
     - Verifies `pending_actions[nullifier]` match, `delivered_mask ⊆ requested_mask ⊆ allowed_mask`,
       and post-fetch `actual_oldest_record_timestamp >= min_allowed_timestamp`
     - Stores `audit_commitments[nullifier]` and `disclosure_claims[nullifier]`
     - ON SUCCESS: `COMMIT` SQLite tx, emit SSE audit event, return data + proof IDs
     - ON FAILURE: `ROLLBACK` SQLite tx (or log `PENDING_AUDIT`/`ROLLED_BACK`), withhold HTTP response (502)
```

---

## 2. Core Components

### A. Unified Compact Contract (`contracts/keyhole-enforcer.compact`)
- Compiled with `compact` CLI `0.36.1` (Ledger 9 / `@midnight-ntwrk/compact-runtime@0.21.0`).
- Circuits:
  - `register_policy(leaf)`
  - `authorize_and_consume_action(...)`
  - `record_selective_disclosure_audit(...)`
  - `trip_kill_switch()`, `restore_kill_switch()`, `revoke_policy(id)`, `revoke_agent(id)`, `advance_epoch()`

### B. Shared Field Registry (`contracts/shared/field-masks.ts`)
- Maps connector-specific field names deterministically to bit indices `0..31` with zero hash collisions.
- Unknown fields throw `UnknownFieldError` (fail-closed).

### C. Local SQLite Executable Backend (`gateway/src/backends/local-sqlite-backend.ts`)
- Uses Node 24's built-in `node:sqlite` (`DatabaseSync` in WAL mode).
- Persists `customer_accounts`, `expense_approvals`, `policy_merkle_leaves`, `users`, `api_keys`, and `audit_events`.
- Reconstructs `HistoricMerkleTree<16>` leaves on startup and verifies root parity against the live Midnight Indexer.

### D. Midnight Client & Serialization (`contracts/src/proof-helper.ts`, `gateway/src/proof-client.ts`)
- Integrates `@midnight-ntwrk/midnight-js-*@5.0.1` (`httpClientProofProvider`, `indexerPublicDataProvider`, `NodeZkConfigProvider`).
- Serializes proving/submission through `MidnightTxQueue` so concurrent requests never race wallet UTXOs or contract roots.

---

## 3. Cryptographic Trust Boundaries

- **Verified On-Chain by Midnight ZK Circuits**:
  Policy Merkle membership, `Vector<32, Boolean>` allowlist subset, record count and timestamp bounds, mutation authorization, replay-prevention nullifier uniqueness, cumulative epoch budget caps, admin-gated kill switch & revocations, and Phase 2 -> Phase 4 `pending_actions` / `disclosure_claims` consistency.
- **Trusted Off-Chain Gateway Boundary**:
  Caller JWT/API-key authentication, mapping SQL/API columns to bit indices, withholding upstream calls until Phase 2 finality, honest `raw_upstream_hash` witness construction from upstream payloads, SQLite transaction commit/rollback, and withholding HTTP payloads if Phase 4 fails.
- **Untrusted Actors**:
  AI agents / LLMs (treated as potentially prompt-injected) and public blockchain observers (never receive raw payloads, PII, or credentials).
