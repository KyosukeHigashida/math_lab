# 実装構造と作品追加

`scripts/build.mjs` は作品メタデータから一覧と作品ページを生成（日付降順・同日はslug順）。相対パスで自作と共通資産だけを読み、ルート／`/math_lab/` で配信可。

## 作品一つの作業単位

```text
works/<slug>/
  work.json       title, field, description, action, date
  model.js        DOMを使わない計算・データ
  view.js         描画・操作とライフサイクル
  style.css       専用root以下に限定
  preview.png     任意、実際の図を撮影
  media/          任意、作品固有の素材
  model.test.mjs  任意、数学モデルの検証
  browser.scenario.mjs  任意、自動検出される作品固有の操作試験
```

slugは小文字英数字とハイフン、日付は `YYYY-MM-DD`、任意のtoneは sage/sand/blue。分野は近い既存名を優先し、追加に共通編集は不要。

`view.js` は `async mount(root, { math = window.SiteMath } = {})` をexportし、初回描画が終わったら `root.dataset.ready = "true"` とし、`{ destroy() }` を返します。解除時はイベント・タイマー・DOMを片付け、root間の状態共有は禁止。通常追加はギャラリー・登録表・他作品を変えない。作品の素材と追加JSの配信は `media/` から相対参照。

移植はモデル・ビュー・CSS・素材を移し、ホストのSiteMathを一度読み専用rootへmount。単独HTTP配信では生成ページと assets の相対関係を維持。

## 起動と検証

`npm run build` → `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`。生成物はGitには含めません。作品内に閉じた修正は `npm run check:work -- <slug>` で検証する。対象と公開のルールは[作品単位の検証と公開仕様](WORK_VALIDATION.md)を参照。全体の数学テストは `npm test`。ブラウザテストは `npm ci` と `npx playwright install chromium firefox` 後に `npm run test:browser`、Firefoxは `BROWSER=firefox npm run test:browser`。試験は `/math_lab/` 配下、PCとスマートフォン幅で行います。

## 検証・マージ・公開

[検証・公開の正本](WORK_VALIDATION.md) と [実行設定](../.github/workflows/pages.yml) を参照。[AGENTS.md の工程境界](../AGENTS.md#制作skillとレビュー用サイクル)を守る。初回の Pages 設定はリポジトリ管理者が Source を GitHub Actions にする。公開範囲やアクセス権はこの運用では変更しない。

## 任意メタデータ（後方互換）

必須項目とファイル構成を維持。任意項目は省略可。メタデータ検証で正規化し、未知項目を保持、原本への書き込みは禁止。不正型・列挙値・日付は作品ID付きエラー。

|項目|型・値|省略時|
|---|---|---|
|tags|空でない文字列の配列。複数指定可能|既存の concepts と structures を統合。両方なければ空配列|
|status|prototype / in-progress / complete|prototype（試作）。制作完了は承認ではない|
|prerequisites|空でない文字列の配列。旧形式の文字列は一要素の配列として扱う|空配列。表示は「未記載」で、予備知識不要とは断定しない|
|aiValidation|下記の検証記録|status: unverified|
|authorReview|下記の著者評価|status: unreviewed|

明示的な `tags: []` はタグなしを意味する。タグは前後空白を除き重複を除去する。既存の `validation: "REPORT.md"` などの自由記述から合否は推測しない。

AI検証：statusは unverified / passed / partial / failed。unverified以外は検証日 `date`（YYYY-MM-DD）と検証対象の40桁コミットSHA `revision` が必要。任意の `note` にブラウザ・幅・実行コマンド・未検証範囲などを記す。ビルドやCIがwork.jsonへ自動書き込みすることはない。記録したコミットの検証であり、将来の変更の検証まで保証しない。

著者評価：statusは unreviewed / reviewed / approved / changes-requested。unreviewed以外は評価日 `date` が必要。任意の `note` に著者が述べた内容を記す。**著者が評価したという事実なしにAIが確定してはいけない。** 判定は形式検証まで。Gitの差分と著者の明示指示を根拠に管理する。

一覧はAI検証と著者評価の日付・SHA・メモを別表示。未記録から未実施を断定しない。検索（空白AND）・分野・単一タグ・制作状況を組合せ、URLの q / field / tag / status に保持。タグ複数登録可、選択は一つ。閲覧はJSなしでも可能、操作はJSが必要。

## 作品内ブラウザシナリオ

作品内 `browser.scenario.mjs` を自動検出。中央登録・公開コピー・作品の実行時依存は不要。

[シナリオのコード例](https://github.com/KyosukeHigashida/math_lab/blob/f37440e0a6e1f0750a15701a706bc5aadf4d5db5/docs/ARCHITECTURE.md#作品内ブラウザシナリオ)

- 引数は id, page, work（作品rootのLocator）, baseURL（サブパスを含む）, workURL, width, browserName, assert（node:assert/strict）, settle, perform。
- `settle()` は数式の描画完了を待つ。`perform(async () => 操作)` はdata-revisionがあれば更新を待ち、その後数式を待つ。data-revisionがない作品はその作品の状態変化を明示的に待つ。
- 共通ランナーがサーバー・ブラウザ・ページを用意し、シナリオ後の数式エラー、HTTPエラー、他作品依存、レイアウトを検証する。シナリオ自身はサーバーやブラウザを起動しない。モジュールのトップレベルで副作用を起こさず、状態を次の幅・ブラウザへ持ち越さない。
- PC 1360pxとスマートフォン390px、ChromiumとFirefoxは既存CIで実行する。共通ページはreduced motion設定で開始する。必要な作品はシナリオ内で明示的な再生を検証できる。
- 成功ログは作品ID・ブラウザ・幅。上限20秒、import・assert失敗はテスト失敗。
- ファイルがない旧作品は共通スモーク試験を実行し、個別操作はSKIPと明示する。スモーク成功を個別操作試験の成功とは呼ばない。新作にはシナリオを付ける。
- 旧 browser-check.mjs / animation-check.mjs は詳細診断として保持し、副作用のないexportは再利用可。自動検出名は browser.scenario.mjs のみ（*.test.mjs にしない）。

## 作品ページの文章

[鑑賞構造・文章制作仕様](WORK_READING_EXPERIENCE.md) を参照する。作品ごとの文章は同じ `work.json` に置く。中央への作品登録は不要。

- `description` は一覧用。 `action` は作品の操作領域の直前に置く短い案内。
- `introduction` は題名の直後に表示する文字列。
- `interpretation` は作品の後に常時表示する、空でない段落文字列の配列。
- `mathematicalBackground` は初期閉の「数学的な背景」に入る節の配列。各節は `heading` と `paragraphs` を持つ。段落は文字列と `{"tex":"E=mc^2"}` 形式の表示数式を並べられる。節には説明文を少なくとも一段落含める。文字はHTMLとして扱わず、数式は SiteMath が描画する。

三項目の欠落・空欄・不正型は作品ID付きのビルドエラー。既存関連導線と relatedWorks は背景の後へ。受入は[文章仕様](WORK_READING_EXPERIENCE.md#制作と批評)。

## 展示テーマと作品固有の造形

[作品設計・アートディレクション仕様](WORK_ART_DIRECTION.md) と [コンセプトライブラリ](../production/ART_CONCEPTS.md) を参照する。展示テーマの既定は `scripts/art-direction.mjs` の `selectedTheme`。テーマは `assets/themes/` の CSS を切り替える。`MATH_LAB_THEME=legacy npm run build` で旧展示版を再現できる。`exhibition-compare.html` は別の展示テーマで同じ一覧を開くページ。

作品の `work.json` に `artDirection` を記述する。`concept` は主コンセプトID、`rationale` は作品の構造に即した理由。未移行IDはビルド時に一覧を出す。新作では企画テンプレートで設計し、この二項目を登録する。

`assets/art-tokens.css` を[役割別トークンの契約](WORK_ART_DIRECTION.md#4-操作文法と微細な造形)に沿って使い、作品は消費する役割だけを参照する。

比較する作品は `artworks` に二案以上の `id`、`title`、`note`、比較起点の40桁 `baseline` と、必要なら代替の `concept` を記す。`adopted` が作品URLで表示する案のID。各案の設定と資産は作品CSSや `media/` に置く。レビューには実装リビジョンと資産パスを残す。

`works/<id>/compare/` は同一インスタンスの `data-artwork`・`data-art-concept` を切り替え、モデル・時間・乱数・視点を維持。同時刻の比較は停止機能を使う。「公開版に戻す」は操作状態を保って現行案へ戻す。恒久採用・公開復元は `adopted` をPRで変更しCI後に公開。切替で著者評価を書き換えない。

## 作品周辺の操作UIと運動

既存の `art-tokens.css` に opt-in の部品役割を置く。配置は `data-control-strip`、ボタンは `data-control="primary|outline|quiet"`、選択は既存の ARIA 属性を使う。ネイティブ要素と44 CSS pxの操作高さを維持し、色と間隔は作品の `--art-control-ink`、`--art-control-line`、`--art-control-gap` で上書きできる。図中の制御点と頻度の低い設定の開閉は作品側の責務とする。

作品内の[モデルと運動の分離](INTERACTION_MOTION.md#7-実装調整比較)を適用し、`data-artwork` の各案は一つの状態を共有する。進行中の遷移で案ごとの経路が異なるときは、開始時の案をその一回に固定し、次の操作から新案を適用する。

## 作品間の実装依存性（著者合意 2026-12-09）
数学的関連性を理由に作品同士を実装上結合しない。他作品の内部モジュールのimport、シリーズ専用の共通数学エンジン、実行時状態の共有を禁止する。数学モデル・パーサー・証明検証器・描画・固有試験は必要な作品内に閉じる。コード重複は許容し、作品固有ロジックの共通化は著者の明示判断を要する。数学仕様・記法・検証例・規約・既存基盤と汎用UI・展示メタデータ・関連リンクは共有可。内部の責務分離を推奨。他作品の削除や改修で壊れず、通常の一作品変更の検証範囲を広げない。

## サブギャラリー

シリーズの題名と紹介を `scripts/exhibitions.mjs` に登録する。所属作品は自身の `work.json` に `"exhibition": {"id":"propositional-logic","order":1}` のように展示IDと表示順を記す。通常一覧は展示の代表カード一枚、検索・絞り込み時は作品カード。 `exhibitions/<id>/` から作品URLへ進む。

所属・導線は展示メタデータからのみ解決し、存在する作品から展示を組む。単体ビルドでは展示ページを生成しない。

作品ページの戻るリンクとヘッダーの作品一覧は、`work.json` の `exhibition.id` が指す展示へつなぐ。その指定がない単独作品と展示ページは、トップギャラリーの `#works` へ戻す。所属作品の戻るリンクには展示タイトルを表示する。共通生成器が相対URLをHTMLに書き、直接アクセス・再読込でも戻れる。ヘッダーのサイト名はトップへのリンクとし、表現比較の戻るリンクはその作品へつなぐ。

単体ビルドにも公開時と同じ相対URLを出力する。作品単位の検証ではリンク先のURLを確認し、全体ビルドでは全作品・全展示のリンク先と実ブラウザでの遷移を確認する。
