# Keyhole Midnight Compact Smart Contracts

This directory contains Keyhole's unified Ledger 9 Midnight Compact contract (`keyhole-enforcer.compact`), per-connector bitmask registry (`shared/field-masks.ts`), Midnight.js `5.0.1` provider/queue integration (`src/proof-helper.ts`), devnet deployment script (`scripts/deploy-devnet.ts`), and circuit test suite.

---

## Unified Contract: `keyhole-enforcer.compact`

Replaces legacy single-slot `scope-policy*.compact` contracts with a stateful multi-circuit enforcer compiled via `compact` CLI `0.36.1`:

### Circuits
1. `register_policy(leaf: PolicyLeaf): Bytes<32>`
   Admin-authenticated insertion of a `PolicyLeaf` hash into `policy_tree: HistoricMerkleTree<16, Bytes<32>>`.
2. `authorize_and_consume_action(...)` *(Phase 2 Causal Gate)*
   Atomically verifies and updates on-chain:
   - Kill switch (`!global_kill_switch`), policy/agent revocations, and `current_epoch`.
   - Merkle proof of `PolicyLeaf` in `policy_tree` and connector binding.
   - Agent identity preimage (`persistentHash(agent_secret) == public_agent_id`).
   - Exact `Vector<32, Boolean>` element-wise subset check: `!(requested_mask[i] && !leaf.allowed_mask[i])`.
   - Record count limit (`requested_records <= max_records`), recency bound (`oldest_record_timestamp >= min_allowed_timestamp`), and `allow_mutation`.
   - Replay-prevention nullifier uniqueness in `used_nullifiers: Set<Bytes<32>>`.
   - Cumulative epoch spend tracking in `agent_epoch_spend: Map<Bytes<32>, Uint<64>>`.
   - Commits `ActionCommit` into `pending_actions[nullifier]`.
3. `record_selective_disclosure_audit(...)` *(Phase 4 Audit Settlement)*
   Verifies the Phase 2 `pending_actions[nullifier]` commitment, asserts `delivered_mask ⊆ requested_mask ⊆ allowed_mask` and post-fetch recency, and stores `audit_commitments[nullifier]` + `disclosure_claims[nullifier]`.
4. `trip_kill_switch()`, `restore_kill_switch()`, `revoke_policy(id)`, `revoke_agent(id)`, `advance_epoch()`
   Admin-authenticated governance and emergency revocation circuits.

---

## Compilation, Deployment & Testing

```bash
# Compile keyhole-enforcer.compact (requires Midnight compact CLI in Linux/WSL2) and TypeScript bindings
npm run compile --prefix contracts

# Deploy to running local Midnight devnet (node :9944, indexer :8088, proof-server :6300)
npm run deploy:devnet --prefix contracts

# Run contract circuit unit & integration tests
npm test --prefix contracts
```
