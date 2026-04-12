import type { Hash, Hex } from "viem";
import type { LocalAccount } from "viem/accounts";

/** Configuration for {@link createKmsAccount}. */
export type CreateKmsAccountConfig = {
  /**
   * AWS KMS key identifier to use for signing.
   *
   * KMS accepts a key ID, key ARN, alias name, or alias ARN.
   */
  keyId: string;
  /** AWS region for the target KMS key. If omitted, the AWS SDK resolves it. */
  region?: string;
};

/** Parsed `r`/`s` signature scalars extracted from the DER payload returned by KMS. */
export type KmsSignatureScalars = {
  /** 32-byte `r` scalar. */
  r: Uint8Array;
  /** 32-byte `s` scalar. */
  s: Uint8Array;
};

/**
 * `viem` local account extended with `source: "kms"`.
 *
 * The returned account is compatible with `createWalletClient` and exposes the
 * standard signing helpers plus a raw digest signer.
 */
export type KmsLocalAccount = LocalAccount<"kms"> & {
  /** Sign a pre-hashed 32-byte digest with the backing AWS KMS key. */
  sign: (parameters: { hash: Hash }) => Promise<Hex>;
};
