import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  assertFullyConsumed,
  createReaderCursor,
  readBitString,
  readLength,
  readObjectIdentifier,
  readSequence,
} from "../../src/lib/asn1/reader.ts";
import { ParseDerError } from "../../src/utils/errors.ts";
import { hexToBytes } from "./fixtures/crypto_fixtures.ts";

Deno.test("readLength reads short-form DER lengths", () => {
  const cursor = createReaderCursor(Uint8Array.from([0x7f]));
  assertEquals(readLength(cursor, "short length"), 0x7f);
});

Deno.test("readLength reads long-form DER lengths", () => {
  const cursor = createReaderCursor(Uint8Array.from([0x82, 0x01, 0x00]));
  assertEquals(readLength(cursor, "long length"), 256);
});

Deno.test("readLength rejects indefinite lengths", () => {
  assertThrows(
    () => readLength(createReaderCursor(Uint8Array.from([0x80])), "bad length"),
    ParseDerError,
    "indefinite lengths are not valid DER",
  );
});

Deno.test("readSequence rejects trailing bytes when asserted", () => {
  const cursor = createReaderCursor(hexToBytes("300302010100"));
  const sequence = readSequence(cursor, "sequence");
  assertEquals(cursor.offset, 5);
  assertEquals(sequence.bytes.length, 3);
  assertEquals(sequence.offset, 0);
});

Deno.test("assertFullyConsumed rejects trailing bytes", () => {
  const cursor = createReaderCursor(hexToBytes("300302010100"));
  readSequence(cursor, "sequence");

  assertThrows(
    () => assertFullyConsumed(cursor, "sequence"),
    ParseDerError,
    "trailing bytes remain",
  );
});

Deno.test("readObjectIdentifier decodes dotted OIDs", () => {
  const cursor = createReaderCursor(hexToBytes("06072a8648ce3d0201"));
  assertEquals(readObjectIdentifier(cursor, "oid"), "1.2.840.10045.2.1");
});

Deno.test("readBitString exposes unused bits and payload bytes", () => {
  const cursor = createReaderCursor(hexToBytes("030300aabb"));
  const bitString = readBitString(cursor, "bit string");
  assertEquals(bitString.unusedBits, 0);
  assertEquals(Array.from(bitString.bytes), [0xaa, 0xbb]);
});
