export declare const FIELD_MASK_WIDTH = 32;
export declare class UnknownFieldError extends Error {
    readonly connectorId: string;
    readonly fieldName: string;
    constructor(connectorId: string, fieldName: string, message?: string);
}
/**
 * Per-connector canonical 32-bit field registries.
 * Canonical fields occupy unique bit indices in [0, 31]; known aliases map intentionally
 * to the exact same bit index as their canonical field.
 */
export declare const CONNECTOR_FIELD_REGISTRIES: Readonly<Record<string, Readonly<Record<string, number>>>>;
/**
 * Computes a 32-element Boolean vector matching Compact's `Vector<32, Boolean>`.
 * Fails closed (`UnknownFieldError`) on any unmapped field or unknown connector.
 */
export declare function computeFieldMaskVector(connectorId: string, fields: readonly string[]): boolean[];
/**
 * Converts a 32-bit Boolean vector to an unsigned bigint representation (bit 0 = LSB).
 */
export declare function fieldMaskVectorToBigInt(mask: readonly boolean[]): bigint;
/**
 * Formats a 32-bit Boolean vector as a fixed 0x-prefixed 8-nibble hex string.
 */
export declare function fieldMaskVectorToHex(mask: readonly boolean[]): string;
/**
 * Element-wise subset check: true iff every bit true in `requested` is also true in `allowed`.
 */
export declare function isSubsetVector(requested: readonly boolean[], allowed: readonly boolean[]): boolean;
/**
 * Returns the canonical (deduplicated by bit index) field names registered for `connectorId`.
 */
export declare function getCanonicalFields(connectorId: string): string[];
export declare const fieldsToMaskVector: typeof computeFieldMaskVector;
export declare function fieldsToMaskBigInt(connectorId: string, fields: readonly string[]): bigint;
export declare const maskVectorToBigInt: typeof fieldMaskVectorToBigInt;
//# sourceMappingURL=field-masks.d.ts.map