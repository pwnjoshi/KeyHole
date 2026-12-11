# Keyhole Engineering Build Log

Chronological engineering record for Keyhole, including the Keyhole v2 causal Midnight upgrade.

---

### [2026-12-10] - Keyhole v2: Causal On-Chain Enforcement, Multi-Circuit Compact Suite & Real Devnet Integration

* **Eliminated Simulated Fallbacks & Legacy Soundness Gaps**:
  * Removed `scope-policy.compact` / `scope-policy-v2.compact` (`<=` integer comparison bug) and removed `dummyContractAddress()`, `mathematical-bitmask-prover`, fabricated SHA-256 `midnightTxId` generators, and `Math.random()` certificate hashes from runtime enforcement.
  * Removed hardcoded `'midnight2026'` / `'123456'` auth bypasses and hardcoded fallback credentials (`JWT_SECRET`, `NANGO_SECRET_KEY`, `SUPABASE_URL`/`SUPABASE_KEY`).

* **Unified Ledger 9 Multi-Circuit Contract (`contracts/keyhole-enforcer.compact`)**:
  * Implemented `Vector<32, Boolean>` element-wise subset verification (`!(requested_mask[i] && !allowed_mask[i])`).
  * Added `HistoricMerkleTree<16, Bytes<32>>` policy membership, `used_nullifiers` replay prevention, `agent_epoch_spend` cumulative budget tracking, `global_kill_switch` / revocation circuits, and two-phase `pending_actions` + `record_selective_disclosure_audit` (`disclosure_claims` / `audit_commitments`).
  * Added collision-free per-connector bit registry in `contracts/shared/field-masks.ts`.

* **Causal Gateway & Local SQLite Backend (`gateway/`)**:
  * Upgraded `policy-engine.ts` and `proof-client.ts` to settle Phase 2 `authorize_and_consume_action` on Midnight *before* calling `connector.fetch()` or `connector.mutate()`, serialized via `MidnightTxQueue`.
  * Built `LocalSqliteBackend` (`node:sqlite` WAL mode) supporting `customer_accounts` reads, transactional `BEGIN IMMEDIATE ... COMMIT / ROLLBACK` `expense_approvals` mutations, `policy_merkle_leaves` root reconstruction, `scryptSync` users/API keys, and `audit_events`.
  * Added `POST /api/auth/sandbox-session`, `POST /api/audit/verify-disclosure`, `/api/midnight/admin/*`, and live Indexer queries in `GET /api/midnight/contract-state`.

* **SDKs, E2E Agent & Honest Dashboard (`sdk/`, `agent-demo/`, `dashboard/`)**:
  * Updated `@keyhole/sdk` (TypeScript) and `keyhole-shield` (Python) to default to `http://127.0.0.1:4000`, remove fake proof defaults, accept optional `nonce`, expose `authorizeTxId`/`auditTxId`/`nullifier`/`disclosureClaim`, and provide `verifyDisclosure()`.
  * Replaced static 2-call demo with autonomous E2E workflow + `test-e2e-agent.ts` verifying SQLite read, SQLite mutation, selective-disclosure verification, out-of-scope rejection, replay rejection, budget exhaustion, kill switch, and Midnight Indexer tx resolution.
  * Updated Dashboard components (`ZKExplorer`, `JudgeDemoSandbox`, `BlockExplorerModal`, `ProofModal`, `LaceWalletModal`, `CommandDashboard`, `AnalyticsView`, `LoginPage`, `LoginModal`, `AgentStudio`, `AttackPlayground`, `ComplianceFeed`) to authenticate cleanly and render live Midnight state without hardcoded mocks.
