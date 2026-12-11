import crypto from 'node:crypto';
import * as KeyholeContracts from '@keyhole/contracts';
import {
  MidnightTransport,
  MidnightHealthStatus,
  MidnightPolicyRejectedError,
  MidnightUnavailableError,
  OnChainContractState,
  PolicyLeafData,
  MerklePathData,
  ActionRequestWitnessData,
  AuditWitnessData,
  PolicyMerkleTree,
  computePolicyLeafHash,
  computeActionCommitHash,
  computeDisclosureClaimHash,
  computeAuditCommitmentHash,
  deriveAgentId,
  deriveNullifier,
  stringToBytes32Hex,
  toHex32
} from '../src/proof-client.js';

export interface TestTransportFaults {
  unavailable?: boolean;
  failPhase2?: boolean;
  failPhase4?: boolean;
  txDelayMs?: number;
}

/**
 * Deterministic in-process Midnight contract verifier for isolated unit/adversarial tests.
 * Enforces all 5 Compact circuit invariants (Merkle membership, Vector<32, Boolean> subset,
 * nullifier replay, epoch-scoped cumulative budget, kill switch/revocations, and Phase 4
 * ActionCommit + selective-disclosure verification) without residing in production src/.
 */
export class InProcessMidnightTestTransport implements MidnightTransport {
  public readonly contractAddress: string;
  public readonly networkId = 'undeployed';

  private adminCommitment: string;
  private globalKillSwitch = false;
  private currentEpoch = 1n;
  private blockHeight = 10;
  private policyTree = new PolicyMerkleTree();
  private leafCount = 0;
  private revokedPolicies = new Set<string>();
  private revokedAgents = new Set<string>();
  private usedNullifiers = new Set<string>();
  private agentEpochSpend = new Map<string, bigint>();
  private pendingActions = new Map<string, string>();
  private auditCommitments = new Map<string, string>();
  private disclosureClaims = new Map<string, string>();
  private verificationCounter = 0n;
  private blockedCounter = 0n;

  public activeCalls = 0;
  public maxConcurrentCalls = 0;
  public faults: TestTransportFaults = {};

  constructor(
    adminSecret: string,
    contractAddress = '0200000000000000000000000000000000000000000000000000000000000001'
  ) {
    this.contractAddress = contractAddress;
    this.adminCommitment = KeyholeContracts.computeCompactAdminCommitment(adminSecret);
  }

  private nextTxId(tag: string): string {
    this.blockHeight++;
    return toHex32(
      crypto
        .createHash('sha256')
        .update(`${tag}:${this.blockHeight}:${crypto.randomBytes(8).toString('hex')}`)
        .digest()
    );
  }

  private assertAdmin(adminSecret: string): void {
    if (KeyholeContracts.computeCompactAdminCommitment(adminSecret) !== this.adminCommitment) {
      throw new MidnightPolicyRejectedError('Unauthorized: invalid admin secret', 403);
    }
  }

  private async simulateStep(): Promise<void> {
    this.activeCalls++;
    if (this.activeCalls > this.maxConcurrentCalls) {
      this.maxConcurrentCalls = this.activeCalls;
    }
    try {
      if (this.faults.txDelayMs && this.faults.txDelayMs > 0) {
        await new Promise((r) => setTimeout(r, this.faults.txDelayMs));
      }
      if (this.faults.unavailable) {
        throw new MidnightUnavailableError('Simulated Midnight proof server / node outage');
      }
    } finally {
      this.activeCalls--;
    }
  }

  public async healthCheck(): Promise<MidnightHealthStatus> {
    if (this.faults.unavailable) {
      return {
        nodeOk: false,
        indexerOk: false,
        proofServerOk: false,
        contractFound: false,
        blockHeight: null
      };
    }
    return {
      nodeOk: true,
      indexerOk: true,
      proofServerOk: true,
      contractFound: true,
      blockHeight: this.blockHeight,
      policyRoot: this.policyTree.getRoot()
    };
  }

  public async registerPolicy(params: { leaf: PolicyLeafData; adminSecret: string }) {
    await this.simulateStep();
    this.assertAdmin(params.adminSecret);

    const leafHash = computePolicyLeafHash(params.leaf);
    const leafIndex = this.leafCount++;
    this.policyTree.setLeaf(leafIndex, leafHash);
    const txId = this.nextTxId('register_policy');

    return {
      leafHash,
      leafIndex,
      txId,
      blockHeight: this.blockHeight,
      policyRoot: this.policyTree.getRoot()
    };
  }

  public async authorizeAndConsumeAction(params: {
    publicPolicyId: string;
    publicAgentId: string;
    publicNullifier: string;
    publicActionCost: bigint;
    publicEpoch: bigint;
    publicConnectorIdHash: string;
    leaf: PolicyLeafData;
    merklePath: MerklePathData;
    actionWitness: ActionRequestWitnessData;
  }) {
    await this.simulateStep();

    if (this.faults.failPhase2) {
      throw new MidnightPolicyRejectedError('Injected Phase 2 circuit failure', 403);
    }

    if (this.globalKillSwitch) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError('Emergency kill switch active', 423, 'GLOBAL_KILL_SWITCH_ACTIVE');
    }
    if (this.revokedPolicies.has(params.publicPolicyId)) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError('Policy revoked on-chain', 403, 'REVOKED_ON_CHAIN');
    }
    if (this.revokedAgents.has(params.publicAgentId)) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError('Agent revoked on-chain', 403, 'REVOKED_ON_CHAIN');
    }
    if (params.publicEpoch !== this.currentEpoch) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError(
        `Stale epoch ${params.publicEpoch} (current ${this.currentEpoch})`,
        403
      );
    }

    if (params.leaf.policyId !== params.publicPolicyId) {
      throw new MidnightPolicyRejectedError('Policy ID mismatch', 403);
    }
    if (params.leaf.connectorIdHash !== params.publicConnectorIdHash) {
      throw new MidnightPolicyRejectedError('Connector ID mismatch', 403);
    }

    const leafHash = computePolicyLeafHash(params.leaf);
    if (params.merklePath.leaf !== leafHash) {
      throw new MidnightPolicyRejectedError('Merkle leaf mismatch', 403);
    }
    if (!PolicyMerkleTree.verifyPath(params.merklePath, this.policyTree.getRoot())) {
      throw new MidnightPolicyRejectedError('Invalid policy Merkle proof', 403);
    }

    const req = params.actionWitness;
    if (deriveAgentId(req.agentSecret) !== params.publicAgentId) {
      throw new MidnightPolicyRejectedError('Agent identity mismatch', 403);
    }

    for (let i = 0; i < 32; i++) {
      if (req.requestedMask[i] && !params.leaf.allowedMask[i]) {
        this.blockedCounter++;
        throw new MidnightPolicyRejectedError(
          `Scope violation: bit ${i} requested outside policy allowed_mask`,
          403,
          'SCOPE_VIOLATION'
        );
      }
    }

    if (req.requestedRecords > params.leaf.maxRecords) {
      throw new MidnightPolicyRejectedError('Record limit exceeded', 403);
    }
    if (req.oldestRecordTimestamp < params.leaf.minAllowedTimestamp) {
      throw new MidnightPolicyRejectedError('Requested recency bound violated', 403);
    }
    if (req.isMutation && !params.leaf.allowMutation) {
      throw new MidnightPolicyRejectedError('Mutation not permitted by policy', 403);
    }
    if (req.actionCost !== params.publicActionCost) {
      throw new MidnightPolicyRejectedError('Cost witness mismatch', 403);
    }

    const expectedNullifier = deriveNullifier(req.agentSecret, params.publicPolicyId, req.nonce);
    if (expectedNullifier !== params.publicNullifier) {
      throw new MidnightPolicyRejectedError('Nullifier preimage mismatch', 403);
    }
    if (this.usedNullifiers.has(params.publicNullifier)) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError('Replay detected: nullifier already used', 403, 'NULLIFIER_REPLAY_REJECTED');
    }

    const budgetKey = `${params.publicAgentId}:${params.publicPolicyId}:${params.publicEpoch.toString()}`;
    const prevSpend = this.agentEpochSpend.get(budgetKey) ?? 0n;
    const nextSpend = prevSpend + req.actionCost;
    if (nextSpend > params.leaf.budgetCap) {
      this.blockedCounter++;
      throw new MidnightPolicyRejectedError(
        `Cumulative budget/rate limit exceeded (${nextSpend} > ${params.leaf.budgetCap})`,
        403,
        'BUDGET_EXCEEDED'
      );
    }

    // Mutate simulated on-chain ledger state atomically
    this.usedNullifiers.add(params.publicNullifier);
    this.agentEpochSpend.set(budgetKey, nextSpend);

    const actionCommit = computeActionCommitHash({
      policyId: params.publicPolicyId,
      leafHash,
      requestedMask: req.requestedMask,
      requestedRecords: req.requestedRecords,
      isMutation: req.isMutation,
      actionParamsHash: req.actionParamsHash,
      nullifier: params.publicNullifier
    });

    this.pendingActions.set(params.publicNullifier, actionCommit);
    this.verificationCounter++;
    const txId = this.nextTxId('authorize_and_consume_action');

    return {
      actionCommit,
      txId,
      blockHeight: this.blockHeight,
      contractAddress: this.contractAddress,
      epoch: this.currentEpoch
    };
  }

  public async recordSelectiveDisclosureAudit(params: {
    publicNullifier: string;
    publicDisclosureClaim: string;
    publicAuditCommitment: string;
    leaf: PolicyLeafData;
    auditWitness: AuditWitnessData;
  }) {
    await this.simulateStep();

    if (this.faults.failPhase4) {
      throw new MidnightPolicyRejectedError('Injected Phase 4 selective-disclosure failure', 403);
    }

    const storedCommit = this.pendingActions.get(params.publicNullifier);
    if (!storedCommit) {
      throw new MidnightPolicyRejectedError('Missing Phase 2 pending_actions entry', 403);
    }
    if (
      this.auditCommitments.has(params.publicNullifier) ||
      this.disclosureClaims.has(params.publicNullifier)
    ) {
      throw new MidnightPolicyRejectedError('Audit already recorded for nullifier', 403);
    }

    const leafHash = computePolicyLeafHash(params.leaf);
    const expectedCommit = computeActionCommitHash({
      policyId: params.leaf.policyId,
      leafHash,
      requestedMask: params.auditWitness.requestedMask,
      requestedRecords: params.auditWitness.requestedRecords,
      isMutation: params.auditWitness.isMutation,
      actionParamsHash: params.auditWitness.actionParamsHash,
      nullifier: params.publicNullifier
    });

    if (storedCommit !== expectedCommit) {
      throw new MidnightPolicyRejectedError('ActionCommit mismatch in Phase 4 audit', 403);
    }

    for (let i = 0; i < 32; i++) {
      if (params.auditWitness.deliveredMask[i] && !params.auditWitness.requestedMask[i]) {
        throw new MidnightPolicyRejectedError('Delivered field was not requested', 403);
      }
      if (params.auditWitness.deliveredMask[i] && !params.leaf.allowedMask[i]) {
        throw new MidnightPolicyRejectedError('Delivered field violates policy', 403);
      }
    }

    if (params.auditWitness.deliveredRecords > params.auditWitness.requestedRecords) {
      throw new MidnightPolicyRejectedError('Delivered records exceed request', 403);
    }
    if (params.auditWitness.deliveredRecords > params.leaf.maxRecords) {
      throw new MidnightPolicyRejectedError('Delivered records exceed policy', 403);
    }
    if (params.auditWitness.actualOldestRecordTimestamp < params.leaf.minAllowedTimestamp) {
      throw new MidnightPolicyRejectedError('Post-fetch record violates recency window', 403);
    }

    const expectedClaim = computeDisclosureClaimHash({
      nullifier: params.publicNullifier,
      complianceTag: params.auditWitness.complianceTag,
      redactedPayloadHash: params.auditWitness.redactedPayloadHash
    });
    if (expectedClaim !== params.publicDisclosureClaim) {
      throw new MidnightPolicyRejectedError('Disclosure claim mismatch', 403);
    }

    const expectedAudit = computeAuditCommitmentHash(params.auditWitness);
    if (expectedAudit !== params.publicAuditCommitment) {
      throw new MidnightPolicyRejectedError('Audit commitment mismatch', 403);
    }

    this.auditCommitments.set(params.publicNullifier, params.publicAuditCommitment);
    this.disclosureClaims.set(params.publicNullifier, params.publicDisclosureClaim);
    const txId = this.nextTxId('record_selective_disclosure_audit');

    return {
      txId,
      blockHeight: this.blockHeight,
      contractAddress: this.contractAddress,
      disclosureClaim: params.publicDisclosureClaim,
      auditCommitment: params.publicAuditCommitment
    };
  }

  public async tripKillSwitch(adminSecret: string) {
    await this.simulateStep();
    this.assertAdmin(adminSecret);
    this.globalKillSwitch = true;
    this.blockedCounter++;
    return { txId: this.nextTxId('trip_kill_switch'), blockHeight: this.blockHeight };
  }

  public async restoreKillSwitch(adminSecret: string) {
    await this.simulateStep();
    this.assertAdmin(adminSecret);
    this.globalKillSwitch = false;
    return { txId: this.nextTxId('restore_kill_switch'), blockHeight: this.blockHeight };
  }

  public async revokePolicy(policyIdBytes32: string, adminSecret: string) {
    await this.simulateStep();
    this.assertAdmin(adminSecret);
    this.revokedPolicies.add(policyIdBytes32);
    this.blockedCounter++;
    return { txId: this.nextTxId('revoke_policy'), blockHeight: this.blockHeight };
  }

  public async revokeAgent(agentIdBytes32: string, adminSecret: string) {
    await this.simulateStep();
    this.assertAdmin(adminSecret);
    this.revokedAgents.add(agentIdBytes32);
    this.blockedCounter++;
    return { txId: this.nextTxId('revoke_agent'), blockHeight: this.blockHeight };
  }

  public async advanceEpoch(adminSecret: string) {
    await this.simulateStep();
    this.assertAdmin(adminSecret);
    this.currentEpoch++;
    return {
      txId: this.nextTxId('advance_epoch'),
      blockHeight: this.blockHeight,
      currentEpoch: this.currentEpoch
    };
  }

  public async queryContractState(): Promise<OnChainContractState> {
    if (this.faults.unavailable) {
      throw new MidnightUnavailableError('Simulated Midnight indexer unavailable');
    }
    return {
      contractAddress: this.contractAddress,
      networkId: this.networkId,
      blockHeight: this.blockHeight,
      globalKillSwitch: this.globalKillSwitch,
      currentEpoch: this.currentEpoch,
      policyRoot: this.policyTree.getRoot(),
      verificationCounter: this.verificationCounter,
      blockedOrRevokedCounter: this.blockedCounter,
      revokedPolicies: Array.from(this.revokedPolicies),
      revokedAgents: Array.from(this.revokedAgents),
      zkVerifyingKeyHash: '0x' + 'ab'.repeat(32)
    };
  }

  public async verifyDisclosureClaim(params: { nullifier: string; expectedClaim: string }) {
    if (this.faults.unavailable) {
      throw new MidnightUnavailableError('Simulated Midnight indexer unavailable');
    }
    const onChainClaim = this.disclosureClaims.get(params.nullifier) ?? null;
    return {
      verified: Boolean(onChainClaim && onChainClaim === params.expectedClaim),
      onChainClaim,
      blockHeight: this.blockHeight,
      contractAddress: this.contractAddress
    };
  }
}
