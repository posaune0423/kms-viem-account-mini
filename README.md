# kms-viem-account-mini

AWS KMS の `ECC_SECG_P256K1` 鍵で EVM 署名を行い、`viem` の `account`
としてそのまま使うための最小依存 Deno ライブラリです。

runtime dependency は次の 2 つだけを前提にします。

- `viem`
- `@aws-sdk/client-kms`

## Quick Start

この章では、AWS KMS の鍵準備から IAM policy、環境変数設定、`viem`
での署名確認、Sepolia 送信確認までを最短で行う流れをまとめます。

### 1. Prerequisites

以下を前提にします。

- Deno がインストール済みである
- AWS KMS に `ECC_SECG_P256K1` 鍵が存在する
- IAM user に `kms:GetPublicKey` と `kms:Sign` 権限がある
- KMS 由来 address に Sepolia ETH が入っている

### 2. Create or Select a KMS Key

AWS KMS 上で署名用の `ECC_SECG_P256K1` 鍵を用意します。

- Key spec は `ECC_SECG_P256K1`
- Key usage は `SIGN_VERIFY`
- 作成後に key ARN か key ID を控える

このライブラリはその鍵に対して次の 2 操作だけを使います。

- `kms:GetPublicKey`
- `kms:Sign`

### 3. Attach a Minimal IAM Policy

IAM user には、対象 KMS key に対して最小権限だけを与えます。

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["kms:GetPublicKey", "kms:Sign"],
      "Resource": "arn:aws:kms:ap-northeast-1:337834377699:key/867d67e1-3f3c-4ab1-845f-13337c86064f"
    }
  ]
}
```

注意点は以下です。

- `Resource` は自分の KMS key ARN に置き換える
- policy はできるだけ key 単位で絞る
- この quick start では追加権限を前提にしない

### 4. Export Environment Variables

このリポジトリで使う env var は次の 4 つだけです。

```bash
export AWS_KMS_KEY_ID="arn:aws:kms:ap-northeast-1:123456789012:key/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
export AWS_KMS_REGION="ap-northeast-1"
export AWS_ACCESS_KEY_ID="AKIAxxxxxxxxxxxxxxxx"
export AWS_SECRET_ACCESS_KEY="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
```

この quick start では以下は使いません。

- `AWS_SESSION_TOKEN`
- `RPC_URL`
- 独自の chain 切替 env var

### 5. Create a KMS Account

```ts
import { createWalletClient, http } from "viem";
import { sepolia } from "viem/chains";
import { createKmsAccount } from "./src/mod.ts";

const account = await createKmsAccount({
  keyId: Deno.env.get("AWS_KMS_KEY_ID")!,
  region: Deno.env.get("AWS_KMS_REGION")!,
  accessKeyId: Deno.env.get("AWS_ACCESS_KEY_ID")!,
  secretAccessKey: Deno.env.get("AWS_SECRET_ACCESS_KEY")!,
});

const walletClient = createWalletClient({
  account,
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

console.log(account.address);
```

期待する利用感は、`createWalletClient({ account, chain, transport })`
にそのまま挿せることです。

### 6. Verify Message Signing

```ts
const signature = await walletClient.signMessage({
  account,
  message: "kms-viem-account-mini quick start",
});

console.log(signature);
```

### 7. Verify Typed Data Signing

```ts
const signature = await walletClient.signTypedData({
  account,
  domain: {
    name: "kms-viem-account-mini",
    version: "1",
    chainId: sepolia.id,
  },
  primaryType: "Greeting",
  types: {
    Greeting: [{ name: "message", type: "string" }],
  },
  message: {
    message: "hello from aws kms",
  },
});

console.log(signature);
```

### 8. Send a Test Transaction on Sepolia

integration test と同じ前提で、Sepolia に実送信して疎通確認します。送信元
address に Sepolia ETH がない場合は失敗します。

```ts
const hash = await walletClient.sendTransaction({
  account,
  chain: sepolia,
  to: account.address,
  value: 0n,
});

console.log(hash);
```

receipt まで確認する場合は public client を併用します。

```ts
import { createPublicClient, http } from "viem";
import { sepolia } from "viem/chains";

const publicClient = createPublicClient({
  chain: sepolia,
  transport: http("https://ethereum-sepolia-rpc.publicnode.com"),
});

const receipt = await publicClient.waitForTransactionReceipt({ hash });
console.log(receipt.status);
```

## Testing

unit test と integration test は分離します。

### Unit Tests

```bash
deno test tests/unit
```

対象は以下です。

- DER parser
- public key parser
- signature parser
- low-s 正規化
- v recovery
- account 基本挙動

### Integration Tests

```bash
deno test tests/integration --allow-env --allow-net
```

integration test の性質は以下です。

- 実 AWS KMS を使う
- Sepolia に実送信する
- required env var が足りなければ skip する
- funded されていないと送信で失敗する

## Security Notes

このライブラリの設計意図は次の通りです。

- 秘密鍵をアプリケーション外の AWS KMS に留める
- dependency を最小化して auditability を上げる
- 汎用 ASN.1 ではなく、KMS が返す限定フォーマットだけを読む

## Status

このリポジトリでは、まず docs で API
と構成を固め、その後に実装を合わせていく前提です。
