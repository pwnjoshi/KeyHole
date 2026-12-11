# Keyhole Local Midnight Devnet Stack

This directory provisions the local Midnight Ledger v9 devnet stack required for real ZK proof generation, contract deployment, and on-chain finality verification.

## Pinned Image Matrix (Ledger v9 / Midnight.js 5.0.1)

| Service | Image | Host Port | Purpose |
|---|---|---|---|
| `midnight-node` | `midnightntwrk/midnight-node:2.1.101` | `9944` | Substrate / Midnight JSON-RPC & WebSocket node (`CFG_PRESET=dev`) |
| `indexer-standalone` | `midnightntwrk/indexer-standalone:4.4.101` | `8088` | GraphQL HTTP (`/api/v4/graphql`) & WS (`/api/v4/graphql/ws`) indexer |
| `proof-server` | `midnightntwrk/proof-server:9.0.2` | `6300` | Zero-Knowledge prover (`/check`, `/prove`) for Compact 0.36.1 circuits |

## Quick Start

From Windows PowerShell (with Docker running in WSL2 `Ubuntu-24.04`) or directly in Linux:

```bash
docker compose -f infra/midnight-devnet/docker-compose.yml up -d
docker compose -f infra/midnight-devnet/docker-compose.yml ps
```

On Windows targeting WSL2 (use a persistent session or `sleep infinity` so Windows WSL2 does not auto-stop the VM after idle timeout):

```powershell
wsl -d Ubuntu-24.04 -u root -- sh -c "docker compose -f /mnt/c/Users/joshi/Desktop/keyhole/infra/midnight-devnet/docker-compose.yml up -d && sleep infinity"
```

## Health Verification

- **Node RPC (`9944`)**: `curl -s -X POST -H "Content-Type: application/json" -d '{"id":1,"jsonrpc":"2.0","method":"system_health","params":[]}' http://127.0.0.1:9944`
- **Indexer GraphQL (`8088`)**: `curl -s -X POST -H "Content-Type: application/json" -d '{"query":"{ block { height hash protocolVersion } }"}' http://127.0.0.1:8088/api/v4/graphql`
- **Proof Server (`6300`)**: `curl -s http://127.0.0.1:6300/version`

## Resetting Chain State

To reset the devnet from genesis (for example after recompiling `contracts/keyhole-enforcer.compact` or redeploying):

```bash
docker compose -f infra/midnight-devnet/docker-compose.yml down -v
docker compose -f infra/midnight-devnet/docker-compose.yml up -d
```
