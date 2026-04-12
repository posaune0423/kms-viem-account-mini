# STRUCTURE: kms-viem-account-mini

## Overview

このライブラリは、今回必要な責務だけを残した小さな構成にします。

- `asn1.js` の代替となる pure ASN.1 処理は `src/lib/asn1/` に閉じる
- KMS 固有 parser は `src/lib/` 配下の `parse_*` として置く
- AWS SDK も `src/lib/` に閉じ込める
- 共通 helper は `src/utils/` に閉じ込める
- `viem` account の組み立ては `create_kms_account.ts` に集約する

`utils` や `lib` のポリシーは維持しつつ、今回の用途に必要な責務をそのまま file
名に出します。今回は `asn1.js` 相当の low-level library を再実装するため、pure
ASN.1 reader も `src/lib/` 配下に置きます。

## Directory Layout

```text
.
├── README.md
├── docs/
│   ├── PRD.md
│   ├── STRUCTURE.md
├── src/
│   ├── mod.ts
│   ├── create_kms_account.ts
│   ├── types.ts
│   ├── signature.ts
│   ├── lib/
│   │   ├── aws_kms_client.ts
│   │   ├── parse_secp256k1_public_key_der.ts
│   │   ├── parse_kms_signature_der.ts
│   │   └── asn1/
│   │       ├── reader.ts
│   │       ├── types.ts
│   │       └── constants.ts
│   └── utils/
│       └── errors.ts
└── tests/
    ├── unit/
    │   ├── reader_test.ts
    │   ├── parse_secp256k1_public_key_der_test.ts
    │   ├── parse_kms_signature_der_test.ts
    │   ├── create_kms_account_test.ts
    │   └── fixtures/
    └── integration/
        └── account_sepolia_test.ts
```

## Source Layout

### `src/mod.ts`

- public export のみを担う
- `createKmsAccount`
- public config 型
- public error 型

### `src/create_kms_account.ts`

- ライブラリの主 API を実装する
- `createKmsAccount(config)` を定義する
- `viem/accounts` の `toAccount()` を使って local account を組み立てる
- 以下の method を束ねる
  - `sign`
  - `signMessage`
  - `signTypedData`
  - `signTransaction`
- `publicKey`、`address`、`source: 'kms'` を返却 account に持たせる

### `src/types.ts`

- public config 型
- internal helper 間で共有する最小限の型
- AWS SDK の具体型を public API に漏らさないための境界型

### `src/lib/aws_kms_client.ts`

- `@aws-sdk/client-kms` の import と client 生成を担当する
- AWS SDK の腐敗防止層とする
- `GetPublicKey` を実行する
- `Sign` を実行する
- 追加 service file は作らない

### `src/lib/asn1/reader.ts`

- `asn1.js` の必要最小限機能を自前実装する
- 汎用 ASN.1 ライブラリにはしない
- 次だけを扱う
  - `SEQUENCE`
  - `INTEGER`
  - `OBJECT IDENTIFIER`
  - `BIT STRING`
- 次のような最小 reader を持つ
  - tag 読取
  - DER length 読取
  - sequence 読取
  - integer bytes 読取
  - object identifier 読取
- bit string 読取
- malformed DER を厳格に reject する

### `src/lib/asn1/types.ts`

- ASN.1 reader 内部で使う最小型を定義する
- offset 管理や decoded value の最小表現だけを持つ
- KMS や Ethereum 固有知識は持たない

### `src/lib/asn1/constants.ts`

- ASN.1 tag 定数を定義する
- magic number を reader から追い出す
- pure ASN.1 の文脈に閉じる

### `src/lib/parse_secp256k1_public_key_der.ts`

- KMS `GetPublicKey` が返す SPKI DER を解析する
- pure ASN.1 reader を使って今回の use case として SPKI を解釈する
- exact layout を検証する
  - outer `SEQUENCE`
  - algorithm `SEQUENCE`
  - OID `1.2.840.10045.2.1`
  - OID `1.3.132.0.10`
  - `BIT STRING` unused bits = `0`
- 65-byte uncompressed public key を取り出して返す

### `src/lib/parse_kms_signature_der.ts`

- KMS `Sign` が返す DER signature を解析する
- pure ASN.1 reader を使って今回の use case として signature を解釈する
- exact layout を検証する
  - outer `SEQUENCE`
  - `INTEGER r`
  - `INTEGER s`
- `r/s` の scalar 正規化を行う
  - 31 / 32 / 33 byte のみ許容
  - 33 byte は先頭 `0x00` 必須

### `src/signature.ts`

- Ethereum 向け署名整形を担当する
- low-`s` 正規化
- `v` / `yParity` 決定
- `serializeSignature()` に渡す署名 object 組み立て
- `recoverAddress()` を使った recovery 判定

### `src/utils/errors.ts`

- library 固有の error を定義する
- parse error
- unsupported key error
- invalid signature error
- AWS 呼び出し失敗を wrap する error

## Dependency Rules

### Public Layer

- `src/mod.ts`
- `src/create_kms_account.ts`
- `src/types.ts`

この層は利用者が触れる layer です。AWS SDK の詳細や DER parser
の詳細は出しません。

### AWS Adapter Layer

- `src/lib/aws_kms_client.ts`
- `src/lib/parse_secp256k1_public_key_der.ts`
- `src/lib/parse_kms_signature_der.ts`
- `src/lib/asn1/*`

この layer に外部依存と内部実装詳細を集約します。AWS SDK、pure ASN.1、KMS parser
はここに置きます。

今回 `src/lib/` に `asn1/` を置く理由は、これが単なる util ではなく、`asn1.js`
相当の low-level library を再実装する層だからです。

### DER / Parser Layer

- `src/lib/asn1/*`
- `src/lib/parse_secp256k1_public_key_der.ts`
- `src/lib/parse_kms_signature_der.ts`

この層は 2 段に分かれます。

- `src/lib/asn1/*`
  - pure ASN.1 / DER 処理
  - KMS や Ethereum の知識を持たない
- `src/lib/parse_*`
  - 今回の use case 専用 parser
  - KMS の public key / signature を解釈する

### Ethereum Signature Layer

- `src/signature.ts`

この file は `r/s` 正規化後の Ethereum 署名組み立てに集中します。

### Utility Layer

- `src/utils/errors.ts`

この layer には汎用 helper と共通 error を置きます。今回のスコープでは
`errors.ts` のみを持ち、domain parser はここに入れません。

## viem Integration Contract

実装は `viem` の public export に合わせます。

- `toAccount`
- `hashMessage`
- `hashTypedData`
- `serializeTransaction`
- `recoverAddress`
- `serializeSignature`
- `publicKeyToAddress`

internal path import や undocumented helper 前提にはしません。

## Deno Conventions

- file 名は snake_case
- test file 名は `*_test.ts`
- import path は `.ts` を明示する
- default export は使わない
- `deno fmt` と `deno lint` を前提にする

## Test Layout

### `tests/unit/`

単体テストの責務です。

- `reader.ts` の正常系 / 異常系
- 公開鍵 parser の正常系 / 異常系
- 署名 parser の正常系 / 異常系
- low-`s`
- `v` / `yParity`
- account 組み立ての基本挙動

含める file:

- `tests/unit/reader_test.ts`
- `tests/unit/parse_secp256k1_public_key_der_test.ts`
- `tests/unit/parse_kms_signature_der_test.ts`
- `tests/unit/create_kms_account_test.ts`
- `tests/unit/fixtures/*`

### `tests/integration/`

実運用寄りの疎通検証です。

- 実 AWS KMS を使う
- 実 Sepolia RPC に接続する
- `signMessage` を確認する
- `signTypedData` を確認する
- transaction signing と broadcast を確認する
- receipt 取得まで行う

含める file:

- `tests/integration/account_sepolia_test.ts`

## Deno Test Contract

integration test は Deno docs に沿って object 形式で書きます。

- `Deno.test({ name, ignore, permissions, fn })`
- env が欠けたら `ignore`
- `permissions` は KMS key id と AWS SDK credential / region 解決に必要な env,
  network, shared config read に絞る
- `t.step()` で以下を分ける
  - account 作成
  - message signing
  - typed data signing
  - transaction 送信
  - receipt 確認

## Environment Variables

README と integration test では、必要に応じて次を使います。

```bash
AWS_KMS_KEY_ID=
AWS_REGION=
```

AWS credential 自体は AWS SDK の default provider chain に解決させます。
