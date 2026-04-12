# PRD: kms-viem-account-mini

## 1. Overview

`kms-viem-account-mini` は、AWS KMS が管理する `ECC_SECG_P256K1` 鍵を使って EVM
署名を行い、`viem` の `account` としてそのまま使える Deno
向けの最小依存ライブラリです。

このライブラリの狙いは次の 3 点です。

- 秘密鍵をアプリケーションプロセスに持ち込まない
- runtime dependency を `viem` と `@aws-sdk/client-kms` のみに抑える
- KMS 署名を `viem` の標準 account フローに自然に接続する

## 2. Background

既存の AWS KMS ベース署名実装では、KMS が返す ASN.1 DER データの解析に `asn1.js`
のような汎用 ASN.1
ライブラリを使うことが多いです。ただし、今回のスコープで必要なのは実質次の 2
パターンだけです。

- `GetPublicKey` が返す `SubjectPublicKeyInfo` DER
- `Sign` が返す `SEQUENCE(INTEGER r, INTEGER s)` DER

つまり、今回 `asn1.js` に期待している純粋な ASN.1 機能は以下だけです。

- `SEQUENCE` を読む
- `INTEGER` を読む
- `OBJECT IDENTIFIER` を読む
- `BIT STRING` を読む
- DER length を読む
- byte cursor を進める
- 期待どおりの構造か検証する

schema DSL、BER 全般、任意 ASN.1 type 対応は不要です。\
この用途に対して汎用 ASN.1 依存を持ち込むのは、次の観点で過剰です。

- dependency tree が大きくなる
- 監査対象が増える
- `zero-day` や `supply-chain attack` の影響面が広がる

そのため本ライブラリでは、`asn1.js` の必要最小限部分を `src/lib/asn1/`
に自前実装します。今回は単なる helper ではなく、`asn1.js` 相当の low-level
library 機能を再実装する位置づけなので、`src/lib/`
配下に置きます。あわせて、外部サービス依存と KMS / ASN.1 の実装詳細は
`src/lib/`、汎用 helper は `src/utils/` に閉じ込める方針を維持します。

## 3. Problem Statement

このライブラリが解決したい課題は以下です。

- Web3 バックエンドで秘密鍵を env やファイルで保持したくない
- `viem` の通常の account / wallet client フローを崩したくない
- AWS KMS を使いたいが、依存と実装面積は極力小さく保ちたい
- DER 解析、`r/s` 正規化、low-`s`、`v` 決定を毎回利用者が実装したくない

## 4. Goals

### Product Goals

- `createKmsAccount(config)` で `viem` 互換 account を返す
- `createWalletClient({ account, chain, transport })` に直接渡せる
- AWS KMS の `ECC_SECG_P256K1` 鍵から Ethereum address を導出できる
- `sign`
- `signMessage`
- `signTypedData`
- `signTransaction`
- KMS DER 署名を Ethereum 署名 hex へ正規化する

### Security Goals

- 秘密鍵は常に AWS KMS 内に保持する
- runtime dependency は `viem` と `@aws-sdk/client-kms` のみに限定する
- `asn1.js` は使わず、自前の最小 DER reader に置き換える
- malformed DER は明示的に reject する
- 外部 SDK 依存を `src/lib/` に隔離する
- `asn1.js` 相当の low-level library 再実装も `src/lib/` に置く

### Developer Experience Goals

- quick start だけで AWS KMS から疎通確認できる
- integration test で Sepolia 送信まで確認できる
- `CloudKmsSigner` のような中間 abstraction を要求しない

## 5. Non-Goals

v1 では以下を対象外にします。

- 汎用 ASN.1 / BER パーサ
- schema validator
- AWS 以外の KMS や HSM 対応
- class ベース API の必須提供
- 中間 signer abstraction の導入
- 鍵作成 UI、鍵ローテーション、運用管理機能
- 追加の暗号系 dependency 導入
- chain / RPC の動的切り替え機構

## 6. Target Users

- Deno で EVM バックエンドを実装する開発者
- `viem` を標準にしているチーム
- 依存最小化と auditability を重視するチーム
- AWS KMS を使って署名責務を外部化したい開発者

## 7. User Stories

- 開発者として、AWS KMS の鍵情報を渡すだけで `viem` 互換 account を作りたい
- セキュリティ担当として、秘密鍵をアプリケーションに持ち込まずに署名したい
- ライブラリ利用者として、余計な signer 層なしで `walletClient` を組みたい
- 保守担当として、DER 解析ロジックが小さく限定的で追いやすい状態にしたい
- CI 利用者として、実 KMS と Sepolia で本当に署名・送信できることを integration
  test で確認したい

## 8. Public API

v1 の主 API は factory 関数に固定します。

```ts
type CreateKmsAccountConfig = {
  keyId: string;
  region?: string;
};

async function createKmsAccount(
  config: CreateKmsAccountConfig,
): Promise<Account>;
```

設計方針は以下です。

- 利用者に中間 signer abstraction は要求しない
- AWS credential は AWS SDK の default provider chain に解決させる
- ライブラリ内部で env を暗黙読取しない
- 戻り値は `viem/accounts` の `toAccount()` を土台に作る
- 戻り値は少なくとも次を持つ
  - `address`
  - `publicKey`
  - `source: 'kms'`
  - `type: 'local'`
  - `sign({ hash })`
  - `signMessage({ message })`
  - `signTypedData(parameters)`
  - `signTransaction(transaction, { serializer })`

`keyId` はライブラリ呼び出し時の input として明示的に渡します。実際のアプリ では
`AWS_KMS_KEY_ID` などから読んで渡す想定です。

`README` と integration test では、必要に応じて次の env var を使います。

```bash
AWS_KMS_KEY_ID=
AWS_REGION=
```

## 9. Functional Requirements

### 9.1 viem Integration

実装は `viem` の public surface に合わせます。想定する主要 API は以下です。

- `toAccount`
- `hashMessage`
- `hashTypedData`
- `serializeTransaction`
- `recoverAddress`
- `serializeSignature`
- `publicKeyToAddress`

内部 path import や private API 前提にはしません。

### 9.2 Account Generation

- `GetPublicKey` を呼び出して SPKI DER を取得する
- `parse_secp256k1_public_key_der` で secp256k1 uncompressed public key
  を抽出する
- `publicKeyToAddress` で address を導出する
- `toAccount()` ベースで local account を返す

### 9.3 Signing

- `sign({ hash })` を提供する
- `signMessage` を提供する
- `signTypedData` を提供する
- `signTransaction` を提供する
- `signMessage` は `hashMessage()` で digest を作ってから KMS `Sign` を呼ぶ
- `signTypedData` は `hashTypedData()` で digest を作ってから KMS `Sign` を呼ぶ
- `signTransaction` は `serializeTransaction()` で unsigned tx を serialize
  し、その hash を KMS `Sign` に渡す
- `signTransaction` は `serializer` option を受ける

### 9.4 Signature Normalization

- `parse_kms_signature_der` で DER signature を `r` / `s` に分解する
- `r` / `s` は 32 byte に正規化する
- `s` は EVM の慣習に従って low-`s` に正規化する
- `recoverAddress()` を使って `v` / `yParity` を決定する
- 最終的に `serializeSignature()` で `viem` が扱える署名 hex 形式に変換する

### 9.5 DER Parsing

対応は AWS KMS が返す限定フォーマットだけです。`asn1.js` の代替として
`src/lib/asn1/` に最小 DER reader を実装します。

対象型:

- `SEQUENCE`
- `INTEGER`
- `OBJECT IDENTIFIER`
- `BIT STRING`

pure ASN.1 reader の最低限の責務:

- tag 読取
- DER length 読取
- sequence 読取
- integer bytes 読取
- object identifier 読取
- bit string 読取

この pure ASN.1 層の上に、今回の use case 専用 parser を置きます。

- `parse_secp256k1_public_key_der`
- `parse_kms_signature_der`

### 9.6 Public Key Parsing

`parse_secp256k1_public_key_der` は次を厳格に検証します。

- outer `SEQUENCE`
- algorithm `SEQUENCE`
- algorithm OID = `1.2.840.10045.2.1`
- curve OID = `1.3.132.0.10`
- `BIT STRING` の unused bits = `0`
- 公開鍵本体は 65 byte の uncompressed key
- 先頭 byte は `0x04`

### 9.7 Signature Parsing

`parse_kms_signature_der` は次を厳格に扱います。

- outer `SEQUENCE`
- `INTEGER r`
- `INTEGER s`
- `r/s` の長さは 31 / 32 / 33 byte のみ許容
- 33 byte の場合は先頭 `0x00` 必須
- それ以外は reject

### 9.8 Error Handling

- AWS SDK 由来エラーは潰さず、必要最小限の文脈だけ追加して返す
- malformed DER は parse error として明示する
- unsupported key type は専用エラーで区別する
- public key parse error と signature parse error は識別できるようにする

## 10. Clean Architecture

今回の規模では、pure ASN.1 実装と use case 専用 parser を `src/lib/`
配下にまとめる構成を採用します。`utils/` は共通 helper 用に維持します。

```text
src/
  mod.ts
  create_kms_account.ts
  types.ts
  signature.ts
  lib/
    parse_secp256k1_public_key_der.ts
    parse_kms_signature_der.ts
    aws_kms_client.ts
    asn1/
      reader.ts
      types.ts
      constants.ts
  utils/
    errors.ts
```

責務は以下です。

- `create_kms_account.ts`
  - account 組み立て
  - `toAccount()` 連携
- `lib/asn1/reader.ts`
  - `asn1.js` 代替の最小 DER reader
- `lib/asn1/types.ts`
  - ASN.1 reader 用の最小型
- `lib/asn1/constants.ts`
  - ASN.1 tag 定数
- `lib/parse_secp256k1_public_key_der.ts`
  - KMS 公開鍵 DER parser
  - pure ASN.1 reader を使って今回の SPKI use case を解釈する
- `lib/parse_kms_signature_der.ts`
  - KMS 署名 DER parser
  - pure ASN.1 reader を使って今回の signature use case を解釈する
- `signature.ts`
  - low-`s`
  - `v` / `yParity`
  - Ethereum 署名整形
- `lib/aws_kms_client.ts`
  - AWS SDK の腐敗防止層
  - `KMSClient` 生成
  - `GetPublicKey`
  - `Sign`
- `utils/errors.ts`
  - 共通 error 定義
  - parse error や unsupported key error の整理

`lib/` と `utils/` のポリシーは次の通りです。

- `src/lib/`
  - AWS SDK のような外部サービス依存を隔離する
  - adapter / anti-corruption layer の置き場所とする
  - 今回のような low-level library 再実装もここに置く
  - pure ASN.1 と use case 専用 parser を含む内部実装詳細もここに集約する
- `src/utils/`
  - domain 固有 parser ではなく、共通 helper や error 定義だけを置く
  - 汎用化しすぎず、小さい shared logic に限定する
- `src/lib/asn1/`
  - pure ASN.1 / DER 処理だけを置く
  - KMS / Ethereum の use case 知識は持たない

## 11. Deno Conventions

実装と docs は Deno の規約に揃えます。

- file 名は snake_case
- test file 名は `*_test.ts`
- import path は `.ts` を明示する
- default export は使わない
- `deno fmt` と `deno lint` を前提にする

## 12. Testing Requirements

Deno docs に沿って、built-in test runner を前提にします。

- test file discovery は `*_test.ts`
- unit test は `Deno.test("...", fn)` または `Deno.test({ name, fn })`
- integration test は `Deno.test({ name, ignore, permissions, fn })`
- integration test は `t.step()` で段階を分ける

### 12.1 Unit Tests

```text
tests/unit/
  reader_test.ts
  parse_secp256k1_public_key_der_test.ts
  parse_kms_signature_der_test.ts
  create_kms_account_test.ts
  fixtures/
```

検証対象:

- DER length
- invalid tag
- trailing bytes
- wrong OID
- invalid BIT STRING
- invalid scalar length
- local account shape
- `signMessage`
- `signTypedData`
- `signTransaction` wiring

### 12.2 Integration Tests

```text
tests/integration/
  account_sepolia_test.ts
```

要件:

- 実 AWS KMS を使う
- Sepolia 固定
- RPC URL はコード定数で持つ
- env は 4 変数のみ
- required env が欠けたら `ignore`
- `permissions` は env と net のみに絞る
- `signMessage`
- `signTypedData`
- self-transfer transaction
- receipt 確認

## 13. Acceptance Criteria

以下を満たしたら v1 の受け入れ条件を満たします。

- `createKmsAccount(config)` が `viem` wallet client に直接渡せる
- `publicKeyToAddress()` により導出した address が期待値と一致する
- `signMessage` が動作する
- `signTypedData` が動作する
- `signTransaction` が動作する
- malformed DER を適切に reject する
- high-`s` が low-`s` に正規化される
- `recoverAddress()` で正しい `v` / `yParity` を決定できる
- Sepolia で transaction を実送信し receipt を確認できる
- runtime dependency が `viem` と `@aws-sdk/client-kms` だけである
