<h1 align="center">🔐 kms-viem-account-mini</h1>

<table align="center">
  <tr>
    <td align="center" valign="middle">
      <img src="https://raw.githubusercontent.com/posaune0423/kms-viem-account-mini/main/docs/assets/kms-logo.png" alt="AWS KMS" height="120" />
    </td>
    <td width="28"></td>
    <td align="center" valign="middle">
      <img src="https://raw.githubusercontent.com/posaune0423/kms-viem-account-mini/main/docs/assets/viem-logo.png" alt="viem" height="120" />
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
  <a href="https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml">
    <img src="https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml/badge.svg" alt="CI" />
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
  <img src="https://img.shields.io/badge/npm-ready-CB3837?logo=npm&logoColor=white" alt="npm ready" />
  <img src="https://img.shields.io/badge/JSR-ready-000000" alt="JSR ready" />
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

## Quick Start

### 1. Install

```bash
npm install kms-viem-account-mini viem
npm install --save-dev tsx typescript
```

### 2. Login to AWS

```bash
aws sso login
```

Your principal needs `kms:GetPublicKey` and `kms:Sign` on the target key.

### 3. Create a secp256k1 KMS key

```bash
aws kms create-key \
  --region ap-northeast-1 \
  --key-spec ECC_SECG_P256K1 \
  --key-usage SIGN_VERIFY
```

Copy `KeyMetadata.KeyId` and paste it into the script below.

### 4. Sign your first message with a Sepolia wallet client

Create `quickstart.ts`:

```ts
import { createKmsAccount } from "kms-viem-account-mini";
import { createWalletClient, http } from "viem";
import { sepolia } from "viem/chains";

const account = await createKmsAccount({
  keyId: "12345678-1234-1234-1234-1234567890ab",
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

### 5. Run it

```bash
npx tsx quickstart.ts
```

If it works, you have:

- created a KMS-backed Ethereum account
- connected it to `viem`
- produced your first testnet-context signature

## API

`createKmsAccount()` returns a `viem`-compatible account with:

- `sign({ hash })`
- `signMessage({ message })`
- `signTypedData(...)`
- `signTransaction(...)`
