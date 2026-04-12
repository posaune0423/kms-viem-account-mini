# 🔐 kms-viem-account-mini

|   |   |   |
| - | - | - |
|   |   |   |

Minimal AWS KMS-backed `viem` account for Ethereum signing.

**Just 2 dependencies: viem + @aws-sdk/client-kms** · TypeScript-native ·
Deno-hardened · JSR / npm ready

## Why

- Dependency footprint is just `viem` and `@aws-sdk/client-kms`.
- TypeScript-native implementation built with Deno.
- Uses Deno hardening like frozen lockfiles, `minimumDependencyAge`, and
  `nodeModulesDir: "none"`.
- Includes a small in-house DER parser for the exact ASN.1 KMS returns, so there
  is no extra ASN.1 dependency.
- Your private key stays in AWS KMS, but you still get a normal `viem` account.

## Quick Start

Use the verified Bun sample in
[examples/minimum-bun/index.ts](/Users/asumayamada/Private/posaune0423/kms-viem-account-mini/examples/minimum-bun/index.ts).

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

### 3. Put the key id in `.env`

```bash
cat > .env <<'EOF'
AWS_KMS_KEY_ID=your-key-id
EOF
```

### 4. Install and run the sample

```bash
cd examples/minimum-bun
bun install
dotenvx run -f ../../.env -- bun run index.ts
```

If it works, you have:

- created a KMS-backed Ethereum account
- connected it to `viem`
- produced your first testnet-context signature

The sample itself is in:

- [examples/minimum-bun/index.ts](/Users/asumayamada/Private/posaune0423/kms-viem-account-mini/examples/minimum-bun/index.ts)
- [examples/minimum-bun/package.json](/Users/asumayamada/Private/posaune0423/kms-viem-account-mini/examples/minimum-bun/package.json)

## API

`createKmsAccount()` returns a `viem`-compatible account with:

- `sign({ hash })`
- `signMessage({ message })`
- `signTypedData(...)`
- `signTransaction(...)`
