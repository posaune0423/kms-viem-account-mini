<h1 align="center">🔐 kms-viem-account-mini</h1>

<table align="center">
  <tr>
    <td align="center" valign="middle">
      <img src="./docs/assets/kms-logo.png" alt="AWS KMS" height="120" />
    </td>
    <td width="28"></td>
    <td align="center" valign="middle">
      <img src="./docs/assets/viem-logo.png" alt="viem" height="120" />
    </td>
  </tr>
</table>

<p align="center">
  Minimal AWS KMS-backed <code>viem</code> account for Ethereum signing.
</p>

<p align="center">
  <strong>Just 2 dependencies: viem + @aws-sdk/client-kms</strong> · TypeScript-native · Deno-hardened · JSR / npm ready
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
