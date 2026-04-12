import {
  assertFullyConsumed,
  createReaderCursor,
  readIntegerBytes,
  readSequence,
} from "./asn1/reader.ts";
import { SignatureParseError } from "../utils/errors.ts";
import type { KmsSignatureScalars } from "../types.ts";

function padScalar(bytes: Uint8Array, label: "r" | "s"): Uint8Array {
  // KMS DER INTEGERs can be 31, 32, or 33 bytes depending on sign-bit padding.
  // We normalize them to fixed-width 32-byte scalars before Ethereum-specific
  // low-s and recovery logic runs.
  if (bytes.length === 33) {
    if (bytes[0] !== 0x00) {
      throw new SignatureParseError(
        `${label} is 33 bytes but does not start with 0x00`,
      );
    }

    return bytes.slice(1);
  }

  if (bytes.length === 32) return bytes;

  if (bytes.length === 31) {
    const normalized = new Uint8Array(32);
    normalized.set(bytes, 1);
    return normalized;
  }

  throw new SignatureParseError(
    `${label} must be 31, 32, or 33 bytes, got ${bytes.length}`,
  );
}

/**
 * Expected signature shape:
 *
 * SEQUENCE {
 *   INTEGER r
 *   INTEGER s
 * }
 */
export function parseKmsSignatureDer(
  signatureDer: Uint8Array,
): KmsSignatureScalars {
  try {
    const topLevel = createReaderCursor(signatureDer);
    const outer = readSequence(topLevel, "signature outer sequence");
    assertFullyConsumed(topLevel, "signature top level");

    const r = padScalar(readIntegerBytes(outer, "signature r"), "r");
    const s = padScalar(readIntegerBytes(outer, "signature s"), "s");
    assertFullyConsumed(outer, "signature outer sequence");

    return { r, s };
  } catch (error) {
    if (error instanceof SignatureParseError) throw error;
    throw new SignatureParseError("failed to parse KMS signature DER", {
      cause: error,
    });
  }
}
