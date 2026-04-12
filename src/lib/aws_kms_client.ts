import {
  GetPublicKeyCommand,
  KMSClient,
  SignCommand,
} from "@aws-sdk/client-kms";
import type { Hash } from "viem";
import type { CreateKmsAccountConfig } from "../types.ts";
import { AwsKmsError, UnsupportedKeyError } from "../utils/errors.ts";

function hashToBytes(hash: Hash): Uint8Array {
  if (!hash.startsWith("0x") || hash.length % 2 !== 0) {
    throw new AwsKmsError("Sign", `invalid hash: ${hash}`);
  }

  const bytes = new Uint8Array((hash.length - 2) / 2);
  for (let index = 2, offset = 0; index < hash.length; index += 2, offset++) {
    bytes[offset] = Number.parseInt(hash.slice(index, index + 2), 16);
  }
  return bytes;
}

export type AwsKmsClientAdapter = {
  getPublicKeyDer: () => Promise<Uint8Array>;
  signDigestDer: (hash: Hash) => Promise<Uint8Array>;
};

export function createAwsKmsClient(
  config: CreateKmsAccountConfig,
): AwsKmsClientAdapter {
  const client = new KMSClient({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return {
    async getPublicKeyDer(): Promise<Uint8Array> {
      try {
        const response = await client.send(
          new GetPublicKeyCommand({
            KeyId: config.keyId,
          }),
        );

        if (response.KeySpec !== "ECC_SECG_P256K1") {
          throw new UnsupportedKeyError(
            `expected ECC_SECG_P256K1, got ${response.KeySpec ?? "unknown"}`,
          );
        }

        if (response.KeyUsage !== "SIGN_VERIFY") {
          throw new UnsupportedKeyError(
            `expected SIGN_VERIFY, got ${response.KeyUsage ?? "unknown"}`,
          );
        }

        if (!response.PublicKey) {
          throw new AwsKmsError(
            "GetPublicKey",
            "response did not include PublicKey",
          );
        }

        return new Uint8Array(response.PublicKey);
      } catch (error) {
        if (
          error instanceof UnsupportedKeyError || error instanceof AwsKmsError
        ) {
          throw error;
        }

        throw new AwsKmsError(
          "GetPublicKey",
          "unable to fetch KMS public key",
          {
            cause: error,
          },
        );
      }
    },

    async signDigestDer(hash: Hash): Promise<Uint8Array> {
      try {
        const response = await client.send(
          new SignCommand({
            KeyId: config.keyId,
            Message: hashToBytes(hash),
            MessageType: "DIGEST",
            SigningAlgorithm: "ECDSA_SHA_256",
          }),
        );

        if (!response.Signature) {
          throw new AwsKmsError("Sign", "response did not include Signature");
        }

        return new Uint8Array(response.Signature);
      } catch (error) {
        if (error instanceof AwsKmsError) throw error;
        throw new AwsKmsError("Sign", "unable to sign digest with KMS", {
          cause: error,
        });
      }
    },
  };
}
