import {
  assertEquals,
  assertThrows,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseSecp256k1PublicKeyDer } from "../../src/lib/parse_secp256k1_public_key_der.ts";
import { PublicKeyParseError } from "../../src/utils/errors.ts";
import {
  hexToBytes,
  TEST_PUBLIC_KEY_DER_HEX,
  TEST_PUBLIC_KEY_HEX,
} from "./fixtures/crypto_fixtures.ts";

function mutateByte(
  bytes: Uint8Array,
  index: number,
  value: number,
): Uint8Array {
  const mutated = bytes.slice();
  mutated[index] = value;
  return mutated;
}

Deno.test("parseSecp256k1PublicKeyDer extracts the uncompressed public key", () => {
  const publicKey = parseSecp256k1PublicKeyDer(
    hexToBytes(TEST_PUBLIC_KEY_DER_HEX),
  );
  assertEquals(publicKey, TEST_PUBLIC_KEY_HEX);
});

Deno.test("parseSecp256k1PublicKeyDer rejects an unexpected algorithm OID", () => {
  const mutated = mutateByte(hexToBytes(TEST_PUBLIC_KEY_DER_HEX), 12, 0x02);

  assertThrows(
    () => parseSecp256k1PublicKeyDer(mutated),
    PublicKeyParseError,
    "unsupported public key algorithm OID",
  );
});

Deno.test("parseSecp256k1PublicKeyDer rejects an unexpected curve OID", () => {
  const mutated = mutateByte(hexToBytes(TEST_PUBLIC_KEY_DER_HEX), 19, 0x0b);

  assertThrows(
    () => parseSecp256k1PublicKeyDer(mutated),
    PublicKeyParseError,
    "unsupported public key curve OID",
  );
});

Deno.test("parseSecp256k1PublicKeyDer rejects BIT STRING values with unused bits", () => {
  const mutated = mutateByte(hexToBytes(TEST_PUBLIC_KEY_DER_HEX), 22, 0x01);

  assertThrows(
    () => parseSecp256k1PublicKeyDer(mutated),
    PublicKeyParseError,
    "unused bits",
  );
});

Deno.test("parseSecp256k1PublicKeyDer rejects non-uncompressed public keys", () => {
  const mutated = mutateByte(hexToBytes(TEST_PUBLIC_KEY_DER_HEX), 23, 0x03);

  assertThrows(
    () => parseSecp256k1PublicKeyDer(mutated),
    PublicKeyParseError,
    "must be uncompressed",
  );
});

Deno.test("parseSecp256k1PublicKeyDer rejects trailing bytes", () => {
  const mutated = hexToBytes(`${TEST_PUBLIC_KEY_DER_HEX}00`);

  assertThrows(
    () => parseSecp256k1PublicKeyDer(mutated),
    PublicKeyParseError,
    "failed to parse secp256k1 public key DER",
  );
});
