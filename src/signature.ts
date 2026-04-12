import type { Address, Hash, Hex } from "viem";
import { recoverAddress, serializeSignature } from "viem";
import type { KmsSignatureScalars } from "./types.ts";
import { InvalidSignatureError } from "./utils/errors.ts";

const SECP256K1_ORDER =
  0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP256K1_HALF_ORDER = SECP256K1_ORDER / 2n;

export type EthereumSignature = {
  r: Hex;
  s: Hex;
  v: bigint;
  yParity: 0 | 1;
};

function bytesToHex(bytes: Uint8Array): Hex {
  return `0x${
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  }`;
}

function hexToBigInt(hex: Hex): bigint {
  return BigInt(hex);
}

function bigintToHex(value: bigint, size = 32): Hex {
  const hex = value.toString(16);
  if (hex.length > size * 2) {
    throw new InvalidSignatureError(
      `signature scalar does not fit in ${size} bytes`,
    );
  }
  return `0x${hex.padStart(size * 2, "0")}`;
}

function toChecksumComparable(address: Address): string {
  return address.toLowerCase();
}

export async function createEthereumSignature(
  parameters: {
    address: Address;
    hash: Hash;
    scalars: KmsSignatureScalars;
  },
): Promise<EthereumSignature> {
  const normalizedR = bytesToHex(parameters.scalars.r);
  const normalizedS = (() => {
    const s = hexToBigInt(bytesToHex(parameters.scalars.s));
    return s > SECP256K1_HALF_ORDER ? SECP256K1_ORDER - s : s;
  })();

  const signatureBase = {
    r: normalizedR,
    s: bigintToHex(normalizedS),
  } as const;

  for (const yParity of [0, 1] as const) {
    const recovered = await recoverAddress({
      hash: parameters.hash,
      signature: {
        ...signatureBase,
        yParity,
      },
    });

    if (
      toChecksumComparable(recovered) ===
        toChecksumComparable(parameters.address)
    ) {
      return {
        ...signatureBase,
        v: yParity === 0 ? 27n : 28n,
        yParity,
      };
    }
  }

  throw new InvalidSignatureError(
    "could not recover the expected address from the KMS signature",
  );
}

export function serializeEthereumSignature(signature: EthereumSignature): Hex {
  return serializeSignature(signature);
}
