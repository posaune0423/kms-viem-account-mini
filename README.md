<h1 align="center">🔐 kms-viem-account-mini</h1>

<table align="center">
  <tr>
    <td align="center" valign="middle">
      <a href="https://docs.aws.amazon.com/kms/">
        <img src="https://raw.githubusercontent.com/posaune0423/kms-viem-account-mini/main/docs/assets/kms-logo.png" alt="AWS KMS" height="120" />
      </a>
    </td>
    <td width="28"></td>
    <td align="center" valign="middle">
      <a href="https://viem.sh/">
        <img src="https://raw.githubusercontent.com/posaune0423/kms-viem-account-mini/main/docs/assets/viem-logo.png" alt="viem" height="120" />
      </a>
    </td>
  </tr>
</table>

<p align="center">
  Minimal AWS KMS-backed <code>viem</code> account for Ethereum signing.
</p>

<p align="center">
  <strong>Just 2 dependencies: viem + @aws-sdk/client-kms</strong> · TypeScript-native · Deno-hardened · JSR / npm ready
</p>

<p align="center">
  <a href="https://jsr.io/@posaune0423/kms-viem-account-mini">
    <img src="https://jsr.io/badges/@posaune0423/kms-viem-account-mini" alt="JSR package" />
  </a>
  <a href="https://jsr.io/@posaune0423/kms-viem-account-mini">
    <img src="https://jsr.io/badges/@posaune0423/kms-viem-account-mini/score" alt="JSR score" />
  </a>
  <a href="https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml">
    <img src="https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml/badge.svg" alt="CI" />
  </a>
  <a href="https://www.npmjs.com/package/kms-viem-account-mini">
    <img src="https://img.shields.io/npm/v/kms-viem-account-mini.svg" alt="npm package" />
  </a>
  <a href="https://npmjs.org/package/kms-viem-account-mini">
    <img src="https://img.shields.io/npm/d18m/kms-viem-account-mini" alt="npm downloads" />
  </a>
  <a href="https://deno.com/">
    <img src="https://img.shields.io/badge/Deno-2.x-000000?logo=deno&logoColor=white" alt="Deno 2" />
  </a>
  <a href="https://docs.aws.amazon.com/kms/latest/developerguide/symm-asymm-choose-key-spec.html">
    <img src="https://img.shields.io/badge/AWS%20KMS-ECC__SECG__P256K1-FF9900?logo=amazonaws&logoColor=white" alt="AWS KMS secp256k1" />
  </a>
  <a href="https://viem.sh/">
    <img src="https://img.shields.io/badge/viem-2.x-6C47FF" alt="viem" />
  </a>
  <a href="https://github.com/posaune0423/kms-viem-account-mini/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
  </a>
</p>

## Why

- Dependency footprint is just `viem` and `@aws-sdk/client-kms`.
- TypeScript-native implementation built with Deno.
- Uses Deno hardening like frozen lockfiles, `minimumDependencyAge`, and
  `nodeModulesDir: "none"`.
- Includes a small in-house DER parser for the exact ASN.1 KMS returns, so there
  is no extra ASN.1 dependency.
- Your private key stays in AWS KMS, but you still get a normal `viem` account.

## Usage

```ts
import { createKmsAccount } from "kms-viem-account-mini";
import { createWalletClient, http } from "viem";
import { sepolia } from "viem/chains";

const account = await createKmsAccount({
  keyId: process.env.AWS_KMS_KEY_ID!,
  region: "ap-northeast-1",
});

const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

const message = "hello from AWS KMS";
const signature = await walletClient.signMessage({
  account,
  message,
});

console.log({
  address: account.address,
  message,
  signature,
});
```

## Quick Start

### 1. Login to AWS

```bash
aws sso login
```

Your principal needs `kms:GetPublicKey` and `kms:Sign` on the target key.

### 2. Create a secp256k1 KMS key

```bash
aws kms create-key \
  --region ap-northeast-1 \
  --key-spec ECC_SECG_P256K1 \
  --key-usage SIGN_VERIFY
```

Copy `KeyMetadata.KeyId`.

### 3. Export the key id

```bash
export AWS_KMS_KEY_ID=your-key-id
```

### 4. Clone this repo

```bash
git clone https://github.com/posaune0423/kms-viem-account-mini.git
```

### 5. Go to the Bun example

```bash
cd kms-viem-account-mini/examples/minimum-bun
```

### 6. Install dependencies and run it

```bash
bun install
bun run index.ts
```

Example output:

```ts
{
  address: "0xC4902B92CC048194D3cD59047a99347B506FFaeE",
  message: "hello from AWS KMS",
  signature: "0x5b6b4c305b3f207f0a8c54ad462ee462fcc5ade246e7f4d03fc83f1e995c4eb0298e304ebbcc505e223534036ee33648a2d5fd241dd267846e792ef87556920f1b",
}
```

If it works, you have:

- created a KMS-backed Ethereum account
- connected it to `viem`
- produced your first testnet-context signature

The runnable sample is in:

- [examples/minimum-bun/index.ts](/Users/asumayamada/Private/posaune0423/kms-viem-account-mini/examples/minimum-bun/index.ts)

## API

`createKmsAccount()` returns a `viem`-compatible account with:

- `sign({ hash })`
- `signMessage({ message })`
- `signTypedData(...)`
- `signTransaction(...)`
