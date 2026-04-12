import type {
  Hash,
  Hex,
  SignableMessage,
  TransactionSerializable,
  TypedData,
  TypedDataDefinition,
} from "viem";
import {
  hashMessage,
  hashTypedData,
  keccak256,
  serializeTransaction,
} from "viem";
import { publicKeyToAddress, toAccount } from "viem/accounts";
import { parseKmsSignatureDer } from "./lib/parse_kms_signature_der.ts";
import { parseSecp256k1PublicKeyDer } from "./lib/parse_secp256k1_public_key_der.ts";
import {
  createEthereumSignature,
  serializeEthereumSignature,
} from "./signature.ts";
import type { CreateKmsAccountConfig, KmsLocalAccount } from "./types.ts";

type KmsAccountDependencies = {
  getPublicKeyDer: () => Promise<Uint8Array>;
  signDigestDer: (hash: Hash) => Promise<Uint8Array>;
};

async function signDigest(
  parameters: {
    address: KmsLocalAccount["address"];
    hash: Hash;
    signDigestDer: KmsAccountDependencies["signDigestDer"];
  },
) {
  const derSignature = await parameters.signDigestDer(parameters.hash);
  const scalars = parseKmsSignatureDer(derSignature);
  return await createEthereumSignature({
    address: parameters.address,
    hash: parameters.hash,
    scalars,
  });
}

function normalizeTransactionForSigning<T extends TransactionSerializable>(
  transaction: T,
): T {
  if (transaction.type === "eip4844") {
    return {
      ...transaction,
      sidecars: false,
    };
  }

  return transaction;
}

export async function createKmsLocalAccount(
  dependencies: KmsAccountDependencies,
): Promise<KmsLocalAccount> {
  const publicKey = parseSecp256k1PublicKeyDer(
    await dependencies.getPublicKeyDer(),
  );
  const address = publicKeyToAddress(publicKey);

  const account = toAccount({
    address,
    async sign({ hash }: { hash: Hash }): Promise<Hex> {
      const signature = await signDigest({
        address,
        hash,
        signDigestDer: dependencies.signDigestDer,
      });

      return serializeEthereumSignature(signature);
    },
    async signMessage(
      { message }: { message: SignableMessage },
    ): Promise<Hex> {
      const signature = await signDigest({
        address,
        hash: hashMessage(message),
        signDigestDer: dependencies.signDigestDer,
      });

      return serializeEthereumSignature(signature);
    },
    async signTypedData<
      const typedData extends TypedData | Record<string, unknown>,
      primaryType extends keyof typedData | "EIP712Domain" = keyof typedData,
    >(
      typedDataDefinition: TypedDataDefinition<typedData, primaryType>,
    ): Promise<Hex> {
      const signature = await signDigest({
        address,
        hash: hashTypedData(typedDataDefinition),
        signDigestDer: dependencies.signDigestDer,
      });

      return serializeEthereumSignature(signature);
    },
    async signTransaction(transaction, options): Promise<Hex> {
      const serializer = options?.serializer ?? serializeTransaction;
      const signableTransaction = normalizeTransactionForSigning(transaction);
      const hash = keccak256(await serializer(signableTransaction));
      const signature = await signDigest({
        address,
        hash,
        signDigestDer: dependencies.signDigestDer,
      });

      return await serializer(transaction, signature);
    },
  });

  return {
    ...account,
    publicKey,
    source: "kms",
    sign: account.sign!,
    signMessage: account.signMessage!,
    signTransaction: account.signTransaction!,
    signTypedData: account.signTypedData!,
  };
}

/**
 * Create a `viem`-compatible account backed by an AWS KMS secp256k1 key.
 *
 * The returned account derives its Ethereum address from `GetPublicKey`, then
 * uses KMS `Sign` for all signing operations while keeping the private key
 * inside AWS KMS.
 *
 * @param config AWS KMS key selection and optional region override.
 * @returns A `viem` local account with `sign`, `signMessage`,
 * `signTypedData`, and `signTransaction`.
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
 * ```
 */
export async function createKmsAccount(
  config: CreateKmsAccountConfig,
): Promise<KmsLocalAccount> {
  const { createAwsKmsClient } = await import("./lib/aws_kms_client.ts");
  const kmsClient = createAwsKmsClient(config);
  return await createKmsLocalAccount(kmsClient);
}
