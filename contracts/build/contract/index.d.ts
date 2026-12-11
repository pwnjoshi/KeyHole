import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export type PolicyLeaf = { policy_id: Uint8Array;
                           connector_id_hash: Uint8Array;
                           allowed_mask: boolean[];
                           max_records: bigint;
                           min_allowed_timestamp: bigint;
                           budget_cap: bigint;
                           allow_mutation: boolean
                         };

export type BudgetKey = { agent_id: Uint8Array;
                          policy_id: Uint8Array;
                          epoch: bigint
                        };

export type ActionRequestWitness = { agent_secret: Uint8Array;
                                     nonce: Uint8Array;
                                     requested_mask: boolean[];
                                     requested_records: bigint;
                                     oldest_record_timestamp: bigint;
                                     action_cost: bigint;
                                     is_mutation: boolean;
                                     action_params_hash: Uint8Array
                                   };

export type ActionCommit = { policy_id: Uint8Array;
                             leaf_hash: Uint8Array;
                             requested_mask: boolean[];
                             requested_records: bigint;
                             is_mutation: boolean;
                             action_params_hash: Uint8Array;
                             nullifier: Uint8Array
                           };

export type AuditWitness = { raw_upstream_hash: Uint8Array;
                             redacted_payload_hash: Uint8Array;
                             delivered_mask: boolean[];
                             delivered_records: bigint;
                             actual_oldest_record_timestamp: bigint;
                             requested_mask: boolean[];
                             requested_records: bigint;
                             is_mutation: boolean;
                             action_params_hash: Uint8Array;
                             compliance_tag: Uint8Array;
                             auditor_salt: Uint8Array
                           };

export type Witnesses<PS> = {
  get_admin_secret(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  get_policy_leaf(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, PolicyLeaf];
  get_policy_merkle_path(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, { leaf: Uint8Array,
                                                                                       path: { sibling: { field: bigint
                                                                                                        },
                                                                                               goes_left: boolean
                                                                                             }[]
                                                                                     }];
  get_action_witness(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, ActionRequestWitness];
  get_audit_witness(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, AuditWitness];
}

export type ImpureCircuits<PS> = {
  register_policy(context: __compactRuntime.CircuitContext<PS>,
                  leaf_0: PolicyLeaf): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  authorize_and_consume_action(context: __compactRuntime.CircuitContext<PS>,
                               public_policy_id_0: Uint8Array,
                               public_agent_id_0: Uint8Array,
                               public_nullifier_0: Uint8Array,
                               public_action_cost_0: bigint,
                               public_epoch_0: bigint,
                               public_connector_id_hash_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  record_selective_disclosure_audit(context: __compactRuntime.CircuitContext<PS>,
                                    public_nullifier_0: Uint8Array,
                                    public_disclosure_claim_0: Uint8Array,
                                    public_audit_commitment_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  trip_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  restore_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_policy(context: __compactRuntime.CircuitContext<PS>,
                policy_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_agent(context: __compactRuntime.CircuitContext<PS>,
               agent_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  advance_epoch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
}

export type ProvableCircuits<PS> = {
  register_policy(context: __compactRuntime.CircuitContext<PS>,
                  leaf_0: PolicyLeaf): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  authorize_and_consume_action(context: __compactRuntime.CircuitContext<PS>,
                               public_policy_id_0: Uint8Array,
                               public_agent_id_0: Uint8Array,
                               public_nullifier_0: Uint8Array,
                               public_action_cost_0: bigint,
                               public_epoch_0: bigint,
                               public_connector_id_hash_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  record_selective_disclosure_audit(context: __compactRuntime.CircuitContext<PS>,
                                    public_nullifier_0: Uint8Array,
                                    public_disclosure_claim_0: Uint8Array,
                                    public_audit_commitment_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  trip_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  restore_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_policy(context: __compactRuntime.CircuitContext<PS>,
                policy_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_agent(context: __compactRuntime.CircuitContext<PS>,
               agent_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  advance_epoch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  register_policy(context: __compactRuntime.CircuitContext<PS>,
                  leaf_0: PolicyLeaf): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  authorize_and_consume_action(context: __compactRuntime.CircuitContext<PS>,
                               public_policy_id_0: Uint8Array,
                               public_agent_id_0: Uint8Array,
                               public_nullifier_0: Uint8Array,
                               public_action_cost_0: bigint,
                               public_epoch_0: bigint,
                               public_connector_id_hash_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  record_selective_disclosure_audit(context: __compactRuntime.CircuitContext<PS>,
                                    public_nullifier_0: Uint8Array,
                                    public_disclosure_claim_0: Uint8Array,
                                    public_audit_commitment_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  trip_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  restore_kill_switch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_policy(context: __compactRuntime.CircuitContext<PS>,
                policy_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  revoke_agent(context: __compactRuntime.CircuitContext<PS>,
               agent_id_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  advance_epoch(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
}

export type Ledger = {
  readonly admin_commitment: Uint8Array;
  readonly global_kill_switch: boolean;
  readonly current_epoch: bigint;
  policy_tree: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  revoked_policies: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  revoked_agents: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  used_nullifiers: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  agent_epoch_spend: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): bigint;
    [Symbol.iterator](): Iterator<[Uint8Array, bigint]>
  };
  pending_actions: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): Uint8Array;
    [Symbol.iterator](): Iterator<[Uint8Array, Uint8Array]>
  };
  audit_commitments: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): Uint8Array;
    [Symbol.iterator](): Iterator<[Uint8Array, Uint8Array]>
  };
  disclosure_claims: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): Uint8Array;
    [Symbol.iterator](): Iterator<[Uint8Array, Uint8Array]>
  };
  readonly verification_counter: bigint;
  readonly blocked_or_revoked_counter: bigint;
}

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>,
               init_admin_commitment_0: Uint8Array): Promise<__compactRuntime.ConstructorResult<PS>>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
export declare const expectedVk: Record<string, string>;
export declare const circuitSignatures: __compactRuntime.CircuitSignatures;
export declare const declaredInterfaces: __compactRuntime.DeclaredInterfaces;
