asn1js は aws-kms 実装の中では、AWS KMS が返す ASN.1 DER
形式のデータを解釈するため だけに使われています。KMSClient
自体では使っておらず、パース用ヘルパー2つに閉じてい ます。

依存としても @workspace/blockchain に直接入っています: packages/blockchain/
package.json:23

- Sign の DER 署名を読む

それ以外の aws-kms ロジックでは使われていません。

> じゃあこの2種類の形式についてparseをしているだけなのか、この部分だけを自前実装する
> のって結構重いかな？

• はい。この実装で asn1js がやっているのは、実質この2種類の DER を読むだけです。

- SubjectPublicKeyInfo 形式の公開鍵
  packages/blockchain/src/lib/aws-kms/parse-public-key.ts:8
- SEQUENCE { INTEGER r, INTEGER s } 形式の ECDSA 署名
  packages/blockchain/src/lib/aws-kms/parse-signature.ts:24

なので、この用途に限定するなら自前実装はそこまで重くないです。特に署名側はかなり軽い
です。公開鍵側も「KMS の ECC_SECG_P256K1 の SPKI
しか受けない」と割り切るなら、汎用 ASN.1 パーサは不要です。

重さが出るのは「汎用 ASN.1
を正しくやる」ときです。今回のスコープなら必要なのは次く らいです。

- SEQUENCE のタグ確認
- DER length の読取り
- INTEGER / OBJECT IDENTIFIER / BIT STRING の最小限対応
- OID が ecPublicKey と secp256k1 であることの検証
- 署名の r / s の先頭 0x00 や 31/32/33 byte の扱い

要するに、「限定フォーマット専用の最小 DER デコーダ」を書くなら十分現実的です。
逆に、このまま asn1js を残す判断も普通で、理由は「実装コスト」より「壊れた DER
を自 前で安全に弾く責務」を依存に寄せられるからです。

判断基準はかなり単純です。

- 依存削減やバンドルサイズを気にするなら、自前化はあり
- 保守コストとパーサの堅牢性を優先するなら、そのままでよい

必要なら次に、asn1js
を外してこの2ファイルだけ最小実装に置き換える案までそのまま出せ ます。

> じゃあ、このasn1jsの部分も自前の実装にして可能な限り依存を減らしたkms-viem-account-
> miniというlibを作りたいです。

実装方針を立ててください。

• kms-viem-account-mini の切り出し前提で、既存の aws-kms
実装とテストの境界を確認して から方針を固めます。依存をどこまで落とせるか、公開
API をどうするかまで整理します。

• Explored └ Read account.test.ts, parse-signature.test.ts,
account.integration.test.ts, README.md

──────────────────────────────────────────────────────────────────────────────────────

• 既存実装の境界は確認できました。asn1js
の置き換えだけでなく、kms-viem-account-mini
を独立ライブラリとして成立させるための
API・依存・テスト分離まで含めて方針をまとめま す。

• Updated Plan └ Existing KMS account implementation and tests are inspected.
Defining a concrete extraction/minification plan next. ✔ Inspect current AWS KMS
viem account implementation and existing test surface □ Define minimal package
scope, public API, and dependency policy for `kms-viem-
      account-mini` □
Outline parser replacement, test strategy, and migration steps

• 方針は「汎用 ASN.1 パーサを捨てて、KMS が返す 2
形式だけを読む専用実装に落とす」で進 めるのが妥当です。今の実装でも asn1js は
packages/blockchain/src/lib/aws-kms/parse- public-key.ts:1 と
packages/blockchain/src/lib/aws-kms/parse-signature.ts:1 にしか出
てこないので、切り出し対象はかなり明確です。

スコープ

- ライブラリ名は kms-viem-account-mini
- 対応対象は AWS KMS の ECC_SECG_P256K1 のみ
- 対応機能は現行と同じで十分
- createAwsKmsAccount()
- signMessage()
- signTypedData()
- signTransaction()
- ASN.1/DER は汎用対応しない
- KMS が返す以下 2 形式だけ読む
- GetPublicKey の SPKI DER
- Sign の SEQUENCE(INTEGER r, INTEGER s) DER

依存方針

- まず外すのは asn1js
- できればランタイム依存は viem のみ
- @aws-sdk/client-kms も減らしたいなら二層に分ける
- コア層: send() 可能なクライアントを受けるだけ
- AWS アダプタ層: KMSClient / GetPublicKeyCommand / SignCommand を使う
- つまり公開 API は 2 本あると扱いやすい
- createKmsAccount({ getPublicKey, signDigest, ... })
- createAwsKmsAccount({ keyId, region, client?, ... })
- これなら最小構成利用者は AWS SDK を持たずに済みます

DER 自前実装の方針

- src/der.ts に最小 reader を置く
- 必要なのはこれだけ
- readTag
- readLength
- readSequence
- readInteger
- readObjectIdentifier
- readBitString
- long-form length は対応した方が安全です
- ただし無制限にせず、必要十分な長さだけ許可
- BER ではなく DER 前提で厳格に弾く
- 余分データ、unexpected tag、indefinite length は全部エラー
- 公開鍵パーサは exact layout に寄せる
- outer SEQUENCE
- algorithm SEQUENCE
- OID = 1.2.840.10045.2.1
- curve OID = 1.3.132.0.10
- BIT STRING の unused bits は 0
- 中身は 65 byte の uncompressed key で先頭 0x04
- 署名パーサも exact layout に寄せる
- SEQUENCE
- INTEGER r
- INTEGER s
- 33 byte で先頭 0x00 は許可
- 31/32 byte は左パディングして 32 byte 化
- それ以外は reject

パッケージ構成

- src/account.ts
- src/aws.ts
- src/der.ts
- src/parse-public-key.ts
- src/parse-signature.ts
- src/types.ts
- src/index.ts
- parse-* と der.ts は原則 internal 扱い
- 外部公開は createAwsKmsAccount と必要最小限の型だけ

テスト方針

- 現行の packages/blockchain/src/lib/aws-kms/account.test.ts:1 をほぼ移植
- 現行の packages/blockchain/src/lib/aws-kms/parse-signature.test.ts:1 を移植
- 追加で parse-public-key.test.ts を作る
- 正常系: secp256k1 SPKI
- 異常系: OID 不一致、compressed key、unused bits 不正、余剰バイト
- integration test は現行の packages/blockchain/src/lib/aws-kms/
  account.integration.test.ts:1 を流用
- 目標は「現行と完全互換の挙動を維持したまま asn1js を消す」

移行手順

1. packages/kms-viem-account-mini を新設
2. 既存 aws-kms 実装をそのまま移植
3. asn1js 部分だけ最小 DER 実装へ置換
4. 単体テストと実 KMS integration test を通す
5. @workspace/blockchain 側は新ライブラリを再 export
   するか、内部利用先を差し替える
6. 最後に packages/blockchain から asn1js を削除

判断ポイント

- 本当に依存最小化を優先するなら、AWS SDK も optional
  にする二層構成が一番きれいです
- 実装コストを抑えるなら、今回は asn1js だけ外して AWS SDK
  はそのまま残すのが最短で す

次にやるなら、この方針で package.json と公開 API
まで含めた具体的な雛形をそのまま作 れます。
