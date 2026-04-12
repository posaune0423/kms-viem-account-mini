import {
  assert,
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import type { Hash, TransactionSerializable } from "viem";
import {
  hashMessage,
  hashTypedData,
  keccak256,
  parseTransaction,
  recoverAddress,
  serializeTransaction,
} from "viem";
import { createKmsLocalAccount } from "../../src/create_kms_account.ts";
import { parseKmsSignatureDer } from "../../src/lib/parse_kms_signature_der.ts";
import {
  createEthereumSignature,
  type EthereumSignature,
} from "../../src/signature.ts";
import {
  hexToBytes,
  signDigestDer,
  TEST_ADDRESS,
  TEST_PUBLIC_KEY_DER_HEX,
  TEST_PUBLIC_KEY_HEX,
} from "./fixtures/crypto_fixtures.ts";

const SECP256K1_HALF_ORDER =
  0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0n;
const SECP256K1_ORDER =
  0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;

function signatureScalarToBigInt(signature: EthereumSignature["s"]): bigint {
  return BigInt(signature);
}

function bigintToBytes(value: bigint, size = 32): Uint8Array {
  const hex = value.toString(16).padStart(size * 2, "0");
  return hexToBytes(hex);
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  return BigInt(
    `0x${
      Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
    }`,
  );
}

function createFakeDependencies() {
  return {
    getPublicKeyDer(): Promise<Uint8Array> {
      return Promise.resolve(hexToBytes(TEST_PUBLIC_KEY_DER_HEX));
    },
    signDigestDer(hash: Hash): Promise<Uint8Array> {
      return Promise.resolve(signDigestDer(hash));
    },
  };
}

Deno.test("createKmsLocalAccount returns a viem-compatible kms account", async () => {
  const account = await createKmsLocalAccount(createFakeDependencies());

  assertEquals(account.address, TEST_ADDRESS);
  assertEquals(account.publicKey, TEST_PUBLIC_KEY_HEX);
  assertEquals(account.source, "kms");
  assertEquals(account.type, "local");
  assertExists(account.sign);
  assertExists(account.signMessage);
  assertExists(account.signTypedData);
  assertExists(account.signTransaction);
});

Deno.test("account.sign signs a raw hash", async () => {
  const account = await createKmsLocalAccount(createFakeDependencies());
  const hash =
    "0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432";
  const signature = await account.sign({ hash });
  const recovered = await recoverAddress({ hash, signature });

  assertEquals(recovered, TEST_ADDRESS);
});

Deno.test("account.signMessage signs EIP-191 messages", async () => {
  const account = await createKmsLocalAccount(createFakeDependencies());
  const message = "kms-viem-account-mini";
  const signature = await account.signMessage({ message });
  const recovered = await recoverAddress({
    hash: hashMessage(message),
    signature,
  });

  assertEquals(recovered, TEST_ADDRESS);
});

Deno.test("account.signTypedData signs EIP-712 payloads", async () => {
  const account = await createKmsLocalAccount(createFakeDependencies());
  const typedData = {
    domain: {
      name: "kms-viem-account-mini",
      version: "1",
      chainId: 1,
    },
    primaryType: "Greeting" as const,
    types: {
      Greeting: [{ name: "message", type: "string" }],
    },
    message: {
      message: "hello from aws kms",
    },
  };
  const signature = await account.signTypedData(typedData);
  const recovered = await recoverAddress({
    hash: hashTypedData(typedData),
    signature,
  });

  assertEquals(recovered, TEST_ADDRESS);
});

Deno.test("account.signTransaction wires the serializer and produces a recoverable transaction", async () => {
  const account = await createKmsLocalAccount(createFakeDependencies());
  const transaction = {
    chainId: 1,
    type: "eip1559" as const,
    nonce: 0,
    gas: 21_000n,
    maxFeePerGas: 2_000_000_000n,
    maxPriorityFeePerGas: 1_000_000_000n,
    to: TEST_ADDRESS,
    value: 0n,
  } satisfies TransactionSerializable;

  const signedTransaction = await account.signTransaction(transaction);
  const parsed = parseTransaction(signedTransaction);
  const hash = keccak256(serializeTransaction(transaction));

  assertEquals(parsed.to?.toLowerCase(), TEST_ADDRESS.toLowerCase());
  assert(parsed.r !== undefined);
  assert(parsed.s !== undefined);
  assert(parsed.yParity !== undefined);

  const recovered = await recoverAddress({
    hash,
    signature: {
      r: parsed.r,
      s: parsed.s,
      yParity: parsed.yParity,
    },
  });

  assertEquals(recovered.toLowerCase(), TEST_ADDRESS.toLowerCase());
});

Deno.test("createEthereumSignature normalizes high-s signatures back to low-s", async () => {
  const hash =
    "0x56570de287d73cd1cb6092bb8fdee6173974955fdef345ae579ee9f475ea7432";
  const lowSignature = parseKmsSignatureDer(signDigestDer(hash));
  const lowS = bytesToBigInt(lowSignature.s);
  const highS = SECP256K1_ORDER - lowS;

  const signature = await createEthereumSignature({
    address: TEST_ADDRESS,
    hash,
    scalars: {
      r: lowSignature.r,
      s: bigintToBytes(highS),
    },
  });

  assert(signatureScalarToBigInt(signature.s) <= SECP256K1_HALF_ORDER);
  assertEquals(await recoverAddress({ hash, signature }), TEST_ADDRESS);
});
