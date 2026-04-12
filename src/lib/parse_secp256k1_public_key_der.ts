import {
  assertFullyConsumed,
  createReaderCursor,
  readBitString,
  readObjectIdentifier,
  readSequence,
} from "./asn1/reader.ts";
import { PublicKeyParseError } from "../utils/errors.ts";
import type { Hex } from "viem";

const EC_PUBLIC_KEY_OID = "1.2.840.10045.2.1";
const SECP256K1_OID = "1.3.132.0.10";

function bytesToHex(bytes: Uint8Array): Hex {
  return `0x${
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  }`;
}

/**
 * Expected SPKI shape:
 *
 * SEQUENCE {
 *   SEQUENCE {
 *     OBJECT IDENTIFIER ecPublicKey
 *     OBJECT IDENTIFIER secp256k1
 *   }
 *   BIT STRING <65-byte uncompressed public key>
 * }
 */
export function parseSecp256k1PublicKeyDer(publicKeyDer: Uint8Array): Hex {
  try {
    const topLevel = createReaderCursor(publicKeyDer);
    const outer = readSequence(topLevel, "public key outer sequence");
    assertFullyConsumed(topLevel, "public key top level");

    const algorithm = readSequence(outer, "public key algorithm sequence");
    const algorithmOid = readObjectIdentifier(
      algorithm,
      "public key algorithm OID",
    );
    const curveOid = readObjectIdentifier(algorithm, "public key curve OID");
    assertFullyConsumed(algorithm, "public key algorithm sequence");

    if (algorithmOid !== EC_PUBLIC_KEY_OID) {
      throw new PublicKeyParseError(
        `unsupported public key algorithm OID: ${algorithmOid}`,
      );
    }

    if (curveOid !== SECP256K1_OID) {
      throw new PublicKeyParseError(
        `unsupported public key curve OID: ${curveOid}`,
      );
    }

    const bitString = readBitString(outer, "public key bit string");
    assertFullyConsumed(outer, "public key outer sequence");

    if (bitString.unusedBits !== 0) {
      throw new PublicKeyParseError(
        `public key BIT STRING has ${bitString.unusedBits} unused bits`,
      );
    }

    if (bitString.bytes.length !== 65) {
      throw new PublicKeyParseError(
        `public key must be 65 bytes, got ${bitString.bytes.length}`,
      );
    }

    if (bitString.bytes[0] !== 0x04) {
      throw new PublicKeyParseError(
        "public key must be uncompressed and start with 0x04",
      );
    }

    return bytesToHex(bitString.bytes);
  } catch (error) {
    if (error instanceof PublicKeyParseError) throw error;
    throw new PublicKeyParseError("failed to parse secp256k1 public key DER", {
      cause: error,
    });
  }
}
