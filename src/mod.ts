/**
 * AWS KMS-backed `viem` account primitives for Ethereum signing.
 *
 * The package turns an AWS KMS `ECC_SECG_P256K1` key into a `viem`-compatible
 * account that can sign hashes, messages, typed data, and transactions without
 * exposing the private key to your application process.
 *
 * @example
 * ```ts
 * import { createKmsAccount } from "@posaune0423/kms-viem-account-mini";
 *
 * const account = await createKmsAccount({
 *   keyId: process.env.AWS_KMS_KEY_ID!,
 *   region: "ap-northeast-1",
 * });
 *
 * const signature = await account.signMessage({
 *   message: "hello from AWS KMS",
 * });
 *
 * console.log(account.address, signature);
 * ```
 *
 * @module
 */
export { createKmsAccount } from "./create_kms_account.ts";
export type { CreateKmsAccountConfig, KmsLocalAccount } from "./types.ts";
export {
  AwsKmsError,
  InvalidSignatureError,
  KmsViemAccountError,
  ParseDerError,
  PublicKeyParseError,
  SignatureParseError,
  UnsupportedKeyError,
} from "./utils/errors.ts";
