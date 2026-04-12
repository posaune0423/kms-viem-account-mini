import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseKmsSignatureDer } from "../../src/lib/parse_kms_signature_der.ts";
import { SignatureParseError } from "../../src/utils/errors.ts";
import { hexToBytes } from "./fixtures/crypto_fixtures.ts";

function encodeLength(length: number): number[] {
  if (length < 0x80) return [length];

  const bytes: number[] = [];
  let remaining = length;
  while (remaining > 0) {
    bytes.unshift(remaining & 0xff);
    remaining >>= 8;
  }

  return [0x80 | bytes.length, ...bytes];
}

function encodeInteger(bytes: Uint8Array): number[] {
  return [0x02, ...encodeLength(bytes.length), ...bytes];
}

function encodeSequence(parts: Uint8Array[]): Uint8Array {
  const value = Uint8Array.from(parts.flatMap((part) => [...part]));
  return Uint8Array.from([0x30, ...encodeLength(value.length), ...value]);
}

function buildSignatureDer(r: Uint8Array, s: Uint8Array): Uint8Array {
  return encodeSequence([
    Uint8Array.from(encodeInteger(r)),
    Uint8Array.from(encodeInteger(s)),
  ]);
}

Deno.test("parseKmsSignatureDer returns 32-byte scalars", () => {
  const parsed = parseKmsSignatureDer(
    hexToBytes(
      "3046022100913e8749478504de6419044af7d47675570c94d2c05b3625cbb9f4559b2f792f022100ed7bb70b884a861bd5430c09ecb26a1ea06b28ff85c8c0d0d13435374eece966",
    ),
  );

  assertEquals(parsed.r.length, 32);
  assertEquals(parsed.s.length, 32);
});

Deno.test("parseKmsSignatureDer left-pads 31-byte scalars", () => {
  const der = buildSignatureDer(
    Uint8Array.from({ length: 31 }, (_, index) => index + 1),
    Uint8Array.from({ length: 32 }, (_, index) => index + 1),
  );

  const parsed = parseKmsSignatureDer(der);
  assertEquals(parsed.r.length, 32);
  assertEquals(parsed.r[0], 0);
  assertEquals(parsed.r[31], 31);
});

Deno.test("parseKmsSignatureDer trims a leading sign byte from 33-byte scalars", () => {
  const der = buildSignatureDer(
    Uint8Array.from([
      0x00,
      ...Uint8Array.from({ length: 32 }, (_, index) => index + 1),
    ]),
    Uint8Array.from({ length: 32 }, (_, index) => index + 1),
  );

  const parsed = parseKmsSignatureDer(der);
  assertEquals(parsed.r.length, 32);
  assertEquals(parsed.r[0], 1);
});

Deno.test("parseKmsSignatureDer rejects 33-byte scalars without a leading 0x00", () => {
  const der = buildSignatureDer(
    Uint8Array.from({ length: 33 }, (_, index) => index + 1),
    Uint8Array.from({ length: 32 }, (_, index) => index + 1),
  );

  assertThrows(
    () => parseKmsSignatureDer(der),
    SignatureParseError,
    "does not start with 0x00",
  );
});

Deno.test("parseKmsSignatureDer rejects invalid scalar lengths", () => {
  const der = buildSignatureDer(
    Uint8Array.from({ length: 30 }, (_, index) => index + 1),
    Uint8Array.from({ length: 32 }, (_, index) => index + 1),
  );

  assertThrows(
    () => parseKmsSignatureDer(der),
    SignatureParseError,
    "must be 31, 32, or 33 bytes",
  );
});
