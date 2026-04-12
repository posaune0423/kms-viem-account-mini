# kms-viem-account-mini

> Minimal AWS KMS backed `viem` account for Ethereum signing with
> `ECC_SECG_P256K1`.

[![CI](https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml/badge.svg)](https://github.com/posaune0423/kms-viem-account-mini/actions/workflows/ci.yml)
[![Deno 2](https://img.shields.io/badge/Deno-2.x-000000?logo=deno&logoColor=white)](https://deno.com/)
[![AWS KMS secp256k1](https://img.shields.io/badge/AWS%20KMS-ECC__SECG__P256K1-FF9900?logo=amazonaws&logoColor=white)](https://docs.aws.amazon.com/kms/latest/developerguide/symm-asymm-choose-key-spec.html)
[![viem](https://img.shields.io/badge/viem-2.x-6C47FF)](https://viem.sh/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

`kms-viem-account-mini` keeps your secp256k1 private key inside AWS KMS and
still gives you a `viem` account you can hand directly to `createWalletClient`.

AWS credentials are resolved by the standard AWS SDK for JavaScript v3 provider
chain. This library does not require `accessKeyId` or `secretAccessKey` to be
passed into `createKmsAccount()`.

## Why this exists

- Keep Ethereum signing keys inside AWS KMS instead of process memory.
- Use the account directly with `viem` without a custom signer abstraction.
- Minimize runtime dependencies to `viem` and `@aws-sdk/client-kms`.
- Parse only the specific DER structures returned by KMS instead of pulling in a
  general ASN.1 stack.

## Minimal usage

Install the package:

```bash
npm install kms-viem-account-mini
```

The smallest useful flow is: create the account and sign a message.

```ts
import { createKmsAccount } from "kms-viem-account-mini";

const account = await createKmsAccount({
  keyId: "12345678-1234-1234-1234-1234567890ab",
  region: "ap-northeast-1",
});

const signature = await account.signMessage({
  message: "hello from AWS KMS",
});

console.log(account.address);
console.log(signature);
```

## Quick start

This is the fastest end-to-end path from creating an AWS KMS key to producing a
`viem` signature.

### 1. Install the package

```bash
npm install kms-viem-account-mini
npm install --save-dev tsx typescript
```

### 2. Authenticate with AWS

Use any standard AWS SDK authentication flow. For local development, AWS
recommends the shared config / profile flow such as AWS IAM Identity Center:

```bash
aws sso login
```

If you already use environment credentials, ECS task roles, EC2 instance
profiles, or shared credentials files, the SDK will use those automatically.

### 3. Create a secp256k1 signing key in AWS KMS

```bash
aws kms create-key \
  --region ap-northeast-1 \
  --key-spec ECC_SECG_P256K1 \
  --key-usage SIGN_VERIFY
```

Copy the returned `KeyMetadata.KeyId` or `KeyMetadata.Arn` and paste it into
your app.

Example:

`12345678-1234-1234-1234-1234567890ab`

### 4. Attach the minimum IAM permissions

If your current principal does not already have the right permissions, allow
only these two actions on the single key. Here the IAM `Resource` should still
be the full key ARN:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["kms:GetPublicKey", "kms:Sign"],
      "Resource": "arn:aws:kms:ap-northeast-1:123456789012:key/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
    }
  ]
}
```

### 5. Create a quickstart script

Create `quickstart.ts`:

```ts
import { createKmsAccount } from "kms-viem-account-mini";

const account = await createKmsAccount({
  keyId: "12345678-1234-1234-1234-1234567890ab",
  region: "ap-northeast-1",
});

const signature = await account.signMessage({
  message: "kms-viem-account-mini quick start",
});

console.log({ address: account.address, signature });
```

### 6. Run it

```bash
npx tsx quickstart.ts
```

If everything is wired correctly, you will get:

- the Ethereum address derived from the KMS public key
- a valid EIP-191 signature produced through AWS KMS

## Supported operations

The returned account is `viem`-compatible and supports:

- `sign({ hash })`
- `signMessage({ message })`
- `signTypedData(...)`
- `signTransaction(...)`

## Use with viem

If you want to pass the account into a `viem` wallet client, install `viem`
alongside the package:

```bash
npm install kms-viem-account-mini viem
```

Then use it like a normal `viem` account:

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

const signature = await walletClient.signMessage({
  account,
  message: "hello from viem",
});
```

For a full network-backed flow, see
[`tests/integration/account_sepolia_test.ts`](tests/integration/account_sepolia_test.ts).

## Security model

- The private key never leaves AWS KMS.
- Only `kms:GetPublicKey` and `kms:Sign` are required at runtime.
- KMS DER responses are parsed by a small purpose-built reader instead of a
  general ASN.1 dependency.
- High-`s` signatures are normalized to low-`s` before Ethereum serialization.
- Dependencies are constrained through frozen lockfiles, `minimumDependencyAge`,
  and `nodeModulesDir: "none"`.

## Testing

Install and resolve dependencies through the repo's hardened Deno configuration:

```bash
deno task install:secure
```

Run the checks:

```bash
deno task lint
deno task test:unit
deno task test:integration
deno task audit
```

Build the npm package with dnt:

```bash
deno task build:npm -- 0.1.0
```

Notes:

- `test:integration` uses real AWS KMS.
- The Sepolia transaction part requires the derived address to be pre-funded.
- If `AWS_KMS_KEY_ID` is missing, the integration test is ignored.
- The npm build emits `npm/package.json` with the package metadata for
  `kms-viem-account-mini` and includes the root `LICENSE` and `README.md`.

## Project docs

- [Product requirements](docs/PRD.md)
- [Source layout](docs/STRUCTURE.md)
- [Integration example](tests/integration/account_sepolia_test.ts)

## Status

This repository is source-first today. The current README intentionally
documents the flow that already works in-repo, without assuming JSR or npm
publication metadata is finalized.
