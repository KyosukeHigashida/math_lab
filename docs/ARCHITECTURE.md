# 実装構造と作品追加

`scripts/build.mjs` が `works/*/work.json` を走査し、`dist/index.html` と `dist/works/<slug>/index.html` を生成します。日付の新しい順、同じ日付はslug順です。分類はメタデータの分野から作り、フィルターの選択はURLに保持します。各作品ページは相対パスで共通アセットと自分の作品だけを読み込みます。ルートでも `/math_lab/` 配下でも同じ配置で配信できます。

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

slugには小文字英数字とハイフンを使用。メタデータの日付は `YYYY-MM-DD`、任意の `tone` は `sage`、`sand`、`blue` のいずれかです。初期の分野は離散数学・幾何・解析で、通常は近い既存の分野名を使います。新しい分野に共通ファイルの変更は不要です。

`view.js` は `async mount(root, { math = window.SiteMath } = {})` をexportし、初回描画が終わったら `root.dataset.ready = "true"` とし、`{ destroy() }` を返します。解除時にはイベント・タイマー・DOMを片付けます。複数のrootの状態を共有しないでください。数学モデル、スタイル、素材は作品フォルダ内に置きます。配信される追加素材は `media/` に置き、実行用の分割JSが必要な場合もそこから相対参照できます。

移植時は `model.js`・`view.js`・CSS・素材を移し、ホストの `SiteMath` を一度読み込んで、専用rootへ `mount` します。単独でHTTP配信する場合は生成された個別ページと `assets/` の相対関係をそのまま保ちます。

## 起動と検証

`npm run build` → `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`。生成物はGitには含めません。数学テストは `npm test`。ブラウザテストは `npm ci` と `npx playwright install chromium firefox` 後に `npm run test:browser`、Firefoxは `BROWSER=firefox npm run test:browser`。試験は `/math_lab/` 配下、PCとスマートフォン幅で行います。

## 検証・マージ・公開

実際の設定は [.github/workflows/pages.yml](../.github/workflows/pages.yml) を正とします。`main`・`bootstrap/**` へのpushと、`main`宛てPRは検証のみです。公開は `workflow_dispatch` を **mainで、publish=true** として実行した場合に限り、検証成功後にGitHub Pagesへデプロイします。mainへのpushだけでは公開されません。

通常の制作では、検証済みの作品ブランチをPR経由でmainへマージし、エージェントが続けて上記の公開実行を開始して成功まで確認します。これは著者からの継続的な許可に基づく運用で、作品ごとの再確認は不要です。CI・保護ルール・他の制作との競合を無視して進めません。著者による鑑賞・承認は公開とは別の記録です。

GitHub CLIで公開を開始する例：`gh workflow run pages.yml --ref main -f publish=true`。対象SHAを確認し、対応する実行の成功まで監視する。初回のPages設定はリポジトリ管理者がSourceをGitHub Actionsにする。公開範囲やアクセス権はこの運用では変更しない。

## 任意メタデータ（後方互換）

既存の必須項目 title / field / description / action / date とファイル構成は維持する。任意項目は未記載でもビルドできる。`scripts/work-metadata.mjs` で読み込み時に正規化し、元のwork.jsonは書き換えない。不正な型・列挙値・日付は作品ID付きでエラーにする。未知の追加項目は保持する。

|項目|型・値|省略時|
|---|---|---|
|tags|空でない文字列の配列。複数指定可能|既存の concepts と structures を統合。両方なければ空配列|
|status|prototype / in-progress / complete|prototype（試作）。制作完了は承認ではない|
|prerequisites|空でない文字列の配列。旧形式の文字列は一要素の配列として扱う|空配列。表示は「未記載」で、予備知識不要とは断定しない|
|aiValidation|下記の検証記録|status: unverified|
|authorReview|下記の著者評価|status: unreviewed|

```json
{
  "tags": ["局所から大域", "不変量", "確率"],
  "status": "prototype",
  "prerequisites": ["足し算", "確率の基礎"],
  "aiValidation": {"status": "unverified"},
  "authorReview": {"status": "unreviewed"}
}
```

明示的な `tags: []` はタグなしを意味する。タグは前後空白を除き重複を除去する。既存の `validation: "REPORT.md"` などの自由記述から合否は推測しない。

AI検証：statusは unverified / passed / partial / failed。unverified以外は検証日 `date`（YYYY-MM-DD）と検証対象の40桁コミットSHA `revision` が必要。任意の `note` にブラウザ・幅・実行コマンド・未検証範囲などを記す。ビルドやCIがwork.jsonへ自動書き込みすることはない。記録したコミットの検証であり、将来の変更の検証まで保証しない。

著者評価：statusは unreviewed / reviewed / approved / changes-requested。unreviewed以外は評価日 `date` が必要。任意の `note` に著者が述べた内容を記す。**著者が評価したという事実なしにAIが確定してはいけない。** 日付や形式の検証はできるが、評価者本人の認証機能は作らない。Gitの差分と著者の明示指示を根拠に管理する。

一覧ではAI検証と著者評価を別表示し、各作品の折り畳み情報に日付・対象SHA・メモを表示する。未記録は未実施の断定ではない。検索（空白区切りAND）、分野、単一タグ、制作状況は組合せ可能で、URLの q / field / tag / status に保持する。タグの複数登録は可能だが、同時に選ぶタグは一つ。JavaScriptが無効でも全作品と情報は閲覧できる（作品の操作にはJavaScriptが必要）。

## 作品内ブラウザシナリオ

`works/<slug>/browser.scenario.mjs` を置くと、`npm run test:browser` が自動検出する。共通一覧への登録は不要。テストファイルはdistへコピーせず、作品の実行時依存にもならない。

```js
export default async function ({ page, work, assert }) {
  await work.getByRole('button', { name: '例を変える' }).click();
  await page.waitForSelector('[data-example][data-state="changed"]');
  assert.equal(await work.getAttribute('data-state'), 'changed');
}
```

- 引数は id, page, work（作品rootのLocator）, baseURL（サブパスを含む）, workURL, width, browserName, assert（node:assert/strict）, settle, perform。
- `settle()` は数式の描画完了を待つ。`perform(async () => 操作)` はdata-revisionがあれば更新を待ち、その後数式を待つ。data-revisionがない作品はその作品の状態変化を明示的に待つ。
- 共通ランナーがサーバー・ブラウザ・ページを用意し、シナリオ後の数式エラー、HTTPエラー、他作品依存、レイアウトを検証する。シナリオ自身はサーバーやブラウザを起動しない。モジュールのトップレベルで副作用を起こさず、状態を次の幅・ブラウザへ持ち越さない。
- PC 1360pxとスマートフォン390px、ChromiumとFirefoxは既存CIで実行する。共通ページはreduced motion設定で開始する。必要な作品はシナリオ内で明示的な再生を検証できる。
- 成功は作品ID・ブラウザ・幅とともに出力する。20秒の上限、import失敗、assert失敗はテスト失敗として伝播する。
- ファイルがない旧作品は共通スモーク試験を実行し、個別操作はSKIPと明示する。スモーク成功を個別操作試験の成功とは呼ばない。新作にはシナリオを付ける。
- 既存の browser-check.mjs / animation-check.mjs は削除せず任意の詳細診断として残す。副作用なくexportされた既存のcheck関数は、新規シナリオからimportして再利用できる。自動検出対象は browser.scenario.mjs だけ。数学テストとの混在を避けるため *.test.mjs とは命名しない。

## 作品ページの文章

[鑑賞構造・文章制作仕様](WORK_READING_EXPERIENCE.md) を参照する。作品ごとの文章は同じ `work.json` に置く。中央への作品登録は不要。

- `description` は一覧用。 `action` は作品の操作領域の直前に置く短い案内。
- `introduction` は題名の直後に表示する文字列。
- `interpretation` は作品の後に常時表示する、空でない段落文字列の配列。
- `mathematicalBackground` は初期閉の「数学的な背景」に入る節の配列。各節は `heading` と `paragraphs` を持つ。段落は文字列と `{"tex":"E=mc^2"}` 形式の表示数式を並べられる。節には説明文を少なくとも一段落含める。文字はHTMLとして扱わず、数式は SiteMath が描画する。

すべての作品で三項目を必須とし、欠落・不正型・空欄は作品ID付きのビルドエラーになる。既存の関連作品の導線と `relatedWorks` に記載した作品は、背景の後にまとめて表示する。ブラウザ試験は順序、開閉、可視性、数式と狭幅を確認し、文章の品質は内容レビューで評価する。
