import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deployKeyholeEnforcer } from '../src/proof-helper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_DEVNET_SEED = '0000000000000000000000000000000000000000000000000000000000000001';
const DEFAULT_ADMIN_SECRET = 'keyhole-v2-devnet-admin-secret-2026';

async function main(): Promise<void> {
  const networkId = process.env.MIDNIGHT_NETWORK_ID || 'undeployed';
  const nodeUrl = process.env.MIDNIGHT_NODE_URL || 'http://127.0.0.1:9944';
  const indexerUrl = process.env.MIDNIGHT_INDEXER_URL || 'http://127.0.0.1:8088/api/v4/graphql';
  const indexerWsUrl =
    process.env.MIDNIGHT_INDEXER_WS_URL ||
    `${indexerUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://').replace(/\/$/, '')}/ws`;
  const proofServerUrl = process.env.MIDNIGHT_PROOF_SERVER_URL || 'http://127.0.0.1:6300';
  const walletSeed = process.env.MIDNIGHT_WALLET_SEED || DEFAULT_DEVNET_SEED;
  const adminSecret = process.env.MIDNIGHT_ADMIN_SECRET || DEFAULT_ADMIN_SECRET;

  console.log(`[deploy-devnet] Network: ${networkId}`);
  console.log(`[deploy-devnet] Node RPC: ${nodeUrl}`);
  console.log(`[deploy-devnet] Indexer GraphQL: ${indexerUrl}`);
  console.log(`[deploy-devnet] Indexer WS: ${indexerWsUrl}`);
  console.log(`[deploy-devnet] Proof Server: ${proofServerUrl}`);

  const deployed = await deployKeyholeEnforcer({
    networkId,
    nodeUrl,
    indexerUrl,
    indexerWsUrl,
    proofServerUrl,
    walletSeed,
    adminSecret
  });

  try {
    const liveState = await deployed.session.queryContractState();
    if (liveState.contractAddress !== deployed.contractAddress) {
      throw new Error(
        `Live state contract address mismatch: ${liveState.contractAddress} !== ${deployed.contractAddress}`
      );
    }

    const deploymentRecord = {
      networkId: deployed.networkId,
      contractAddress: deployed.contractAddress,
      deployTxId: deployed.deployTxId,
      blockHeight: deployed.blockHeight,
      policyRoot: liveState.policyRoot,
      currentEpoch: liveState.currentEpoch.toString(),
      globalKillSwitch: liveState.globalKillSwitch,
      zkVerifyingKeyHash: liveState.zkVerifyingKeyHash,
      deployedAt: new Date().toISOString()
    };

    const outputPath = path.resolve(__dirname, '..', 'deployment.devnet.json');
    fs.writeFileSync(outputPath, JSON.stringify(deploymentRecord, null, 2) + '\n', 'utf8');

    console.log('[deploy-devnet] KeyholeEnforcer deployed and verified live on-chain:');
    console.log(JSON.stringify(deploymentRecord, null, 2));
    console.log(`[deploy-devnet] Wrote ${outputPath}`);
  } finally {
    await deployed.session.close();
  }
}

main().catch((err) => {
  console.error('[deploy-devnet] Deployment failed:', err);
  process.exit(1);
});
