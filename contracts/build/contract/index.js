import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
__compactRuntime.checkRuntimeVersion('0.21.0');

const _descriptor_0 = new __compactRuntime.CompactTypeBytes(32);

const _descriptor_1 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

const _descriptor_2 = new __compactRuntime.CompactTypeUnsignedInteger(65535n, 2);

const _descriptor_3 = __compactRuntime.CompactTypeBoolean;

const _descriptor_4 = __compactRuntime.CompactTypeField;

class _MerkleTreeDigest_0 {
  alignment() {
    return _descriptor_4.alignment();
  }
  fromValue(value_0) {
    return {
      field: _descriptor_4.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.field);
  }
}

const _descriptor_5 = new _MerkleTreeDigest_0();

const _descriptor_6 = new __compactRuntime.CompactTypeVector(32, _descriptor_3);

const _descriptor_7 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

class _AuditWitness_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_1.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_3.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment()))))))))));
  }
  fromValue(value_0) {
    return {
      raw_upstream_hash: _descriptor_0.fromValue(value_0),
      redacted_payload_hash: _descriptor_0.fromValue(value_0),
      delivered_mask: _descriptor_6.fromValue(value_0),
      delivered_records: _descriptor_7.fromValue(value_0),
      actual_oldest_record_timestamp: _descriptor_1.fromValue(value_0),
      requested_mask: _descriptor_6.fromValue(value_0),
      requested_records: _descriptor_7.fromValue(value_0),
      is_mutation: _descriptor_3.fromValue(value_0),
      action_params_hash: _descriptor_0.fromValue(value_0),
      compliance_tag: _descriptor_0.fromValue(value_0),
      auditor_salt: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.raw_upstream_hash).concat(_descriptor_0.toValue(value_0.redacted_payload_hash).concat(_descriptor_6.toValue(value_0.delivered_mask).concat(_descriptor_7.toValue(value_0.delivered_records).concat(_descriptor_1.toValue(value_0.actual_oldest_record_timestamp).concat(_descriptor_6.toValue(value_0.requested_mask).concat(_descriptor_7.toValue(value_0.requested_records).concat(_descriptor_3.toValue(value_0.is_mutation).concat(_descriptor_0.toValue(value_0.action_params_hash).concat(_descriptor_0.toValue(value_0.compliance_tag).concat(_descriptor_0.toValue(value_0.auditor_salt)))))))))));
  }
}

const _descriptor_8 = new _AuditWitness_0();

class _PolicyLeaf_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_3.alignment()))))));
  }
  fromValue(value_0) {
    return {
      policy_id: _descriptor_0.fromValue(value_0),
      connector_id_hash: _descriptor_0.fromValue(value_0),
      allowed_mask: _descriptor_6.fromValue(value_0),
      max_records: _descriptor_7.fromValue(value_0),
      min_allowed_timestamp: _descriptor_1.fromValue(value_0),
      budget_cap: _descriptor_1.fromValue(value_0),
      allow_mutation: _descriptor_3.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.policy_id).concat(_descriptor_0.toValue(value_0.connector_id_hash).concat(_descriptor_6.toValue(value_0.allowed_mask).concat(_descriptor_7.toValue(value_0.max_records).concat(_descriptor_1.toValue(value_0.min_allowed_timestamp).concat(_descriptor_1.toValue(value_0.budget_cap).concat(_descriptor_3.toValue(value_0.allow_mutation)))))));
  }
}

const _descriptor_9 = new _PolicyLeaf_0();

class _MerkleTreePathEntry_0 {
  alignment() {
    return _descriptor_5.alignment().concat(_descriptor_3.alignment());
  }
  fromValue(value_0) {
    return {
      sibling: _descriptor_5.fromValue(value_0),
      goes_left: _descriptor_3.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_5.toValue(value_0.sibling).concat(_descriptor_3.toValue(value_0.goes_left));
  }
}

const _descriptor_10 = new _MerkleTreePathEntry_0();

const _descriptor_11 = new __compactRuntime.CompactTypeVector(16, _descriptor_10);

class _MerkleTreePath_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_11.alignment());
  }
  fromValue(value_0) {
    return {
      leaf: _descriptor_0.fromValue(value_0),
      path: _descriptor_11.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.leaf).concat(_descriptor_11.toValue(value_0.path));
  }
}

const _descriptor_12 = new _MerkleTreePath_0();

class _ActionRequestWitness_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_3.alignment().concat(_descriptor_0.alignment())))))));
  }
  fromValue(value_0) {
    return {
      agent_secret: _descriptor_0.fromValue(value_0),
      nonce: _descriptor_0.fromValue(value_0),
      requested_mask: _descriptor_6.fromValue(value_0),
      requested_records: _descriptor_7.fromValue(value_0),
      oldest_record_timestamp: _descriptor_1.fromValue(value_0),
      action_cost: _descriptor_1.fromValue(value_0),
      is_mutation: _descriptor_3.fromValue(value_0),
      action_params_hash: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.agent_secret).concat(_descriptor_0.toValue(value_0.nonce).concat(_descriptor_6.toValue(value_0.requested_mask).concat(_descriptor_7.toValue(value_0.requested_records).concat(_descriptor_1.toValue(value_0.oldest_record_timestamp).concat(_descriptor_1.toValue(value_0.action_cost).concat(_descriptor_3.toValue(value_0.is_mutation).concat(_descriptor_0.toValue(value_0.action_params_hash))))))));
  }
}

const _descriptor_13 = new _ActionRequestWitness_0();

const _descriptor_14 = new __compactRuntime.CompactTypeVector(3, _descriptor_0);

class _ActionCommit_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_3.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment()))))));
  }
  fromValue(value_0) {
    return {
      policy_id: _descriptor_0.fromValue(value_0),
      leaf_hash: _descriptor_0.fromValue(value_0),
      requested_mask: _descriptor_6.fromValue(value_0),
      requested_records: _descriptor_7.fromValue(value_0),
      is_mutation: _descriptor_3.fromValue(value_0),
      action_params_hash: _descriptor_0.fromValue(value_0),
      nullifier: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.policy_id).concat(_descriptor_0.toValue(value_0.leaf_hash).concat(_descriptor_6.toValue(value_0.requested_mask).concat(_descriptor_7.toValue(value_0.requested_records).concat(_descriptor_3.toValue(value_0.is_mutation).concat(_descriptor_0.toValue(value_0.action_params_hash).concat(_descriptor_0.toValue(value_0.nullifier)))))));
  }
}

const _descriptor_15 = new _ActionCommit_0();

class _BudgetKey_0 {
  alignment() {
    return _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_1.alignment()));
  }
  fromValue(value_0) {
    return {
      agent_id: _descriptor_0.fromValue(value_0),
      policy_id: _descriptor_0.fromValue(value_0),
      epoch: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.agent_id).concat(_descriptor_0.toValue(value_0.policy_id).concat(_descriptor_1.toValue(value_0.epoch)));
  }
}

const _descriptor_16 = new _BudgetKey_0();

const _descriptor_17 = new __compactRuntime.CompactTypeBytes(6);

class _LeafPreimage_0 {
  alignment() {
    return _descriptor_17.alignment().concat(_descriptor_0.alignment());
  }
  fromValue(value_0) {
    return {
      domain_sep: _descriptor_17.fromValue(value_0),
      data: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_17.toValue(value_0.domain_sep).concat(_descriptor_0.toValue(value_0.data));
  }
}

const _descriptor_18 = new _LeafPreimage_0();

const _descriptor_19 = new __compactRuntime.CompactTypeVector(2, _descriptor_4);

class _Either_0 {
  alignment() {
    return _descriptor_3.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_3.fromValue(value_0),
      left: _descriptor_0.fromValue(value_0),
      right: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_3.toValue(value_0.is_left).concat(_descriptor_0.toValue(value_0.left).concat(_descriptor_0.toValue(value_0.right)));
  }
}

const _descriptor_20 = new _Either_0();

const _descriptor_21 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

class _ContractAddress_0 {
  alignment() {
    return _descriptor_0.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.bytes);
  }
}

const _descriptor_22 = new _ContractAddress_0();

class _UserAddress_0 {
  alignment() {
    return _descriptor_0.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_0.toValue(value_0.bytes);
  }
}

const _descriptor_23 = new _UserAddress_0();

class _Either_1 {
  alignment() {
    return _descriptor_3.alignment().concat(_descriptor_22.alignment().concat(_descriptor_23.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_3.fromValue(value_0),
      left: _descriptor_22.fromValue(value_0),
      right: _descriptor_23.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_3.toValue(value_0.is_left).concat(_descriptor_22.toValue(value_0.left).concat(_descriptor_23.toValue(value_0.right)));
  }
}

const _descriptor_24 = new _Either_1();

class _Maybe_0 {
  alignment() {
    return _descriptor_3.alignment().concat(_descriptor_24.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_3.fromValue(value_0),
      value: _descriptor_24.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_3.toValue(value_0.is_some).concat(_descriptor_24.toValue(value_0.value));
  }
}

const _descriptor_25 = new _Maybe_0();

const _descriptor_26 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

export class Contract {
  witnesses;
  constructor(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract constructor: expected 1 argument, received ${args_0.length}`);
    }
    const witnesses_0 = args_0[0];
    if (typeof(witnesses_0) !== 'object') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor is not an object');
    }
    if (typeof(witnesses_0.get_admin_secret) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named get_admin_secret');
    }
    if (typeof(witnesses_0.get_policy_leaf) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named get_policy_leaf');
    }
    if (typeof(witnesses_0.get_policy_merkle_path) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named get_policy_merkle_path');
    }
    if (typeof(witnesses_0.get_action_witness) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named get_action_witness');
    }
    if (typeof(witnesses_0.get_audit_witness) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named get_audit_witness');
    }
    this.witnesses = witnesses_0;
    this.circuits = {
      register_policy: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`register_policy: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const leaf_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('register_policy',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 113 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(leaf_0) === 'object' && leaf_0.policy_id.buffer instanceof ArrayBuffer && leaf_0.policy_id.BYTES_PER_ELEMENT === 1 && leaf_0.policy_id.length === 32 && leaf_0.connector_id_hash.buffer instanceof ArrayBuffer && leaf_0.connector_id_hash.BYTES_PER_ELEMENT === 1 && leaf_0.connector_id_hash.length === 32 && Array.isArray(leaf_0.allowed_mask) && leaf_0.allowed_mask.length === 32 && leaf_0.allowed_mask.every((t) => typeof(t) === 'boolean') && typeof(leaf_0.max_records) === 'bigint' && leaf_0.max_records >= 0n && leaf_0.max_records <= 4294967295n && typeof(leaf_0.min_allowed_timestamp) === 'bigint' && leaf_0.min_allowed_timestamp >= 0n && leaf_0.min_allowed_timestamp <= 18446744073709551615n && typeof(leaf_0.budget_cap) === 'bigint' && leaf_0.budget_cap >= 0n && leaf_0.budget_cap <= 18446744073709551615n && typeof(leaf_0.allow_mutation) === 'boolean')) {
          __compactRuntime.typeError('register_policy',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 113 char 1',
                                     'struct PolicyLeaf<policy_id: Bytes<32>, connector_id_hash: Bytes<32>, allowed_mask: Vector<32, Boolean>, max_records: Uint<0..4294967296>, min_allowed_timestamp: Uint<0..18446744073709551616>, budget_cap: Uint<0..18446744073709551616>, allow_mutation: Boolean>',
                                     leaf_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_9.toValue(leaf_0),
            alignment: _descriptor_9.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._register_policy_0(context,
                                                       partialProofData,
                                                       leaf_0);
        partialProofData.output = { value: _descriptor_0.toValue(result_0), alignment: _descriptor_0.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      authorize_and_consume_action: async (...args_1) => {
        if (args_1.length !== 7) {
          throw new __compactRuntime.CompactError(`authorize_and_consume_action: expected 7 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const public_policy_id_0 = args_1[1];
        const public_agent_id_0 = args_1[2];
        const public_nullifier_0 = args_1[3];
        const public_action_cost_0 = args_1[4];
        const public_epoch_0 = args_1[5];
        const public_connector_id_hash_0 = args_1[6];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(public_policy_id_0.buffer instanceof ArrayBuffer && public_policy_id_0.BYTES_PER_ELEMENT === 1 && public_policy_id_0.length === 32)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Bytes<32>',
                                     public_policy_id_0)
        }
        if (!(public_agent_id_0.buffer instanceof ArrayBuffer && public_agent_id_0.BYTES_PER_ELEMENT === 1 && public_agent_id_0.length === 32)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Bytes<32>',
                                     public_agent_id_0)
        }
        if (!(public_nullifier_0.buffer instanceof ArrayBuffer && public_nullifier_0.BYTES_PER_ELEMENT === 1 && public_nullifier_0.length === 32)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Bytes<32>',
                                     public_nullifier_0)
        }
        if (!(typeof(public_action_cost_0) === 'bigint' && public_action_cost_0 >= 0n && public_action_cost_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 4 (argument 5 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Uint<0..18446744073709551616>',
                                     public_action_cost_0)
        }
        if (!(typeof(public_epoch_0) === 'bigint' && public_epoch_0 >= 0n && public_epoch_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 5 (argument 6 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Uint<0..18446744073709551616>',
                                     public_epoch_0)
        }
        if (!(public_connector_id_hash_0.buffer instanceof ArrayBuffer && public_connector_id_hash_0.BYTES_PER_ELEMENT === 1 && public_connector_id_hash_0.length === 32)) {
          __compactRuntime.typeError('authorize_and_consume_action',
                                     'argument 6 (argument 7 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 127 char 1',
                                     'Bytes<32>',
                                     public_connector_id_hash_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(public_policy_id_0).concat(_descriptor_0.toValue(public_agent_id_0).concat(_descriptor_0.toValue(public_nullifier_0).concat(_descriptor_1.toValue(public_action_cost_0).concat(_descriptor_1.toValue(public_epoch_0).concat(_descriptor_0.toValue(public_connector_id_hash_0)))))),
            alignment: _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment().concat(_descriptor_0.alignment())))))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._authorize_and_consume_action_0(context,
                                                                    partialProofData,
                                                                    public_policy_id_0,
                                                                    public_agent_id_0,
                                                                    public_nullifier_0,
                                                                    public_action_cost_0,
                                                                    public_epoch_0,
                                                                    public_connector_id_hash_0);
        partialProofData.output = { value: _descriptor_0.toValue(result_0), alignment: _descriptor_0.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      record_selective_disclosure_audit: async (...args_1) => {
        if (args_1.length !== 4) {
          throw new __compactRuntime.CompactError(`record_selective_disclosure_audit: expected 4 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const public_nullifier_0 = args_1[1];
        const public_disclosure_claim_0 = args_1[2];
        const public_audit_commitment_0 = args_1[3];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('record_selective_disclosure_audit',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 229 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(public_nullifier_0.buffer instanceof ArrayBuffer && public_nullifier_0.BYTES_PER_ELEMENT === 1 && public_nullifier_0.length === 32)) {
          __compactRuntime.typeError('record_selective_disclosure_audit',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 229 char 1',
                                     'Bytes<32>',
                                     public_nullifier_0)
        }
        if (!(public_disclosure_claim_0.buffer instanceof ArrayBuffer && public_disclosure_claim_0.BYTES_PER_ELEMENT === 1 && public_disclosure_claim_0.length === 32)) {
          __compactRuntime.typeError('record_selective_disclosure_audit',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 229 char 1',
                                     'Bytes<32>',
                                     public_disclosure_claim_0)
        }
        if (!(public_audit_commitment_0.buffer instanceof ArrayBuffer && public_audit_commitment_0.BYTES_PER_ELEMENT === 1 && public_audit_commitment_0.length === 32)) {
          __compactRuntime.typeError('record_selective_disclosure_audit',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 229 char 1',
                                     'Bytes<32>',
                                     public_audit_commitment_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(public_nullifier_0).concat(_descriptor_0.toValue(public_disclosure_claim_0).concat(_descriptor_0.toValue(public_audit_commitment_0))),
            alignment: _descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment()))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._record_selective_disclosure_audit_0(context,
                                                                         partialProofData,
                                                                         public_nullifier_0,
                                                                         public_disclosure_claim_0,
                                                                         public_audit_commitment_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      trip_kill_switch: async (...args_1) => {
        if (args_1.length !== 1) {
          throw new __compactRuntime.CompactError(`trip_kill_switch: expected 1 argument (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('trip_kill_switch',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 313 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: { value: [], alignment: [] },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._trip_kill_switch_0(context,
                                                        partialProofData);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      restore_kill_switch: async (...args_1) => {
        if (args_1.length !== 1) {
          throw new __compactRuntime.CompactError(`restore_kill_switch: expected 1 argument (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('restore_kill_switch',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 322 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: { value: [], alignment: [] },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._restore_kill_switch_0(context,
                                                           partialProofData);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      revoke_policy: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`revoke_policy: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const policy_id_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('revoke_policy',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 330 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(policy_id_0.buffer instanceof ArrayBuffer && policy_id_0.BYTES_PER_ELEMENT === 1 && policy_id_0.length === 32)) {
          __compactRuntime.typeError('revoke_policy',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 330 char 1',
                                     'Bytes<32>',
                                     policy_id_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(policy_id_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._revoke_policy_0(context,
                                                     partialProofData,
                                                     policy_id_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      revoke_agent: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`revoke_agent: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const agent_id_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('revoke_agent',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 339 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(agent_id_0.buffer instanceof ArrayBuffer && agent_id_0.BYTES_PER_ELEMENT === 1 && agent_id_0.length === 32)) {
          __compactRuntime.typeError('revoke_agent',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 339 char 1',
                                     'Bytes<32>',
                                     agent_id_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(agent_id_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._revoke_agent_0(context,
                                                    partialProofData,
                                                    agent_id_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      advance_epoch: async (...args_1) => {
        if (args_1.length !== 1) {
          throw new __compactRuntime.CompactError(`advance_epoch: expected 1 argument (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('advance_epoch',
                                     'argument 1 (as invoked from Typescript)',
                                     'keyhole-enforcer.compact line 348 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: { value: [], alignment: [] },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._advance_epoch_0(context, partialProofData);
        partialProofData.output = { value: _descriptor_1.toValue(result_0), alignment: _descriptor_1.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = {
      register_policy: this.circuits.register_policy,
      authorize_and_consume_action: this.circuits.authorize_and_consume_action,
      record_selective_disclosure_audit: this.circuits.record_selective_disclosure_audit,
      trip_kill_switch: this.circuits.trip_kill_switch,
      restore_kill_switch: this.circuits.restore_kill_switch,
      revoke_policy: this.circuits.revoke_policy,
      revoke_agent: this.circuits.revoke_agent,
      advance_epoch: this.circuits.advance_epoch
    };
    this.provableCircuits = {
      register_policy: this.circuits.register_policy,
      authorize_and_consume_action: this.circuits.authorize_and_consume_action,
      record_selective_disclosure_audit: this.circuits.record_selective_disclosure_audit,
      trip_kill_switch: this.circuits.trip_kill_switch,
      restore_kill_switch: this.circuits.restore_kill_switch,
      revoke_policy: this.circuits.revoke_policy,
      revoke_agent: this.circuits.revoke_agent,
      advance_epoch: this.circuits.advance_epoch
    };
  }
  async initialState(...args_0) {
    if (args_0.length !== 2) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 2 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const constructorContext_0 = args_0[0];
    const init_admin_commitment_0 = args_0[1];
    if (typeof(constructorContext_0) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'constructorContext' in argument 1 (as invoked from Typescript) to be an object`);
    }
    if (!('initialPrivateState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialPrivateState' in argument 1 (as invoked from Typescript)`);
    }
    if (!('initialZswapLocalState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript)`);
    }
    if (typeof(constructorContext_0.initialZswapLocalState) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript) to be an object`);
    }
    if (!(init_admin_commitment_0.buffer instanceof ArrayBuffer && init_admin_commitment_0.BYTES_PER_ELEMENT === 1 && init_admin_commitment_0.length === 32)) {
      __compactRuntime.typeError('Contract state constructor',
                                 'argument 1 (argument 2 as invoked from Typescript)',
                                 'keyhole-enforcer.compact line 103 char 1',
                                 'Bytes<32>',
                                 init_admin_commitment_0)
    }
    const state_0 = new __compactRuntime.ContractState();
    let stateValue_0 = __compactRuntime.StateValue.newArray();
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(__compactRuntime.StateValue.newNull());
    state_0.data = new __compactRuntime.ChargedState(stateValue_0);
    state_0.setOperation('register_policy', new __compactRuntime.ContractOperation());
    state_0.setOperation('authorize_and_consume_action', new __compactRuntime.ContractOperation());
    state_0.setOperation('record_selective_disclosure_audit', new __compactRuntime.ContractOperation());
    state_0.setOperation('trip_kill_switch', new __compactRuntime.ContractOperation());
    state_0.setOperation('restore_kill_switch', new __compactRuntime.ContractOperation());
    state_0.setOperation('revoke_policy', new __compactRuntime.ContractOperation());
    state_0.setOperation('revoke_agent', new __compactRuntime.ContractOperation());
    state_0.setOperation('advance_epoch', new __compactRuntime.ContractOperation());
    const context = __compactRuntime.createCircuitContext({circuitId: 'constructor', contractAddress: __compactRuntime.dummyContractAddress(), coinPublicKeyOrZswapState: constructorContext_0.initialZswapLocalState.coinPublicKey, contractState: state_0.data, privateState: constructorContext_0.initialPrivateState});
    const partialProofData = {
      input: { value: [], alignment: [] },
      output: undefined,
      publicTranscript: [],
      privateTranscriptOutputs: []
    };
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(0n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(new Uint8Array(32)),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(1n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_3.toValue(false),
                                                                                              alignment: _descriptor_3.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(2n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(3n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newBoundedMerkleTree(
                                                                       new __compactRuntime.StateBoundedMerkleTree(16)
                                                                     )).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                        alignment: _descriptor_1.alignment() })).arrayPush(__compactRuntime.StateValue.newMap(
                                                                                                                                                                             new __compactRuntime.StateMap()
                                                                                                                                                                           ))
                                                          .encode() } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(2n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(0n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: true, n: 2 } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(4n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(5n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(6n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(7n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(8n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(9n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(10n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(11n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(12n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(0n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(init_admin_commitment_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(1n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_3.toValue(false),
                                                                                              alignment: _descriptor_3.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(2n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(tmp_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    state_0.data = new __compactRuntime.ChargedState(context.callContext.currentQueryContext.state.state);
    return {
      currentContractState: state_0,
      currentPrivateState: context.callContext.currentPrivateState,
      currentZswapLocalState: context.callContext.currentZswapLocalState
    }
  }
  _merkleTreePathRoot_0(path_0) {
    return { field:
               this._folder_0((...args_0) =>
                                this._merkleTreePathEntryRoot_0(...args_0),
                              this._degradeToTransient_0(this._persistentHash_1({ domain_sep:
                                                                                    new Uint8Array([109, 100, 110, 58, 108, 104]),
                                                                                  data:
                                                                                    path_0.leaf })),
                              path_0.path) };
  }
  _merkleTreePathEntryRoot_0(recursiveDigest_0, entry_0) {
    const left_0 = entry_0.goes_left ? recursiveDigest_0 : entry_0.sibling.field;
    const right_0 = entry_0.goes_left ?
                    entry_0.sibling.field :
                    recursiveDigest_0;
    return this._transientHash_0([left_0, right_0]);
  }
  _transientHash_0(value_0) {
    const result_0 = __compactRuntime.transientHash(_descriptor_19, value_0);
    return result_0;
  }
  _persistentHash_0(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_16, value_0);
    return result_0;
  }
  _persistentHash_1(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_18, value_0);
    return result_0;
  }
  _persistentHash_2(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_9, value_0);
    return result_0;
  }
  _persistentHash_3(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_15, value_0);
    return result_0;
  }
  _persistentHash_4(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_14, value_0);
    return result_0;
  }
  _persistentHash_5(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_8, value_0);
    return result_0;
  }
  _persistentHash_6(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_0, value_0);
    return result_0;
  }
  _degradeToTransient_0(x_0) {
    const result_0 = __compactRuntime.degradeToTransient(x_0);
    return result_0;
  }
  _get_admin_secret_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.get_admin_secret(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0.buffer instanceof ArrayBuffer && result_0.BYTES_PER_ELEMENT === 1 && result_0.length === 32)) {
      __compactRuntime.typeError('get_admin_secret',
                                 'return value',
                                 'keyhole-enforcer.compact line 93 char 1',
                                 'Bytes<32>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_0.toValue(result_0),
      alignment: _descriptor_0.alignment()
    });
    return result_0;
  }
  _get_policy_leaf_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.get_policy_leaf(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.policy_id.buffer instanceof ArrayBuffer && result_0.policy_id.BYTES_PER_ELEMENT === 1 && result_0.policy_id.length === 32 && result_0.connector_id_hash.buffer instanceof ArrayBuffer && result_0.connector_id_hash.BYTES_PER_ELEMENT === 1 && result_0.connector_id_hash.length === 32 && Array.isArray(result_0.allowed_mask) && result_0.allowed_mask.length === 32 && result_0.allowed_mask.every((t) => typeof(t) === 'boolean') && typeof(result_0.max_records) === 'bigint' && result_0.max_records >= 0n && result_0.max_records <= 4294967295n && typeof(result_0.min_allowed_timestamp) === 'bigint' && result_0.min_allowed_timestamp >= 0n && result_0.min_allowed_timestamp <= 18446744073709551615n && typeof(result_0.budget_cap) === 'bigint' && result_0.budget_cap >= 0n && result_0.budget_cap <= 18446744073709551615n && typeof(result_0.allow_mutation) === 'boolean')) {
      __compactRuntime.typeError('get_policy_leaf',
                                 'return value',
                                 'keyhole-enforcer.compact line 94 char 1',
                                 'struct PolicyLeaf<policy_id: Bytes<32>, connector_id_hash: Bytes<32>, allowed_mask: Vector<32, Boolean>, max_records: Uint<0..4294967296>, min_allowed_timestamp: Uint<0..18446744073709551616>, budget_cap: Uint<0..18446744073709551616>, allow_mutation: Boolean>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_9.toValue(result_0),
      alignment: _descriptor_9.alignment()
    });
    return result_0;
  }
  _get_policy_merkle_path_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.get_policy_merkle_path(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.leaf.buffer instanceof ArrayBuffer && result_0.leaf.BYTES_PER_ELEMENT === 1 && result_0.leaf.length === 32 && Array.isArray(result_0.path) && result_0.path.length === 16 && result_0.path.every((t) => typeof(t) === 'object' && typeof(t.sibling) === 'object' && typeof(t.sibling.field) === 'bigint' && t.sibling.field >= 0 && t.sibling.field <= __compactRuntime.MAX_FIELD && typeof(t.goes_left) === 'boolean'))) {
      __compactRuntime.typeError('get_policy_merkle_path',
                                 'return value',
                                 'keyhole-enforcer.compact line 95 char 1',
                                 'struct MerkleTreePath<leaf: Bytes<32>, path: Vector<16, struct MerkleTreePathEntry<sibling: struct MerkleTreeDigest<field: Field>, goes_left: Boolean>>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_12.toValue(result_0),
      alignment: _descriptor_12.alignment()
    });
    return result_0;
  }
  _get_action_witness_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.get_action_witness(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.agent_secret.buffer instanceof ArrayBuffer && result_0.agent_secret.BYTES_PER_ELEMENT === 1 && result_0.agent_secret.length === 32 && result_0.nonce.buffer instanceof ArrayBuffer && result_0.nonce.BYTES_PER_ELEMENT === 1 && result_0.nonce.length === 32 && Array.isArray(result_0.requested_mask) && result_0.requested_mask.length === 32 && result_0.requested_mask.every((t) => typeof(t) === 'boolean') && typeof(result_0.requested_records) === 'bigint' && result_0.requested_records >= 0n && result_0.requested_records <= 4294967295n && typeof(result_0.oldest_record_timestamp) === 'bigint' && result_0.oldest_record_timestamp >= 0n && result_0.oldest_record_timestamp <= 18446744073709551615n && typeof(result_0.action_cost) === 'bigint' && result_0.action_cost >= 0n && result_0.action_cost <= 18446744073709551615n && typeof(result_0.is_mutation) === 'boolean' && result_0.action_params_hash.buffer instanceof ArrayBuffer && result_0.action_params_hash.BYTES_PER_ELEMENT === 1 && result_0.action_params_hash.length === 32)) {
      __compactRuntime.typeError('get_action_witness',
                                 'return value',
                                 'keyhole-enforcer.compact line 96 char 1',
                                 'struct ActionRequestWitness<agent_secret: Bytes<32>, nonce: Bytes<32>, requested_mask: Vector<32, Boolean>, requested_records: Uint<0..4294967296>, oldest_record_timestamp: Uint<0..18446744073709551616>, action_cost: Uint<0..18446744073709551616>, is_mutation: Boolean, action_params_hash: Bytes<32>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_13.toValue(result_0),
      alignment: _descriptor_13.alignment()
    });
    return result_0;
  }
  _get_audit_witness_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.get_audit_witness(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.raw_upstream_hash.buffer instanceof ArrayBuffer && result_0.raw_upstream_hash.BYTES_PER_ELEMENT === 1 && result_0.raw_upstream_hash.length === 32 && result_0.redacted_payload_hash.buffer instanceof ArrayBuffer && result_0.redacted_payload_hash.BYTES_PER_ELEMENT === 1 && result_0.redacted_payload_hash.length === 32 && Array.isArray(result_0.delivered_mask) && result_0.delivered_mask.length === 32 && result_0.delivered_mask.every((t) => typeof(t) === 'boolean') && typeof(result_0.delivered_records) === 'bigint' && result_0.delivered_records >= 0n && result_0.delivered_records <= 4294967295n && typeof(result_0.actual_oldest_record_timestamp) === 'bigint' && result_0.actual_oldest_record_timestamp >= 0n && result_0.actual_oldest_record_timestamp <= 18446744073709551615n && Array.isArray(result_0.requested_mask) && result_0.requested_mask.length === 32 && result_0.requested_mask.every((t) => typeof(t) === 'boolean') && typeof(result_0.requested_records) === 'bigint' && result_0.requested_records >= 0n && result_0.requested_records <= 4294967295n && typeof(result_0.is_mutation) === 'boolean' && result_0.action_params_hash.buffer instanceof ArrayBuffer && result_0.action_params_hash.BYTES_PER_ELEMENT === 1 && result_0.action_params_hash.length === 32 && result_0.compliance_tag.buffer instanceof ArrayBuffer && result_0.compliance_tag.BYTES_PER_ELEMENT === 1 && result_0.compliance_tag.length === 32 && result_0.auditor_salt.buffer instanceof ArrayBuffer && result_0.auditor_salt.BYTES_PER_ELEMENT === 1 && result_0.auditor_salt.length === 32)) {
      __compactRuntime.typeError('get_audit_witness',
                                 'return value',
                                 'keyhole-enforcer.compact line 97 char 1',
                                 'struct AuditWitness<raw_upstream_hash: Bytes<32>, redacted_payload_hash: Bytes<32>, delivered_mask: Vector<32, Boolean>, delivered_records: Uint<0..4294967296>, actual_oldest_record_timestamp: Uint<0..18446744073709551616>, requested_mask: Vector<32, Boolean>, requested_records: Uint<0..4294967296>, is_mutation: Boolean, action_params_hash: Bytes<32>, compliance_tag: Bytes<32>, auditor_salt: Bytes<32>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_8.toValue(result_0),
      alignment: _descriptor_8.alignment()
    });
    return result_0;
  }
  async _register_policy_0(context, partialProofData, leaf_0) {
    __compactRuntime.assert(this._equal_0(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                          partialProofData)),
                                          _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                    partialProofData,
                                                                                                    [
                                                                                                     { dup: { n: 0 } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_26.toValue(0n),
                                                                                                                                alignment: _descriptor_26.alignment() } }] } },
                                                                                                     { popeq: { cached: false,
                                                                                                                result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    const leaf_hash_0 = this._persistentHash_2(leaf_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(3n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(0n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(1n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.leafHash(
                                                                                              { value: _descriptor_0.toValue(leaf_hash_0),
                                                                                                alignment: _descriptor_0.alignment() }
                                                                                            )).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(1n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { addi: { immediate: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(2n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(0n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    return leaf_hash_0;
  }
  async _authorize_and_consume_action_0(context,
                                        partialProofData,
                                        public_policy_id_0,
                                        public_agent_id_0,
                                        public_nullifier_0,
                                        public_action_cost_0,
                                        public_epoch_0,
                                        public_connector_id_hash_0)
  {
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(1n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { popeq: { cached: false,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Emergency kill switch active');
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(4n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_policy_id_0),
                                                                                                                                               alignment: _descriptor_0.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Policy revoked');
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(5n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_agent_id_0),
                                                                                                                                               alignment: _descriptor_0.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Agent revoked');
    __compactRuntime.assert(public_epoch_0
                            ===
                            _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_26.toValue(2n),
                                                                                                                  alignment: _descriptor_26.alignment() } }] } },
                                                                                       { popeq: { cached: false,
                                                                                                  result: undefined } }]).value),
                            'Keyhole ZK Error: Stale epoch');
    const leaf_0 = this._get_policy_leaf_0(context, partialProofData);
    const path_0 = this._get_policy_merkle_path_0(context, partialProofData);
    __compactRuntime.assert(this._equal_1(leaf_0.policy_id, public_policy_id_0),
                            'Keyhole ZK Error: Policy ID mismatch');
    __compactRuntime.assert(this._equal_2(leaf_0.connector_id_hash,
                                          public_connector_id_hash_0),
                            'Keyhole ZK Error: Connector ID mismatch');
    const leaf_hash_0 = this._persistentHash_2(leaf_0);
    __compactRuntime.assert(this._equal_3(path_0.leaf, leaf_hash_0),
                            'Keyhole ZK Error: Merkle leaf mismatch');
    let tmp_0;
    __compactRuntime.assert((tmp_0 = this._merkleTreePathRoot_0(path_0),
                             _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(3n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(2n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_5.toValue(tmp_0),
                                                                                                                                               alignment: _descriptor_5.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value)),
                            'Keyhole ZK Error: Invalid policy Merkle proof');
    const req_0 = this._get_action_witness_0(context, partialProofData);
    __compactRuntime.assert(this._equal_4(this._persistentHash_6(req_0.agent_secret),
                                          public_agent_id_0),
                            'Keyhole ZK Error: Agent identity mismatch');
    await this._folder_1(context,
                         partialProofData,
                         (async (context, partialProofData, t_0, i_0) =>
                          {
                            __compactRuntime.assert(!(req_0.requested_mask[i_0]
                                                      &&
                                                      !leaf_0.allowed_mask[i_0]),
                                                    'Keyhole ZK Error: Requested field outside policy allowlist');
                            return t_0;
                          }),
                         [],
                         [0n,
                          1n,
                          2n,
                          3n,
                          4n,
                          5n,
                          6n,
                          7n,
                          8n,
                          9n,
                          10n,
                          11n,
                          12n,
                          13n,
                          14n,
                          15n,
                          16n,
                          17n,
                          18n,
                          19n,
                          20n,
                          21n,
                          22n,
                          23n,
                          24n,
                          25n,
                          26n,
                          27n,
                          28n,
                          29n,
                          30n,
                          31n]);
    let t_1;
    __compactRuntime.assert((t_1 = req_0.requested_records,
                             t_1 <= leaf_0.max_records),
                            'Keyhole ZK Error: Record limit exceeded');
    let t_2;
    __compactRuntime.assert((t_2 = req_0.oldest_record_timestamp,
                             t_2 >= leaf_0.min_allowed_timestamp),
                            'Keyhole ZK Error: Requested recency bound violated');
    __compactRuntime.assert(!(req_0.is_mutation && !leaf_0.allow_mutation),
                            'Keyhole ZK Error: Mutation not permitted by policy');
    __compactRuntime.assert(req_0.action_cost === public_action_cost_0,
                            'Keyhole ZK Error: Cost witness mismatch');
    const derived_nullifier_0 = this._persistentHash_4([req_0.agent_secret,
                                                        public_policy_id_0,
                                                        req_0.nonce]);
    __compactRuntime.assert(this._equal_5(derived_nullifier_0,
                                          public_nullifier_0),
                            'Keyhole ZK Error: Nullifier preimage mismatch');
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(6n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                                                                               alignment: _descriptor_0.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Replay detected - nullifier already used');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(6n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    const budget_key_0 = this._persistentHash_0({ agent_id: public_agent_id_0,
                                                  policy_id: public_policy_id_0,
                                                  epoch: public_epoch_0 });
    if (_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                  partialProofData,
                                                                  [
                                                                   { dup: { n: 0 } },
                                                                   { idx: { cached: false,
                                                                            pushPath: false,
                                                                            path: [
                                                                                   { tag: 'value',
                                                                                     value: { value: _descriptor_26.toValue(7n),
                                                                                              alignment: _descriptor_26.alignment() } }] } },
                                                                   { push: { storage: false,
                                                                             value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(budget_key_0),
                                                                                                                          alignment: _descriptor_0.alignment() }).encode() } },
                                                                   'member',
                                                                   { popeq: { cached: true,
                                                                              result: undefined } }]).value))
    {
      const prev_spend_0 = _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                     partialProofData,
                                                                                     [
                                                                                      { dup: { n: 0 } },
                                                                                      { idx: { cached: false,
                                                                                               pushPath: false,
                                                                                               path: [
                                                                                                      { tag: 'value',
                                                                                                        value: { value: _descriptor_26.toValue(7n),
                                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                                      { idx: { cached: false,
                                                                                               pushPath: false,
                                                                                               path: [
                                                                                                      { tag: 'value',
                                                                                                        value: { value: _descriptor_0.toValue(budget_key_0),
                                                                                                                 alignment: _descriptor_0.alignment() } }] } },
                                                                                      { popeq: { cached: false,
                                                                                                 result: undefined } }]).value);
      const new_spend_wide_0 = prev_spend_0 + req_0.action_cost;
      __compactRuntime.assert(new_spend_wide_0 <= leaf_0.budget_cap,
                              'Keyhole ZK Error: Cumulative budget/rate limit exceeded');
      const tmp_1 = ((t1) => {
                      if (t1 > 18446744073709551615n) {
                        throw new __compactRuntime.CompactError('keyhole-enforcer.compact line 203 char 61: cast from Field or Uint value to smaller Uint value failed: ' + t1 + ' is greater than 18446744073709551615');
                      }
                      return t1;
                    })(new_spend_wide_0);
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_26.toValue(7n),
                                                                    alignment: _descriptor_26.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(budget_key_0),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { push: { storage: true,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(tmp_1),
                                                                                                alignment: _descriptor_1.alignment() }).encode() } },
                                         { ins: { cached: false, n: 1 } },
                                         { ins: { cached: true, n: 1 } }]);
    } else {
      let t_3;
      __compactRuntime.assert((t_3 = req_0.action_cost, t_3 <= leaf_0.budget_cap),
                              'Keyhole ZK Error: Cumulative budget/rate limit exceeded');
      const tmp_2 = req_0.action_cost;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_26.toValue(7n),
                                                                    alignment: _descriptor_26.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(budget_key_0),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { push: { storage: true,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(tmp_2),
                                                                                                alignment: _descriptor_1.alignment() }).encode() } },
                                         { ins: { cached: false, n: 1 } },
                                         { ins: { cached: true, n: 1 } }]);
    }
    const action_commit_0 = this._persistentHash_3({ policy_id:
                                                       public_policy_id_0,
                                                     leaf_hash: leaf_hash_0,
                                                     requested_mask:
                                                       req_0.requested_mask,
                                                     requested_records:
                                                       req_0.requested_records,
                                                     is_mutation:
                                                       req_0.is_mutation,
                                                     action_params_hash:
                                                       req_0.action_params_hash,
                                                     nullifier:
                                                       public_nullifier_0 });
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(8n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(action_commit_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    const tmp_3 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(11n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_2.toValue(tmp_3),
                                                                alignment: _descriptor_2.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 1 } }]);
    return action_commit_0;
  }
  async _record_selective_disclosure_audit_0(context,
                                             partialProofData,
                                             public_nullifier_0,
                                             public_disclosure_claim_0,
                                             public_audit_commitment_0)
  {
    __compactRuntime.assert(_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_26.toValue(8n),
                                                                                                                  alignment: _descriptor_26.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Keyhole ZK Error: Missing pending action authorization for nullifier');
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(9n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                                                                               alignment: _descriptor_0.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Audit commitment already recorded for nullifier');
    __compactRuntime.assert(!_descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_26.toValue(10n),
                                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                                                                               alignment: _descriptor_0.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Keyhole ZK Error: Disclosure claim already recorded for nullifier');
    const leaf_0 = this._get_policy_leaf_0(context, partialProofData);
    const audit_0 = this._get_audit_witness_0(context, partialProofData);
    const leaf_hash_0 = this._persistentHash_2(leaf_0);
    const expected_commit_0 = this._persistentHash_3({ policy_id:
                                                         leaf_0.policy_id,
                                                       leaf_hash: leaf_hash_0,
                                                       requested_mask:
                                                         audit_0.requested_mask,
                                                       requested_records:
                                                         audit_0.requested_records,
                                                       is_mutation:
                                                         audit_0.is_mutation,
                                                       action_params_hash:
                                                         audit_0.action_params_hash,
                                                       nullifier:
                                                         public_nullifier_0 });
    __compactRuntime.assert(this._equal_6(_descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                    partialProofData,
                                                                                                    [
                                                                                                     { dup: { n: 0 } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_26.toValue(8n),
                                                                                                                                alignment: _descriptor_26.alignment() } }] } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_0.toValue(public_nullifier_0),
                                                                                                                                alignment: _descriptor_0.alignment() } }] } },
                                                                                                     { popeq: { cached: false,
                                                                                                                result: undefined } }]).value),
                                          expected_commit_0),
                            'Keyhole ZK Error: Audit PolicyLeaf/request does not match Phase 2 authorization commitment');
    await this._folder_2(context,
                         partialProofData,
                         (async (context, partialProofData, t_0, i_0) =>
                          {
                            __compactRuntime.assert(!(audit_0.delivered_mask[i_0]
                                                      &&
                                                      !audit_0.requested_mask[i_0]),
                                                    'Keyhole ZK Error: Delivered field was not requested');
                            __compactRuntime.assert(!(audit_0.delivered_mask[i_0]
                                                      &&
                                                      !leaf_0.allowed_mask[i_0]),
                                                    'Keyhole ZK Error: Delivered field violates policy allowlist');
                            return t_0;
                          }),
                         [],
                         [0n,
                          1n,
                          2n,
                          3n,
                          4n,
                          5n,
                          6n,
                          7n,
                          8n,
                          9n,
                          10n,
                          11n,
                          12n,
                          13n,
                          14n,
                          15n,
                          16n,
                          17n,
                          18n,
                          19n,
                          20n,
                          21n,
                          22n,
                          23n,
                          24n,
                          25n,
                          26n,
                          27n,
                          28n,
                          29n,
                          30n,
                          31n]);
    let t_1;
    __compactRuntime.assert((t_1 = audit_0.delivered_records,
                             t_1 <= audit_0.requested_records),
                            'Keyhole ZK Error: Delivered records exceed request');
    let t_2;
    __compactRuntime.assert((t_2 = audit_0.delivered_records,
                             t_2 <= leaf_0.max_records),
                            'Keyhole ZK Error: Delivered records exceed policy');
    let t_3;
    __compactRuntime.assert((t_3 = audit_0.actual_oldest_record_timestamp,
                             t_3 >= leaf_0.min_allowed_timestamp),
                            'Keyhole ZK Error: Post-fetch record violates recency window');
    const expected_claim_0 = this._persistentHash_4([public_nullifier_0,
                                                     audit_0.compliance_tag,
                                                     audit_0.redacted_payload_hash]);
    __compactRuntime.assert(this._equal_7(expected_claim_0,
                                          public_disclosure_claim_0),
                            'Keyhole ZK Error: Disclosure claim mismatch');
    __compactRuntime.assert(this._equal_8(this._persistentHash_5(audit_0),
                                          public_audit_commitment_0),
                            'Keyhole ZK Error: Audit commitment mismatch');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(9n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_audit_commitment_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(10n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_nullifier_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(public_disclosure_claim_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    return [];
  }
  async _trip_kill_switch_0(context, partialProofData) {
    __compactRuntime.assert(this._equal_9(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                          partialProofData)),
                                          _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                    partialProofData,
                                                                                                    [
                                                                                                     { dup: { n: 0 } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_26.toValue(0n),
                                                                                                                                alignment: _descriptor_26.alignment() } }] } },
                                                                                                     { popeq: { cached: false,
                                                                                                                result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(1n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_3.toValue(true),
                                                                                              alignment: _descriptor_3.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(12n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_2.toValue(tmp_0),
                                                                alignment: _descriptor_2.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 1 } }]);
    return [];
  }
  async _restore_kill_switch_0(context, partialProofData) {
    __compactRuntime.assert(this._equal_10(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                           partialProofData)),
                                           _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                     partialProofData,
                                                                                                     [
                                                                                                      { dup: { n: 0 } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_26.toValue(0n),
                                                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                                                      { popeq: { cached: false,
                                                                                                                 result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(1n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_3.toValue(false),
                                                                                              alignment: _descriptor_3.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    return [];
  }
  async _revoke_policy_0(context, partialProofData, policy_id_0) {
    __compactRuntime.assert(this._equal_11(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                           partialProofData)),
                                           _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                     partialProofData,
                                                                                                     [
                                                                                                      { dup: { n: 0 } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_26.toValue(0n),
                                                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                                                      { popeq: { cached: false,
                                                                                                                 result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(4n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(policy_id_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(12n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_2.toValue(tmp_0),
                                                                alignment: _descriptor_2.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 1 } }]);
    return [];
  }
  async _revoke_agent_0(context, partialProofData, agent_id_0) {
    __compactRuntime.assert(this._equal_12(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                           partialProofData)),
                                           _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                     partialProofData,
                                                                                                     [
                                                                                                      { dup: { n: 0 } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_26.toValue(0n),
                                                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                                                      { popeq: { cached: false,
                                                                                                                 result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(5n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(agent_id_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_26.toValue(12n),
                                                                  alignment: _descriptor_26.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_2.toValue(tmp_0),
                                                                alignment: _descriptor_2.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 1 } }]);
    return [];
  }
  async _advance_epoch_0(context, partialProofData) {
    __compactRuntime.assert(this._equal_13(this._persistentHash_6(this._get_admin_secret_0(context,
                                                                                           partialProofData)),
                                           _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                     partialProofData,
                                                                                                     [
                                                                                                      { dup: { n: 0 } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_26.toValue(0n),
                                                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                                                      { popeq: { cached: false,
                                                                                                                 result: undefined } }]).value)),
                            'Keyhole ZK Error: Unauthorized admin secret');
    const next_epoch_wide_0 = _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                        partialProofData,
                                                                                        [
                                                                                         { dup: { n: 0 } },
                                                                                         { idx: { cached: false,
                                                                                                  pushPath: false,
                                                                                                  path: [
                                                                                                         { tag: 'value',
                                                                                                           value: { value: _descriptor_26.toValue(2n),
                                                                                                                    alignment: _descriptor_26.alignment() } }] } },
                                                                                         { popeq: { cached: false,
                                                                                                    result: undefined } }]).value)
                              +
                              1n;
    __compactRuntime.assert(next_epoch_wide_0 <= 18446744073709551615n,
                            'Keyhole ZK Error: Epoch overflow');
    const tmp_0 = ((t1) => {
                    if (t1 > 18446744073709551615n) {
                      throw new __compactRuntime.CompactError('keyhole-enforcer.compact line 355 char 28: cast from Field or Uint value to smaller Uint value failed: ' + t1 + ' is greater than 18446744073709551615');
                    }
                    return t1;
                  })(next_epoch_wide_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_26.toValue(2n),
                                                                                              alignment: _descriptor_26.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(tmp_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } }]);
    return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                     partialProofData,
                                                                     [
                                                                      { dup: { n: 0 } },
                                                                      { idx: { cached: false,
                                                                               pushPath: false,
                                                                               path: [
                                                                                      { tag: 'value',
                                                                                        value: { value: _descriptor_26.toValue(2n),
                                                                                                 alignment: _descriptor_26.alignment() } }] } },
                                                                      { popeq: { cached: false,
                                                                                 result: undefined } }]).value);
  }
  _folder_0(f, x, a0) {
    for (let i = 0; i < 16; i++) { x = f(x, a0[i]); }
    return x;
  }
  _equal_0(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_1(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_2(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_3(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_4(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  async _folder_1(context, partialProofData, f, x, a0) {
    for (let i = 0; i < 32; i++) { x = await f(context, partialProofData, x, a0[i]); }
    return x;
  }
  _equal_5(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_6(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  async _folder_2(context, partialProofData, f, x, a0) {
    for (let i = 0; i < 32; i++) { x = await f(context, partialProofData, x, a0[i]); }
    return x;
  }
  _equal_7(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_8(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_9(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_10(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_11(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_12(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_13(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
}
export function ledger(stateOrChargedState) {
  const state = stateOrChargedState instanceof __compactRuntime.StateValue ? stateOrChargedState : stateOrChargedState.state;
  const chargedState = stateOrChargedState instanceof __compactRuntime.StateValue ? new __compactRuntime.ChargedState(stateOrChargedState) : stateOrChargedState;
  const context = {
    callContext: { currentQueryContext: new __compactRuntime.QueryContext(chargedState, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() },
    costModel: __compactRuntime.CostModel.initialCostModel()
  };
  const partialProofData = {
    input: { value: [], alignment: [] },
    output: undefined,
    publicTranscript: [],
    privateTranscriptOutputs: []
  };
  return {
    get admin_commitment() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_26.toValue(0n),
                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                        { popeq: { cached: false,
                                                                                   result: undefined } }]).value);
    },
    get global_kill_switch() {
      return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_26.toValue(1n),
                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                        { popeq: { cached: false,
                                                                                   result: undefined } }]).value);
    },
    get current_epoch() {
      return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_26.toValue(2n),
                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                        { popeq: { cached: false,
                                                                                   result: undefined } }]).value);
    },
    policy_tree: {
      isFull(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isFull: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(3n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(1n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(65536n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'lt',
                                                                          'neg',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      checkRoot(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`checkRoot: expected 1 argument, received ${args_0.length}`);
        }
        const rt_0 = args_0[0];
        if (!(typeof(rt_0) === 'object' && typeof(rt_0.field) === 'bigint' && rt_0.field >= 0 && rt_0.field <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('checkRoot',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 78 char 1',
                                     'struct MerkleTreeDigest<field: Field>',
                                     rt_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(3n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(2n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_5.toValue(rt_0),
                                                                                                                                 alignment: _descriptor_5.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      root(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`root: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3];
        return ((result) => result             ? __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(result)             : undefined)(self_0.asArray()[0].asBoundedMerkleTree().rehash().root()?.value);
      },
      firstFree(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`first_free: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3];
        return __compactRuntime.CompactTypeField.fromValue(self_0.asArray()[1].asCell().value);
      },
      pathForLeaf(...args_0) {
        if (args_0.length !== 2) {
          throw new __compactRuntime.CompactError(`path_for_leaf: expected 2 arguments, received ${args_0.length}`);
        }
        const index_0 = args_0[0];
        const leaf_0 = args_0[1];
        if (!(typeof(index_0) === 'bigint' && index_0 >= 0 && index_0 <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 78 char 1',
                                     'Field',
                                     index_0)
        }
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 2',
                                     'keyhole-enforcer.compact line 78 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[3];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(16, _descriptor_0).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().pathForLeaf(    index_0,    {      value: _descriptor_0.toValue(leaf_0),      alignment: _descriptor_0.alignment()    }  )?.value);
      },
      findPathForLeaf(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`find_path_for_leaf: expected 1 argument, received ${args_0.length}`);
        }
        const leaf_0 = args_0[0];
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('find_path_for_leaf',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 78 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[3];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(16, _descriptor_0).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().findPathForLeaf(    {      value: _descriptor_0.toValue(leaf_0),      alignment: _descriptor_0.alignment()    }  )?.value);
      },
      history(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`history: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3];
        return self_0.asArray()[2].asMap().keys().map(  (elem) => __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    revoked_policies: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(4n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(4n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 79 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(4n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[4];
        return self_0.asMap().keys().map((elem) => _descriptor_0.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    revoked_agents: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(5n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(5n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 80 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(5n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[5];
        return self_0.asMap().keys().map((elem) => _descriptor_0.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    used_nullifiers: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(6n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(6n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 81 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(6n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[6];
        return self_0.asMap().keys().map((elem) => _descriptor_0.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    agent_epoch_spend: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(7n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(7n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 82 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(7n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 82 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(7n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_0.toValue(key_0),
                                                                                                     alignment: _descriptor_0.alignment() } }] } },
                                                                          { popeq: { cached: false,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[7];
        return self_0.asMap().keys().map(  (key) => {    const value = self_0.asMap().get(key).asCell();    return [      _descriptor_0.fromValue(key.value),      _descriptor_1.fromValue(value.value)    ];  })[Symbol.iterator]();
      }
    },
    pending_actions: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(8n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(8n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 83 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(8n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 83 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(8n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_0.toValue(key_0),
                                                                                                     alignment: _descriptor_0.alignment() } }] } },
                                                                          { popeq: { cached: false,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[8];
        return self_0.asMap().keys().map(  (key) => {    const value = self_0.asMap().get(key).asCell();    return [      _descriptor_0.fromValue(key.value),      _descriptor_0.fromValue(value.value)    ];  })[Symbol.iterator]();
      }
    },
    audit_commitments: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(9n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(9n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 84 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(9n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 84 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(9n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_0.toValue(key_0),
                                                                                                     alignment: _descriptor_0.alignment() } }] } },
                                                                          { popeq: { cached: false,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[9];
        return self_0.asMap().keys().map(  (key) => {    const value = self_0.asMap().get(key).asCell();    return [      _descriptor_0.fromValue(key.value),      _descriptor_0.fromValue(value.value)    ];  })[Symbol.iterator]();
      }
    },
    disclosure_claims: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(10n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(0n),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(10n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 85 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_3.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(10n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'keyhole-enforcer.compact line 85 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_26.toValue(10n),
                                                                                                     alignment: _descriptor_26.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_0.toValue(key_0),
                                                                                                     alignment: _descriptor_0.alignment() } }] } },
                                                                          { popeq: { cached: false,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[10];
        return self_0.asMap().keys().map(  (key) => {    const value = self_0.asMap().get(key).asCell();    return [      _descriptor_0.fromValue(key.value),      _descriptor_0.fromValue(value.value)    ];  })[Symbol.iterator]();
      }
    },
    get verification_counter() {
      return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_26.toValue(11n),
                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get blocked_or_revoked_counter() {
      return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_26.toValue(12n),
                                                                                                   alignment: _descriptor_26.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    }
  };
}
const _emptyContext = {
  callContext: { currentQueryContext: new __compactRuntime.QueryContext(new __compactRuntime.ContractState().data, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() }
};
const _dummyContract = new Contract({
  get_admin_secret: (...args) => undefined,
  get_policy_leaf: (...args) => undefined,
  get_policy_merkle_path: (...args) => undefined,
  get_action_witness: (...args) => undefined,
  get_audit_witness: (...args) => undefined
});
export const pureCircuits = {};
export const expectedVk = {
  'advance_epoch': '887aee5b5346e6361802cf39a3c01ae2fdb8a3210938af6daa1b02c9bf33e20c',
  'authorize_and_consume_action': '5c30002fadaf0cbff85c6a3d87c1d98624371d081634ffcec508c16b9437fa7e',
  'record_selective_disclosure_audit': '9188ab986f9359baf723c050add602aad5e140ce6c323fadb3af8ba065a0347a',
  'register_policy': '481d2111e14040d3005ed654dd8cb941485ea70eb0d556fff150af2dc5c7071d',
  'restore_kill_switch': '1f85e671edff166e2e03bb0897682e7ee857e6e57ac6d86d1675fe3bd216305f',
  'revoke_agent': '50d7ec0fa9f0609bbac99fa97f64ea1739ce91e8408956cd4d6d383b465bd299',
  'revoke_policy': '8a21dbb0e76210170ae66cd2823955290d574f967398c8d85dde4b6891660234',
  'trip_kill_switch': '337c98325b38c2ba0d1d4e210cd464ef024549964e541801ea91b2dd6b1edf11',
};

export const circuitSignatures = {
  'register_policy': {pure: false, provable: true, argumentTypes: [{tag: 'Struct', name: 'PolicyLeaf', elements: [{name: 'policy_id', type: {tag: 'Bytes', length: 32}}, {name: 'connector_id_hash', type: {tag: 'Bytes', length: 32}}, {name: 'allowed_mask', type: {tag: 'Vector', length: 32, type: {tag: 'Boolean'}}}, {name: 'max_records', type: {tag: 'Uint', maxval: '4294967295'}}, {name: 'min_allowed_timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'budget_cap', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'allow_mutation', type: {tag: 'Boolean'}}]}], resultType: {tag: 'Bytes', length: 32}},
  'authorize_and_consume_action': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'record_selective_disclosure_audit': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'trip_kill_switch': {pure: false, provable: true, argumentTypes: [], resultType: {tag: 'Tuple', types: []}},
  'restore_kill_switch': {pure: false, provable: true, argumentTypes: [], resultType: {tag: 'Tuple', types: []}},
  'revoke_policy': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'revoke_agent': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'advance_epoch': {pure: false, provable: true, argumentTypes: [], resultType: {tag: 'Uint', maxval: '18446744073709551615'}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
