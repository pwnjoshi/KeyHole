export const FIELD_MASK_WIDTH = 32;
export class UnknownFieldError extends Error {
    connectorId;
    fieldName;
    constructor(connectorId, fieldName, message) {
        super(message ??
            `Keyhole Fail-Closed Field Error: Field "${fieldName}" is not registered in canonical bitmask registry for connector "${connectorId}".`);
        this.name = 'UnknownFieldError';
        this.connectorId = connectorId;
        this.fieldName = fieldName;
    }
}
const POSTGRES_SQLITE_REGISTRY = {
    id: 0,
    row_id: 1,
    customer_tier: 2,
    subscription_status: 3,
    region: 4,
    last_active_date: 5,
    credit_card_hash: 6,
    pii_address: 7,
    salary: 8,
    passwords: 9,
    vendor: 10,
    subject: 11,
    amount_cents: 12,
    status: 13,
    approved_by: 14,
    tx_id: 15,
    created_at: 16
};
/**
 * Per-connector canonical 32-bit field registries.
 * Canonical fields occupy unique bit indices in [0, 31]; known aliases map intentionally
 * to the exact same bit index as their canonical field.
 */
export const CONNECTOR_FIELD_REGISTRIES = {
    gmail: {
        id: 0,
        thread_id: 1,
        sender: 2,
        from: 2,
        recipient: 3,
        subject: 4,
        date: 5,
        received_time: 5,
        timestamp: 5,
        snippet: 6,
        labels: 7,
        body: 8,
        attachments: 9,
        raw_payload: 10
    },
    gcal: {
        id: 0,
        title: 1,
        start_time: 2,
        end_time: 3,
        attendee_count: 4,
        attendees: 5,
        location: 6,
        description: 7,
        meeting_notes: 8,
        links: 9,
        meet_link: 9,
        raw_payload: 10,
        is_recurring: 11,
        organizer: 12
    },
    m365: {
        id: 0,
        from: 1,
        sender: 1,
        to_recipients: 2,
        subject: 3,
        received_time: 4,
        date: 4,
        has_attachments: 5,
        importance: 6,
        body_preview: 7,
        body_content: 8,
        full_body: 8,
        attachments: 9,
        m365_tokens: 10
    },
    slack: {
        id: 0,
        channel_name: 1,
        channel_type: 2,
        sender_name: 3,
        timestamp: 4,
        reaction_count: 5,
        message_text: 6,
        threads: 7,
        files: 8,
        dm_history: 9,
        sender_id: 10
    },
    github: {
        id: 0,
        repo_name: 1,
        issue_number: 2,
        issue_title: 3,
        author: 4,
        state: 5,
        labels: 6,
        source_code: 7,
        env_secrets: 8,
        private_keys: 9,
        created_at: 10,
        diff_blobs: 11
    },
    postgres: POSTGRES_SQLITE_REGISTRY,
    sqlite_enterprise: POSTGRES_SQLITE_REGISTRY,
    salesforce: {
        id: 0,
        lead_id: 1,
        company: 2,
        status: 3,
        created_date: 4,
        first_name: 5,
        last_name: 6,
        email_domain: 7,
        revenue: 8,
        contract_value: 9,
        ssn_tax_id: 10,
        notes: 11
    },
    notion: {
        id: 0,
        page_id: 1,
        page_title: 2,
        last_edited_by: 3,
        last_edited_time: 4,
        url: 5,
        icon: 6,
        page_content: 7,
        database_rows: 8,
        salary_tables: 9,
        hr_notes: 10
    },
    custom_rest: {
        endpoint: 0,
        status_code: 1,
        timestamp: 2,
        response_time_ms: 3,
        service_name: 4,
        declared_json_keys: 5,
        authorization_header: 6,
        session_jwt: 7,
        internal_server_ip: 8,
        unauthorized_payload_fields: 9,
        id: 10
    }
};
function resolveRegistry(connectorId) {
    const key = connectorId.toLowerCase().trim();
    const registry = CONNECTOR_FIELD_REGISTRIES[key];
    if (!registry) {
        throw new UnknownFieldError(connectorId, '*', `Keyhole Fail-Closed Field Error: Unknown connector "${connectorId}".`);
    }
    return registry;
}
/**
 * Computes a 32-element Boolean vector matching Compact's `Vector<32, Boolean>`.
 * Fails closed (`UnknownFieldError`) on any unmapped field or unknown connector.
 */
export function computeFieldMaskVector(connectorId, fields) {
    const registry = resolveRegistry(connectorId);
    const vec = new Array(FIELD_MASK_WIDTH).fill(false);
    for (const rawField of fields) {
        const normalized = rawField.toLowerCase().trim();
        const bitIndex = registry[normalized];
        if (bitIndex === undefined || bitIndex < 0 || bitIndex >= FIELD_MASK_WIDTH) {
            throw new UnknownFieldError(connectorId, rawField);
        }
        vec[bitIndex] = true;
    }
    return vec;
}
/**
 * Converts a 32-bit Boolean vector to an unsigned bigint representation (bit 0 = LSB).
 */
export function fieldMaskVectorToBigInt(mask) {
    if (mask.length !== FIELD_MASK_WIDTH) {
        throw new Error(`Expected ${FIELD_MASK_WIDTH}-bit field mask vector, got length ${mask.length}.`);
    }
    let value = 0n;
    for (let i = 0; i < FIELD_MASK_WIDTH; i++) {
        if (mask[i]) {
            value |= 1n << BigInt(i);
        }
    }
    return value;
}
/**
 * Formats a 32-bit Boolean vector as a fixed 0x-prefixed 8-nibble hex string.
 */
export function fieldMaskVectorToHex(mask) {
    const value = fieldMaskVectorToBigInt(mask);
    return '0x' + value.toString(16).padStart(8, '0');
}
/**
 * Element-wise subset check: true iff every bit true in `requested` is also true in `allowed`.
 */
export function isSubsetVector(requested, allowed) {
    if (requested.length !== FIELD_MASK_WIDTH || allowed.length !== FIELD_MASK_WIDTH) {
        throw new Error(`Expected ${FIELD_MASK_WIDTH}-bit field mask vectors, got lengths ${requested.length} and ${allowed.length}.`);
    }
    for (let i = 0; i < FIELD_MASK_WIDTH; i++) {
        if (requested[i] && !allowed[i]) {
            return false;
        }
    }
    return true;
}
/**
 * Returns the canonical (deduplicated by bit index) field names registered for `connectorId`.
 */
export function getCanonicalFields(connectorId) {
    const registry = resolveRegistry(connectorId);
    const seenBits = new Set();
    const canonical = [];
    for (const [name, bit] of Object.entries(registry)) {
        if (!seenBits.has(bit)) {
            seenBits.add(bit);
            canonical.push(name);
        }
    }
    return canonical;
}
export const fieldsToMaskVector = computeFieldMaskVector;
export function fieldsToMaskBigInt(connectorId, fields) {
    return fieldMaskVectorToBigInt(computeFieldMaskVector(connectorId, fields));
}
export const maskVectorToBigInt = fieldMaskVectorToBigInt;
//# sourceMappingURL=field-masks.js.map