import {
  ASN1_TAG_BIT_STRING,
  ASN1_TAG_INTEGER,
  ASN1_TAG_OBJECT_IDENTIFIER,
  ASN1_TAG_SEQUENCE,
} from "./constants.ts";
import type { Asn1BitString, Asn1Element, Asn1ReaderCursor } from "./types.ts";
import { ParseDerError } from "../../utils/errors.ts";

export function createReaderCursor(bytes: Uint8Array): Asn1ReaderCursor {
  return { bytes, offset: 0 };
}

function assertReadable(
  cursor: Asn1ReaderCursor,
  length: number,
  context: string,
): void {
  if (cursor.offset + length > cursor.bytes.length) {
    throw new ParseDerError(
      `${context}: DER ended unexpectedly at offset ${cursor.offset}`,
    );
  }
}

function readByte(cursor: Asn1ReaderCursor, context: string): number {
  assertReadable(cursor, 1, context);
  return cursor.bytes[cursor.offset++]!;
}

function readBytes(
  cursor: Asn1ReaderCursor,
  length: number,
  context: string,
): Uint8Array {
  assertReadable(cursor, length, context);
  const start = cursor.offset;
  cursor.offset += length;
  return cursor.bytes.slice(start, cursor.offset);
}

// Tags are the first structural gate in DER parsing. We read them explicitly so
// that each higher-level helper can fail with a precise "expected X, got Y"
// error instead of silently consuming the wrong element shape.
export function readTag(
  cursor: Asn1ReaderCursor,
  expectedTag: number,
  context: string,
): number {
  const tag = readByte(cursor, `${context} tag`);

  if (tag !== expectedTag) {
    throw new ParseDerError(
      `${context}: expected tag 0x${expectedTag.toString(16)}, got 0x${
        tag.toString(16)
      }`,
    );
  }

  return tag;
}

// DER only allows definite lengths. We support short-form and long-form
// encodings because AWS can legally emit either, but we reject indefinite
// lengths and truncated payloads to keep the reader strict and auditable.
export function readLength(
  cursor: Asn1ReaderCursor,
  context: string,
): number {
  const first = readByte(cursor, `${context} length`);

  if ((first & 0x80) === 0) return first;

  const octetCount = first & 0x7f;
  if (octetCount === 0) {
    throw new ParseDerError(
      `${context}: indefinite lengths are not valid DER`,
    );
  }

  if (octetCount > 4) {
    throw new ParseDerError(
      `${context}: DER length uses too many bytes (${octetCount})`,
    );
  }

  const lengthBytes = readBytes(cursor, octetCount, `${context} length bytes`);
  let length = 0;
  for (const byte of lengthBytes) {
    length = (length << 8) | byte;
  }

  return length;
}

function readElement(
  cursor: Asn1ReaderCursor,
  expectedTag: number,
  context: string,
): Asn1Element {
  const start = cursor.offset;
  const tag = readTag(cursor, expectedTag, context);
  const length = readLength(cursor, context);
  const value = readBytes(cursor, length, `${context} value`);
  const end = cursor.offset;
  return { tag, value, start, end };
}

// A SEQUENCE introduces a nested DER scope. We return a fresh cursor over the
// sequence payload so callers can validate the exact inner layout and reject
// any trailing bytes left inside the sequence.
export function readSequence(
  cursor: Asn1ReaderCursor,
  context: string,
): Asn1ReaderCursor {
  const element = readElement(cursor, ASN1_TAG_SEQUENCE, context);
  return createReaderCursor(element.value);
}

// INTEGER values are consumed as raw bytes here. Sign handling, scalar padding,
// and domain-specific constraints belong to the caller because ASN.1 alone
// cannot know whether a given INTEGER is an ECDSA scalar or something else.
export function readIntegerBytes(
  cursor: Asn1ReaderCursor,
  context: string,
): Uint8Array {
  return readElement(cursor, ASN1_TAG_INTEGER, context).value;
}

// We only need textual OIDs so the caller can compare them against the exact
// secp256k1 identifiers required by KMS. This is intentionally not a general
// schema layer; it is just enough decoding to make those comparisons explicit.
export function readObjectIdentifier(
  cursor: Asn1ReaderCursor,
  context: string,
): string {
  const bytes = readElement(cursor, ASN1_TAG_OBJECT_IDENTIFIER, context).value;

  if (bytes.length === 0) {
    throw new ParseDerError(`${context}: OID payload is empty`);
  }

  const first = bytes[0]!;
  const arcs = [Math.floor(first / 40), first % 40];

  let value = 0;
  for (const byte of bytes.slice(1)) {
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) {
      arcs.push(value);
      value = 0;
    }
  }

  if ((bytes[bytes.length - 1]! & 0x80) !== 0) {
    throw new ParseDerError(`${context}: OID payload ended mid-arc`);
  }

  return arcs.join(".");
}

// BIT STRING prepends an "unused bits" byte before the actual payload. The
// KMS public key parser needs that byte to enforce "unused bits = 0", so we
// expose both pieces instead of hiding the detail here.
export function readBitString(
  cursor: Asn1ReaderCursor,
  context: string,
): Asn1BitString {
  const value = readElement(cursor, ASN1_TAG_BIT_STRING, context).value;

  if (value.length === 0) {
    throw new ParseDerError(`${context}: BIT STRING payload is empty`);
  }

  return {
    unusedBits: value[0]!,
    bytes: value.slice(1),
  };
}

export function assertFullyConsumed(
  cursor: Asn1ReaderCursor,
  context: string,
): void {
  if (cursor.offset !== cursor.bytes.length) {
    throw new ParseDerError(
      `${context}: trailing bytes remain at offset ${cursor.offset}`,
    );
  }
}
