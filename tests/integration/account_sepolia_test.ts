import {
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  createPublicClient,
  hashMessage,
  hashTypedData,
  http,
  recoverAddress,
} from "viem";
import { sepolia } from "viem/chains";
import { createKmsAccount } from "../../src/mod.ts";

const REQUIRED_ENV_VARS = [
  "AWS_KMS_KEY_ID",
] as const;
const SEPOLIA_RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";

function getEnvIfAccessible(
  name: (typeof REQUIRED_ENV_VARS)[number],
): string | undefined {
  try {
    return Deno.env.get(name);
  } catch (error) {
    if (error instanceof Deno.errors.NotCapable) {
      return undefined;
    }

    throw error;
  }
}

function hasRequiredEnv(): boolean {
  return REQUIRED_ENV_VARS.every((name) => Boolean(getEnvIfAccessible(name)));
}

Deno.test({
  name: "createKmsAccount integrates with AWS KMS and Sepolia",
  ignore: !hasRequiredEnv(),
  permissions: {
    env: true,
    net: true,
    sys: true,
  },
  async fn(t) {
    const account = await createKmsAccount({
      keyId: Deno.env.get("AWS_KMS_KEY_ID")!,
      region: Deno.env.get("AWS_REGION") ?? Deno.env.get("AWS_KMS_REGION"),
    });

    const publicClient = createPublicClient({
      chain: sepolia,
      transport: http(SEPOLIA_RPC_URL),
    });

    await t.step("account creation", () => {
      assertExists(account.address);
      assertExists(account.publicKey);
      assertEquals(account.source, "kms");
    });

    await t.step("message signing", async () => {
      const message = "kms-viem-account-mini integration";
      const signature = await account.signMessage({ message });
      const recovered = await recoverAddress({
        hash: hashMessage(message),
        signature,
      });

      assertEquals(recovered, account.address);
    });

    await t.step("typed data signing", async () => {
      const typedData = {
        domain: {
          name: "kms-viem-account-mini",
          version: "1",
          chainId: sepolia.id,
        },
        primaryType: "Greeting" as const,
        types: {
          Greeting: [{ name: "message", type: "string" }],
        },
        message: {
          message: "hello from integration test",
        },
      };
      const signature = await account.signTypedData(typedData);
      const recovered = await recoverAddress({
        hash: hashTypedData(typedData),
        signature,
      });

      assertEquals(recovered, account.address);
    });

    let transactionHash: `0x${string}` | undefined;

    await t.step("transaction send", async () => {
      const balance = await publicClient.getBalance({
        address: account.address,
      });
      if (balance === 0n) {
        throw new Error(
          `Sepolia account ${account.address} must be pre-funded before running the integration test`,
        );
      }

      const nonce = await publicClient.getTransactionCount({
        address: account.address,
      });
      const gasPrice = await publicClient.getGasPrice();

      transactionHash = await publicClient.sendRawTransaction({
        serializedTransaction: await account.signTransaction({
          chainId: sepolia.id,
          type: "eip1559",
          nonce,
          gas: 21_000n,
          maxFeePerGas: gasPrice * 2n,
          maxPriorityFeePerGas: gasPrice,
          to: account.address,
          value: 0n,
        }),
      });

      assertExists(transactionHash);
    });

    await t.step("receipt confirmation", async () => {
      if (!transactionHash) return;

      const receipt = await publicClient.waitForTransactionReceipt({
        hash: transactionHash!,
      });

      assertEquals(receipt.status, "success");
    });
  },
});
