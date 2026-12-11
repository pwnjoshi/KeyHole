import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'isomorphic-ws';
import { sha256 } from '@noble/hashes/sha256';
import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
import { CompiledContract } from '@midnight-ntwrk/compact-js';
import { deployContract, findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import { httpClientProofProvider } from '@midnight-ntwrk/midnight-js-http-client-proof-provider';
import { indexerPublicDataProvider } from '@midnight-ntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnight-ntwrk/midnight-js-level-private-state-provider';
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';
import { createLedger9MidnightProvider, createLedger9WalletProvider } from '@midnight-ntwrk/midnight-js-types';
import { InMemoryTransactionHistoryStorage } from '@midnightntwrk/wallet-sdk-abstractions';
import { DustWallet } from '@midnightntwrk/wallet-sdk-dust-wallet';
import { WalletEntrySchema, WalletFacade, mergeWalletEntries } from '@midnightntwrk/wallet-sdk-facade';
import { WalletSeeds } from '@midnightntwrk/wallet-sdk-hd';
import { ShieldedWallet } from '@midnightntwrk/wallet-sdk-shielded';
import { PublicKey as UnshieldedPublicKey, UnshieldedWallet, createKeystore } from '@midnightntwrk/wallet-sdk-unshielded-wallet';
import { Contract, ledger } from '@keyhole/contracts/contract';
export { Contract, ledger };
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function resolveZkConfigPath() {
    const fromBuilt = path.resolve(__dirname, '..');
    if (fs.existsSync(path.join(fromBuilt, 'zkir'))) {
        return fromBuilt;
    }
    const fromSrc = path.resolve(__dirname, '..', 'build');
    if (fs.existsSync(path.join(fromSrc, 'zkir'))) {
        return fromSrc;
    }
    return fromSrc;
}
export const ZK_CONFIG_PATH = resolveZkConfigPath();
export const POLICY_TREE_DEPTH = 16;
// ============================================================================
// Compact Runtime Canonical Descriptors (bit-for-bit with build/contract/index.js)
// ============================================================================
const bytes32Desc = new __compactRuntime.CompactTypeBytes(32);
const uint64Desc = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);
const uint32Desc = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);
const boolDesc = __compactRuntime.CompactTypeBoolean;
const fieldDesc = __compactRuntime.CompactTypeField;
const mask32Desc = new __compactRuntime.CompactTypeVector(32, boolDesc);
const vec3Bytes32Desc = new __compactRuntime.CompactTypeVector(3, bytes32Desc);
const policyLeafDesc = {
    alignment: () => bytes32Desc.alignment().concat(bytes32Desc.alignment(), mask32Desc.alignment(), uint32Desc.alignment(), uint64Desc.alignment(), uint64Desc.alignment(), boolDesc.alignment()),
    fromValue: (value) => ({
        policy_id: bytes32Desc.fromValue(value),
        connector_id_hash: bytes32Desc.fromValue(value),
        allowed_mask: mask32Desc.fromValue(value),
        max_records: uint32Desc.fromValue(value),
        min_allowed_timestamp: uint64Desc.fromValue(value),
        budget_cap: uint64Desc.fromValue(value),
        allow_mutation: boolDesc.fromValue(value)
    }),
    toValue: (value) => bytes32Desc.toValue(value.policy_id).concat(bytes32Desc.toValue(value.connector_id_hash), mask32Desc.toValue(value.allowed_mask), uint32Desc.toValue(value.max_records), uint64Desc.toValue(value.min_allowed_timestamp), uint64Desc.toValue(value.budget_cap), boolDesc.toValue(value.allow_mutation))
};
const actionCommitDesc = {
    alignment: () => bytes32Desc.alignment().concat(bytes32Desc.alignment(), mask32Desc.alignment(), uint32Desc.alignment(), boolDesc.alignment(), bytes32Desc.alignment(), bytes32Desc.alignment()),
    fromValue: (value) => ({
        policy_id: bytes32Desc.fromValue(value),
        leaf_hash: bytes32Desc.fromValue(value),
        requested_mask: mask32Desc.fromValue(value),
        requested_records: uint32Desc.fromValue(value),
        is_mutation: boolDesc.fromValue(value),
        action_params_hash: bytes32Desc.fromValue(value),
        nullifier: bytes32Desc.fromValue(value)
    }),
    toValue: (value) => bytes32Desc.toValue(value.policy_id).concat(bytes32Desc.toValue(value.leaf_hash), mask32Desc.toValue(value.requested_mask), uint32Desc.toValue(value.requested_records), boolDesc.toValue(value.is_mutation), bytes32Desc.toValue(value.action_params_hash), bytes32Desc.toValue(value.nullifier))
};
const auditWitnessDesc = {
    alignment: () => bytes32Desc.alignment().concat(bytes32Desc.alignment(), mask32Desc.alignment(), uint32Desc.alignment(), uint64Desc.alignment(), mask32Desc.alignment(), uint32Desc.alignment(), boolDesc.alignment(), bytes32Desc.alignment(), bytes32Desc.alignment(), bytes32Desc.alignment()),
    fromValue: (value) => ({
        raw_upstream_hash: bytes32Desc.fromValue(value),
        redacted_payload_hash: bytes32Desc.fromValue(value),
        delivered_mask: mask32Desc.fromValue(value),
        delivered_records: uint32Desc.fromValue(value),
        actual_oldest_record_timestamp: uint64Desc.fromValue(value),
        requested_mask: mask32Desc.fromValue(value),
        requested_records: uint32Desc.fromValue(value),
        is_mutation: boolDesc.fromValue(value),
        action_params_hash: bytes32Desc.fromValue(value),
        compliance_tag: bytes32Desc.fromValue(value),
        auditor_salt: bytes32Desc.fromValue(value)
    }),
    toValue: (value) => bytes32Desc.toValue(value.raw_upstream_hash).concat(bytes32Desc.toValue(value.redacted_payload_hash), mask32Desc.toValue(value.delivered_mask), uint32Desc.toValue(value.delivered_records), uint64Desc.toValue(value.actual_oldest_record_timestamp), mask32Desc.toValue(value.requested_mask), uint32Desc.toValue(value.requested_records), boolDesc.toValue(value.is_mutation), bytes32Desc.toValue(value.action_params_hash), bytes32Desc.toValue(value.compliance_tag), bytes32Desc.toValue(value.auditor_salt))
};
const merkleTreeDigestDesc = __compactRuntime.CompactTypeMerkleTreeDigest;
const merkleTreePath16Desc = new __compactRuntime.CompactTypeMerkleTreePath(16, bytes32Desc);
// ============================================================================
// Shared Hex & Input Conversion Utilities
// ============================================================================
export function bytes32ToHex(bytes) {
    if (bytes.length !== 32) {
        throw new Error(`Expected 32 bytes, received ${bytes.length}`);
    }
    return `0x${Buffer.from(bytes).toString('hex')}`;
}
export function normalizeHex32(hex) {
    const clean = hex.startsWith('0x') || hex.startsWith('0X') ? hex.slice(2) : hex;
    if (!/^[0-9a-fA-F]{1,64}$/.test(clean)) {
        throw new Error(`Invalid Bytes<32> hex string: ${hex}`);
    }
    return `0x${clean.padStart(64, '0').toLowerCase()}`;
}
export function hexToBytes32(input) {
    if (input instanceof Uint8Array) {
        if (input.length !== 32) {
            throw new Error(`Expected 32 bytes, received ${input.length}`);
        }
        return new Uint8Array(input);
    }
    const clean = input.startsWith('0x') || input.startsWith('0X') ? input.slice(2) : input;
    if (!/^[0-9a-fA-F]{1,64}$/.test(clean)) {
        throw new Error(`Invalid Bytes<32> hex value: ${input}`);
    }
    return new Uint8Array(Buffer.from(clean.padStart(64, '0'), 'hex'));
}
export function secretInputToBytes32(secret) {
    if (secret instanceof Uint8Array) {
        if (secret.length === 32)
            return new Uint8Array(secret);
        return sha256(secret);
    }
    if (/^(0x|0X)?[0-9a-fA-F]{64}$/.test(secret)) {
        return hexToBytes32(secret);
    }
    return sha256(new TextEncoder().encode(secret));
}
export function toCompactPolicyLeaf(leaf) {
    if ('policy_id' in leaf) {
        return {
            policy_id: hexToBytes32(leaf.policy_id),
            connector_id_hash: hexToBytes32(leaf.connector_id_hash),
            allowed_mask: [...leaf.allowed_mask],
            max_records: BigInt(leaf.max_records),
            min_allowed_timestamp: BigInt(leaf.min_allowed_timestamp),
            budget_cap: BigInt(leaf.budget_cap),
            allow_mutation: Boolean(leaf.allow_mutation)
        };
    }
    return {
        policy_id: hexToBytes32(leaf.policyId),
        connector_id_hash: hexToBytes32(leaf.connectorIdHash),
        allowed_mask: [...leaf.allowedMask],
        max_records: BigInt(leaf.maxRecords),
        min_allowed_timestamp: BigInt(leaf.minAllowedTimestamp),
        budget_cap: BigInt(leaf.budgetCap),
        allow_mutation: Boolean(leaf.allowMutation)
    };
}
export function toCompactActionRequestWitness(w) {
    if ('agent_secret' in w) {
        return {
            agent_secret: secretInputToBytes32(w.agent_secret),
            nonce: hexToBytes32(w.nonce),
            requested_mask: [...w.requested_mask],
            requested_records: BigInt(w.requested_records),
            oldest_record_timestamp: BigInt(w.oldest_record_timestamp),
            action_cost: BigInt(w.action_cost),
            is_mutation: Boolean(w.is_mutation),
            action_params_hash: hexToBytes32(w.action_params_hash)
        };
    }
    return {
        agent_secret: secretInputToBytes32(w.agentSecret),
        nonce: hexToBytes32(w.nonce),
        requested_mask: [...w.requestedMask],
        requested_records: BigInt(w.requestedRecords),
        oldest_record_timestamp: BigInt(w.oldestRecordTimestamp),
        action_cost: BigInt(w.actionCost),
        is_mutation: Boolean(w.isMutation),
        action_params_hash: hexToBytes32(w.actionParamsHash)
    };
}
export function toCompactAuditWitness(w) {
    if ('raw_upstream_hash' in w) {
        return {
            raw_upstream_hash: hexToBytes32(w.raw_upstream_hash),
            redacted_payload_hash: hexToBytes32(w.redacted_payload_hash),
            delivered_mask: [...w.delivered_mask],
            delivered_records: BigInt(w.delivered_records),
            actual_oldest_record_timestamp: BigInt(w.actual_oldest_record_timestamp),
            requested_mask: [...w.requested_mask],
            requested_records: BigInt(w.requested_records),
            is_mutation: Boolean(w.is_mutation),
            action_params_hash: hexToBytes32(w.action_params_hash),
            compliance_tag: hexToBytes32(w.compliance_tag),
            auditor_salt: hexToBytes32(w.auditor_salt)
        };
    }
    return {
        raw_upstream_hash: hexToBytes32(w.rawUpstreamHash),
        redacted_payload_hash: hexToBytes32(w.redactedPayloadHash),
        delivered_mask: [...w.deliveredMask],
        delivered_records: BigInt(w.deliveredRecords),
        actual_oldest_record_timestamp: BigInt(w.actualOldestRecordTimestamp),
        requested_mask: [...w.requestedMask],
        requested_records: BigInt(w.requestedRecords),
        is_mutation: Boolean(w.isMutation),
        action_params_hash: hexToBytes32(w.actionParamsHash),
        compliance_tag: hexToBytes32(w.complianceTag),
        auditor_salt: hexToBytes32(w.auditorSalt)
    };
}
export function toCompactActionCommit(c) {
    if ('policy_id' in c) {
        return {
            policy_id: hexToBytes32(c.policy_id),
            leaf_hash: hexToBytes32(c.leaf_hash),
            requested_mask: [...c.requested_mask],
            requested_records: BigInt(c.requested_records),
            is_mutation: Boolean(c.is_mutation),
            action_params_hash: hexToBytes32(c.action_params_hash),
            nullifier: hexToBytes32(c.nullifier)
        };
    }
    return {
        policy_id: hexToBytes32(c.policyId),
        leaf_hash: hexToBytes32(c.leafHash),
        requested_mask: [...c.requestedMask],
        requested_records: BigInt(c.requestedRecords),
        is_mutation: Boolean(c.isMutation),
        action_params_hash: hexToBytes32(c.actionParamsHash),
        nullifier: hexToBytes32(c.nullifier)
    };
}
export function toCompactMerklePath(pathData) {
    return {
        leaf: hexToBytes32(pathData.leaf),
        path: pathData.path.map((entry) => {
            const siblingObj = typeof entry.sibling === 'object' && entry.sibling !== null && 'field' in entry.sibling
                ? { field: BigInt(entry.sibling.field) }
                : { field: BigInt(entry.sibling) };
            const goesLeft = 'goes_left' in entry && typeof entry.goes_left === 'boolean'
                ? entry.goes_left
                : Boolean(entry.goesLeft);
            return {
                sibling: siblingObj,
                goes_left: goesLeft
            };
        })
    };
}
// ============================================================================
// Compact-Canonical Hashers (matching keyhole-enforcer.compact bit-for-bit)
// ============================================================================
export function computeCompactAdminCommitment(adminSecret) {
    const secretBytes = secretInputToBytes32(adminSecret);
    return bytes32ToHex(__compactRuntime.persistentHash(bytes32Desc, secretBytes));
}
export function deriveCompactAgentId(agentSecret) {
    const secretBytes = secretInputToBytes32(agentSecret);
    return bytes32ToHex(__compactRuntime.persistentHash(bytes32Desc, secretBytes));
}
export function deriveCompactNullifier(agentSecret, policyIdBytes32, nonce) {
    const vec = [
        secretInputToBytes32(agentSecret),
        hexToBytes32(policyIdBytes32),
        hexToBytes32(nonce)
    ];
    return bytes32ToHex(__compactRuntime.persistentHash(vec3Bytes32Desc, vec));
}
export function computeCompactPolicyLeafHash(leaf) {
    const compactLeaf = toCompactPolicyLeaf(leaf);
    return bytes32ToHex(__compactRuntime.persistentHash(policyLeafDesc, compactLeaf));
}
export function computeCompactActionCommitHash(commit) {
    const compactCommit = toCompactActionCommit(commit);
    return bytes32ToHex(__compactRuntime.persistentHash(actionCommitDesc, compactCommit));
}
export function computeCompactDisclosureClaimHash(params) {
    const nullifier = hexToBytes32(params.nullifier);
    const complianceTag = 'complianceTag' in params
        ? hexToBytes32(params.complianceTag)
        : hexToBytes32(params.compliance_tag);
    const redactedPayloadHash = 'redactedPayloadHash' in params
        ? hexToBytes32(params.redactedPayloadHash)
        : hexToBytes32(params.redacted_payload_hash);
    return bytes32ToHex(__compactRuntime.persistentHash(vec3Bytes32Desc, [nullifier, complianceTag, redactedPayloadHash]));
}
export function computeCompactAuditCommitmentHash(audit) {
    const compactAudit = toCompactAuditWitness(audit);
    return bytes32ToHex(__compactRuntime.persistentHash(auditWitnessDesc, compactAudit));
}
// ============================================================================
// Compact-Canonical Merkle Tree (depth 16 via StateBoundedMerkleTree)
// ============================================================================
export class CompactPolicyMerkleTree {
    tree;
    leaves = [];
    constructor() {
        this.tree = new __compactRuntime.StateBoundedMerkleTree(POLICY_TREE_DEPTH);
    }
    get size() {
        return this.leaves.length;
    }
    insert(leafHash) {
        const idx = this.leaves.length;
        this.insertAt(idx, leafHash);
        return idx;
    }
    insertAt(index, leafHash) {
        const bytes = hexToBytes32(leafHash);
        this.leaves[index] = bytes;
        this.tree = this.tree
            .update(BigInt(index), {
            value: bytes32Desc.toValue(bytes),
            alignment: bytes32Desc.alignment()
        })
            .rehash();
    }
    getRootDigest() {
        const rootAligned = this.tree.rehash().root();
        if (!rootAligned) {
            throw new Error('CompactPolicyMerkleTree failed to compute root');
        }
        return merkleTreeDigestDesc.fromValue([...rootAligned.value]);
    }
    getRootBigInt() {
        return this.getRootDigest().field;
    }
    getRoot() {
        return `0x${this.getRootBigInt().toString(16).padStart(64, '0')}`;
    }
    getCompactPath(index) {
        const leaf = this.leaves[index];
        if (!leaf) {
            throw new Error(`No leaf at index ${index} in CompactPolicyMerkleTree`);
        }
        const pathAligned = this.tree.rehash().pathForLeaf(BigInt(index), {
            value: bytes32Desc.toValue(leaf),
            alignment: bytes32Desc.alignment()
        });
        return merkleTreePath16Desc.fromValue([...pathAligned.value]);
    }
    getPath(index) {
        const compactPath = this.getCompactPath(index);
        return {
            leaf: bytes32ToHex(compactPath.leaf),
            path: compactPath.path.map((entry) => ({
                sibling: `0x${entry.sibling.field.toString(16).padStart(64, '0')}`,
                goesLeft: entry.goes_left
            }))
        };
    }
}
export function createKeyholeWitnesses(slot) {
    return {
        get_admin_secret: ({ privateState }) => {
            if (!slot.adminSecret) {
                throw new Error('Witness slot missing adminSecret for circuit invocation');
            }
            return [privateState, slot.adminSecret];
        },
        get_policy_leaf: ({ privateState }) => {
            if (!slot.policyLeaf) {
                throw new Error('Witness slot missing policyLeaf for circuit invocation');
            }
            return [privateState, slot.policyLeaf];
        },
        get_policy_merkle_path: ({ privateState }) => {
            if (!slot.merklePath) {
                throw new Error('Witness slot missing merklePath for circuit invocation');
            }
            return [privateState, slot.merklePath];
        },
        get_action_witness: ({ privateState }) => {
            if (!slot.actionWitness) {
                throw new Error('Witness slot missing actionWitness for circuit invocation');
            }
            return [privateState, slot.actionWitness];
        },
        get_audit_witness: ({ privateState }) => {
            if (!slot.auditWitness) {
                throw new Error('Witness slot missing auditWitness for circuit invocation');
            }
            return [privateState, slot.auditWitness];
        }
    };
}
const DEFAULT_DEVNET_SEED = '0000000000000000000000000000000000000000000000000000000000000001';
const DEFAULT_STORAGE_PASSWORD = 'Keyhole_V2_Midnight_Storage!9x';
function deriveIndexerWsUrl(httpUrl, explicitWsUrl) {
    if (explicitWsUrl)
        return explicitWsUrl;
    const wsBase = httpUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://').replace(/\/$/, '');
    return wsBase.endsWith('/ws') ? wsBase : `${wsBase}/ws`;
}
function deriveNodeWsUrl(nodeUrl) {
    return nodeUrl.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
}
function parseSeedBytes(seedHex) {
    const clean = seedHex.startsWith('0x') || seedHex.startsWith('0X') ? seedHex.slice(2) : seedHex;
    if (!/^[0-9a-fA-F]{64,128}$/.test(clean) || clean.length % 2 !== 0) {
        throw new Error('MIDNIGHT_WALLET_SEED must be 32-64 bytes encoded as hex');
    }
    return new Uint8Array(Buffer.from(clean, 'hex'));
}
async function ensureDustReady(facade, keystore) {
    const synced = await facade.waitForSyncedState();
    const now = new Date();
    if (synced.dust.balance(now) > 0n) {
        return;
    }
    const unregisteredNight = synced.unshielded.availableCoins.filter((coin) => !coin.meta.registeredForDustGeneration);
    if (unregisteredNight.length === 0) {
        return;
    }
    const registerRecipe = await facade.registerNightUtxosForDustGeneration(unregisteredNight, keystore.getPublicKey(), keystore.signDataAsync);
    const finalized = await facade.finalizeRecipe(registerRecipe);
    await facade.submitTransaction(finalized);
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
        const next = await facade.waitForSyncedState();
        if (next.dust.balance(new Date()) > 0n) {
            return;
        }
        await new Promise((r) => setTimeout(r, 1500));
    }
}
async function createMidnightRuntime(params) {
    const networkId = params.networkId ?? 'undeployed';
    const nodeUrl = params.nodeUrl ?? 'http://127.0.0.1:9944';
    const indexerHttpUrl = params.indexerUrl ?? 'http://127.0.0.1:8088/api/v4/graphql';
    const indexerWsUrl = deriveIndexerWsUrl(indexerHttpUrl, params.indexerWsUrl);
    const proofServerUrl = params.proofServerUrl ?? 'http://127.0.0.1:6300';
    const masterSeed = parseSeedBytes(params.walletSeed ?? DEFAULT_DEVNET_SEED);
    const walletSeeds = WalletSeeds.fromMasterSeed(masterSeed);
    const keystore = createKeystore({ kind: 'schnorr', secret: walletSeeds.unshielded }, networkId);
    const walletConfig = {
        networkId,
        indexerClientConnection: {
            indexerHttpUrl,
            indexerWsUrl
        },
        relayURL: new URL(deriveNodeWsUrl(nodeUrl)),
        nodeClientConnection: {
            nodeURL: deriveNodeWsUrl(nodeUrl)
        },
        provingServerUrl: new URL(proofServerUrl),
        costParameters: {
            additionalFeeOverhead: 300000000000000n,
            feeBlocksMargin: 5
        },
        txHistoryStorage: new InMemoryTransactionHistoryStorage(WalletEntrySchema, mergeWalletEntries)
    };
    const facade = await WalletFacade.init({
        configuration: walletConfig,
        shielded: (config) => ShieldedWallet(config).startWithSeed(walletSeeds.shielded),
        unshielded: (config) => UnshieldedWallet(config).startWithPublicKey(UnshieldedPublicKey.fromKeyStore(keystore)),
        dust: (config) => DustWallet(config).startWithSeed(walletSeeds.dust)
    });
    await facade.start(walletSeeds);
    try {
        await ensureDustReady(facade, keystore);
        const syncedState = await facade.waitForSyncedState();
        const coinPublicKey = syncedState.shielded.coinPublicKey.toHexString();
        const encryptionPublicKey = syncedState.shielded.encryptionPublicKey.toHexString();
        const zkConfigProvider = new NodeZkConfigProvider(ZK_CONFIG_PATH);
        const publicDataProvider = indexerPublicDataProvider({
            queryURL: indexerHttpUrl,
            subscriptionURL: indexerWsUrl,
            webSocket: WebSocket
        });
        const proofProvider = httpClientProofProvider({
            url: proofServerUrl,
            zkConfigProvider
        });
        const dbKey = crypto
            .createHash('sha256')
            .update(`${networkId}:${coinPublicKey}:${process.pid}`)
            .digest('hex')
            .slice(0, 12);
        const dbBaseDir = params.privateStateDbDir ??
            path.join(process.cwd(), '.midnight-private-state', `db-${dbKey}`);
        fs.mkdirSync(dbBaseDir, { recursive: true });
        const password = params.privateStoragePassword ?? DEFAULT_STORAGE_PASSWORD;
        const privateStateProvider = levelPrivateStateProvider({
            midnightDbName: path.join(dbBaseDir, 'midnight-db'),
            privateStateStoreName: 'keyhole-private-states',
            signingKeyStoreName: 'keyhole-signing-keys',
            accountId: coinPublicKey,
            privateStoragePasswordProvider: () => password
        });
        const ttlSeconds = params.ttlSeconds ?? 1800;
        const walletProvider = createLedger9WalletProvider({
            balanceTx: async (tx, ttl) => {
                const adopted = facade.adoptTransaction(tx.serialize(), 'Unbound');
                const recipe = await facade.balanceUnboundTransaction(adopted, {
                    ttl: ttl ?? new Date(Date.now() + ttlSeconds * 1000)
                });
                const finalized = await facade.finalizeRecipe(recipe);
                return finalized.serialize();
            },
            getCoinPublicKey: () => coinPublicKey,
            getEncryptionPublicKey: () => encryptionPublicKey
        });
        const midnightProvider = createLedger9MidnightProvider(async (tx) => {
            const adopted = facade.adoptTransaction(tx.serialize(), 'Finalized');
            return await facade.submitTransaction(adopted);
        });
        const providers = {
            privateStateProvider,
            publicDataProvider,
            zkConfigProvider,
            proofProvider,
            walletProvider,
            midnightProvider,
            config: {
                networkId,
                ttlSeconds
            }
        };
        const slot = {};
        const witnesses = createKeyholeWitnesses(slot);
        const compiledContract = CompiledContract.make('keyhole-enforcer', Contract).pipe(CompiledContract.withWitnesses(witnesses), CompiledContract.withCompiledFileAssets(ZK_CONFIG_PATH));
        return {
            networkId,
            facade,
            publicDataProvider,
            zkConfigProvider,
            providers,
            compiledContract,
            slot,
            close: async () => {
                await Promise.allSettled([facade.stop(), publicDataProvider.dispose()]);
            }
        };
    }
    catch (err) {
        await facade.stop().catch(() => { });
        throw err;
    }
}
// ============================================================================
// Ledger State Reading & Contract Session
// ============================================================================
async function readLiveLedgerState(publicDataProvider, contractAddress) {
    const read = await publicDataProvider.queryContractState(contractAddress);
    if (!read) {
        throw new Error(`Contract state not found on chain for address ${contractAddress}`);
    }
    const deserialized = read.contractState.deserialize({ v9: __compactRuntime.ContractState });
    const ledgerState = ledger(deserialized.data);
    let zkVerifyingKeyHash = null;
    try {
        const authOp = deserialized.operation('authorize_and_consume_action');
        if (authOp?.verifierKey) {
            zkVerifyingKeyHash = bytes32ToHex(sha256(authOp.verifierKey));
        }
    }
    catch {
        zkVerifyingKeyHash = null;
    }
    let blockHeight = 0;
    try {
        const finalizedDeploy = await publicDataProvider.queryDeployContractState(contractAddress);
        if (finalizedDeploy && 'txData' in finalizedDeploy) {
            blockHeight = finalizedDeploy.txData?.blockHeight ?? 0;
        }
    }
    catch {
        blockHeight = 0;
    }
    return {
        ledgerState,
        protocolVersion: read.protocolVersion,
        blockHeight,
        zkVerifyingKeyHash
    };
}
function digestToHex(digest) {
    return `0x${digest.field.toString(16).padStart(64, '0')}`;
}
function collectSetBytes32(setObj) {
    const keys = [];
    if (setObj.isEmpty())
        return keys;
    for (const item of setObj) {
        keys.push(bytes32ToHex(item));
    }
    return keys;
}
function buildSessionFromDeployed(runtime, deployed, contractAddress) {
    let queueTail = Promise.resolve();
    const runSerialized = async (setupWitnesses, fn) => {
        const next = queueTail.then(async () => {
            setupWitnesses();
            try {
                return await fn();
            }
            finally {
                runtime.slot.adminSecret = undefined;
                runtime.slot.policyLeaf = undefined;
                runtime.slot.merklePath = undefined;
                runtime.slot.actionWitness = undefined;
                runtime.slot.auditWitness = undefined;
            }
        });
        queueTail = next.catch(() => { });
        return next;
    };
    return {
        contractAddress,
        networkId: runtime.networkId,
        async registerPolicy({ leaf, adminSecret }) {
            const compactLeaf = toCompactPolicyLeaf(leaf);
            const leafHash = computeCompactPolicyLeafHash(compactLeaf);
            const { txResult, beforeFirstFree, afterState } = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
                runtime.slot.policyLeaf = compactLeaf;
            }, async () => {
                const pre = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
                const beforeFirstFree = pre.ledgerState.policy_tree.firstFree();
                const txResult = await deployed.callTx.register_policy(compactLeaf);
                const afterState = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
                return { txResult, beforeFirstFree, afterState };
            });
            const leafIndex = Number(beforeFirstFree);
            const policyRoot = digestToHex(afterState.ledgerState.policy_tree.root());
            const blockHeight = txResult.public?.blockHeight ?? afterState.blockHeight ?? 0;
            return {
                leafHash,
                leafIndex,
                txId: String(txResult.public.txId),
                blockHeight,
                policyRoot
            };
        },
        async authorizeAndConsumeAction(params) {
            const compactLeaf = toCompactPolicyLeaf(params.leaf);
            const compactMerklePath = toCompactMerklePath(params.merklePath);
            const compactActionWitness = toCompactActionRequestWitness(params.actionWitness);
            const txResult = await runSerialized(() => {
                runtime.slot.policyLeaf = compactLeaf;
                runtime.slot.merklePath = compactMerklePath;
                runtime.slot.actionWitness = compactActionWitness;
            }, () => deployed.callTx.authorize_and_consume_action(hexToBytes32(params.publicPolicyId), hexToBytes32(params.publicAgentId), hexToBytes32(params.publicNullifier), BigInt(params.publicActionCost), BigInt(params.publicEpoch), hexToBytes32(params.publicConnectorIdHash)));
            const actionCommitBytes = txResult.private?.result;
            const actionCommit = actionCommitBytes instanceof Uint8Array
                ? bytes32ToHex(actionCommitBytes)
                : computeCompactActionCommitHash({
                    policyId: params.publicPolicyId,
                    leafHash: computeCompactPolicyLeafHash(compactLeaf),
                    requestedMask: compactActionWitness.requested_mask,
                    requestedRecords: Number(compactActionWitness.requested_records),
                    isMutation: compactActionWitness.is_mutation,
                    actionParamsHash: compactActionWitness.action_params_hash,
                    nullifier: params.publicNullifier
                });
            return {
                actionCommit,
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0),
                contractAddress,
                epoch: BigInt(params.publicEpoch)
            };
        },
        async recordSelectiveDisclosureAudit(params) {
            const compactLeaf = toCompactPolicyLeaf(params.leaf);
            const compactAudit = toCompactAuditWitness(params.auditWitness);
            const txResult = await runSerialized(() => {
                runtime.slot.policyLeaf = compactLeaf;
                runtime.slot.auditWitness = compactAudit;
            }, () => deployed.callTx.record_selective_disclosure_audit(hexToBytes32(params.publicNullifier), hexToBytes32(params.publicDisclosureClaim), hexToBytes32(params.publicAuditCommitment)));
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0),
                contractAddress,
                disclosureClaim: normalizeHex32(params.publicDisclosureClaim),
                auditCommitment: normalizeHex32(params.publicAuditCommitment)
            };
        },
        async tripKillSwitch(adminSecret) {
            const txResult = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
            }, () => deployed.callTx.trip_kill_switch());
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0)
            };
        },
        async restoreKillSwitch(adminSecret) {
            const txResult = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
            }, () => deployed.callTx.restore_kill_switch());
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0)
            };
        },
        async revokePolicy(policyIdBytes32, adminSecret) {
            const txResult = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
            }, () => deployed.callTx.revoke_policy(hexToBytes32(policyIdBytes32)));
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0)
            };
        },
        async revokeAgent(agentIdBytes32, adminSecret) {
            const txResult = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
            }, () => deployed.callTx.revoke_agent(hexToBytes32(agentIdBytes32)));
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? 0)
            };
        },
        async advanceEpoch(adminSecret) {
            const txResult = await runSerialized(() => {
                runtime.slot.adminSecret = secretInputToBytes32(adminSecret);
            }, () => deployed.callTx.advance_epoch());
            const state = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
            return {
                txId: String(txResult.public.txId),
                blockHeight: Number(txResult.public.blockHeight ?? state.blockHeight ?? 0),
                currentEpoch: state.ledgerState.current_epoch
            };
        },
        async queryContractState() {
            const { ledgerState, blockHeight, zkVerifyingKeyHash } = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
            return {
                contractAddress,
                networkId: runtime.networkId,
                blockHeight,
                globalKillSwitch: Boolean(ledgerState.global_kill_switch),
                currentEpoch: BigInt(ledgerState.current_epoch),
                policyRoot: digestToHex(ledgerState.policy_tree.root()),
                verificationCounter: BigInt(ledgerState.verification_counter),
                blockedOrRevokedCounter: BigInt(ledgerState.blocked_or_revoked_counter),
                revokedPolicies: collectSetBytes32(ledgerState.revoked_policies),
                revokedAgents: collectSetBytes32(ledgerState.revoked_agents),
                zkVerifyingKeyHash
            };
        },
        async verifyDisclosureClaim({ nullifier, expectedClaim }) {
            const { ledgerState, blockHeight } = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
            const keyBytes = hexToBytes32(nullifier);
            const expectedHex = normalizeHex32(expectedClaim);
            const exists = ledgerState.disclosure_claims.member(keyBytes);
            const onChainClaim = exists ? bytes32ToHex(ledgerState.disclosure_claims.lookup(keyBytes)) : null;
            return {
                verified: onChainClaim !== null && onChainClaim === expectedHex,
                onChainClaim,
                blockHeight,
                contractAddress
            };
        },
        close: () => runtime.close()
    };
}
export async function deployKeyholeEnforcer(params) {
    const runtime = await createMidnightRuntime(params);
    try {
        const adminCommitmentHex = computeCompactAdminCommitment(params.adminSecret);
        const adminCommitmentBytes = hexToBytes32(adminCommitmentHex);
        const privateStateId = params.privateStateId ?? 'keyhole-enforcer-v2';
        const deployed = await deployContract(runtime.providers, {
            compiledContract: runtime.compiledContract,
            privateStateId,
            initialPrivateState: { initialized: true },
            args: [adminCommitmentBytes],
            ...(params.signingKey ? { signingKey: params.signingKey } : {})
        });
        const contractAddress = String(deployed.deployTxData.public.contractAddress);
        const deployTxId = String(deployed.deployTxData.public.txId);
        const blockHeight = Number(deployed.deployTxData.public.blockHeight ?? 0);
        const state = await readLiveLedgerState(runtime.publicDataProvider, contractAddress);
        const policyRoot = digestToHex(state.ledgerState.policy_tree.root());
        const session = buildSessionFromDeployed(runtime, deployed, contractAddress);
        return {
            contractAddress,
            deployTxId,
            blockHeight,
            policyRoot,
            adminCommitment: adminCommitmentHex,
            networkId: runtime.networkId,
            session
        };
    }
    catch (err) {
        await runtime.close().catch(() => { });
        throw err;
    }
}
export async function createDeployedContractSession(params) {
    const runtime = await createMidnightRuntime(params);
    try {
        const privateStateId = params.privateStateId ?? 'keyhole-enforcer-v2';
        const deployed = await findDeployedContract(runtime.providers, {
            compiledContract: runtime.compiledContract,
            contractAddress: params.contractAddress,
            privateStateId,
            initialPrivateState: { initialized: true }
        });
        return buildSessionFromDeployed(runtime, deployed, params.contractAddress);
    }
    catch (err) {
        await runtime.close().catch(() => { });
        throw err;
    }
}
//# sourceMappingURL=proof-helper.js.map