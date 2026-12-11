/**
 * DEPRECATED SERVERLESS ENTRYPOINT
 *
 * Keyhole v2 enforces causal on-chain Midnight proof settlement, single-writer
 * MidnightTxQueue serialization, and local transactional SQLite state (`node:sqlite`),
 * and connects to a running Midnight Node, Indexer, and Proof Server.
 *
 * Stateless serverless functions (e.g. Vercel Functions) cannot maintain a persistent
 * single-writer wallet queue, WAL-mode SQLite transactions, or long-lived Midnight
 * proof/indexer sessions. Deploy Keyhole using `Dockerfile` + `infra/midnight-devnet/`.
 */
export default function handler(_req: any, res: any) {
  res.status(501).json({
    success: false,
    error: 'Stateless serverless deployment is deprecated for Keyhole v2.',
    reason:
      'Keyhole requires stateful Node.js 24 (node:sqlite), MidnightTxQueue serialization, and reachable Midnight node/indexer/proof-server sidecars. Deploy via Dockerfile instead.'
  });
}
