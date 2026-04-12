import type { Hash, Hex } from "viem";
import type { LocalAccount } from "viem/accounts";

export type CreateKmsAccountConfig = {
  keyId: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
};

export type KmsSignatureScalars = {
  r: Uint8Array;
  s: Uint8Array;
};

export type KmsLocalAccount = LocalAccount<"kms"> & {
  sign: (parameters: { hash: Hash }) => Promise<Hex>;
};
