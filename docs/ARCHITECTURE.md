# 実装構造と作品追加

`scripts/build.mjs` が `works/*/work.json` を走査し、`dist/index.html` と `dist/works/<slug>/index.html` を生成します。日付の新しい順、同じ日付はslug順です。分類はメタデータの分野から作り、フィルターの選択はURLに保持します。各作品ページは相対パスで共通アセットと自分の作品だけを読み込みます。ルートでも `/quivarium/` 配下でも同じ配置で配信できます。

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

`npm run build` → `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`。生成物はGitには含めません。作品内に閉じた修正は `npm run check:work -- <slug>` で検証する。対象と公開のルールは[作品単位の検証と公開仕様](WORK_VALIDATION.md)を参照。全体の数学テストは `npm test`。ブラウザテストは `npm ci` と `npx playwright install chromium firefox` 後に `npm run test:browser`、Firefoxは `BROWSER=firefox npm run test:browser`。試験は `/quivarium/` 配下、PCとスマートフォン幅で行います。

## 検証・マージ・公開

[検証・公開の正本](WORK_VALIDATION.md) と [実行設定](../.github/workflows/pages.yml) を参照。通常制作では PR で検証し、main への反映後に対象 SHA の自動公開を確認する。手動全体公開と定期回帰の適用条件は正本に従う。math-cycle は [AGENTS.md の工程境界](../AGENTS.md#制作skillとレビュー用サイクル) に従い、レビュー用 PR で止める。初回の Pages 設定はリポジトリ管理者が Source を GitHub Actions にする。公開範囲やアクセス権はこの運用では変更しない。

## 任意メタデータ（後方互換）

既存の必須項目 title / field / description / action / date とファイル構成は維持する。任意項目は未記載でもビルドできる。`scripts/work-metadata.mjs` で読み込み時に正規化し、元のwork.jsonは書き換えない。不正な型・列挙値・日付は作品ID付きでエラーにする。未知の追加項目は保持する。

|項目|型・値|省略時|
|---|---|---|
|tags|空でない文字列の配列。複数指定可能|既存の concepts と structures を統合。両方なければ空配列|
|status|prototype / in-progress / complete / unspecified|unspecified（未記載）。明記された試作と区別する|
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

作品情報の中の「制作・検証の記録」には記録のある制作状況・AI検証・著者評価だけを区別して表示する。未記録は未実施の断定ではない。検索（空白区切りAND）、分野、単一タグ、制作状況は組合せ可能で、URLの q / field / tag / status に保持する。タグの複数登録は可能だが、同時に選ぶタグは一つ。JavaScriptが無効でも全作品と情報は閲覧できる（作品の操作にはJavaScriptが必要）。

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

## 展示テーマと作品固有の造形

[作品設計・アートディレクション仕様](WORK_ART_DIRECTION.md) と [コンセプトライブラリ](../production/ART_CONCEPTS.md) を参照する。展示テーマの既定は `scripts/art-direction.mjs` の `selectedTheme`。テーマは `assets/themes/` の CSS を切り替える。`QUIVARIUM_THEME=legacy npm run build` で旧展示版を再現できる。`exhibition-compare.html` は別の展示テーマで同じ一覧を開くページ。

作品の `work.json` に `artDirection` を記述する。`concept` は主コンセプトID、`rationale` は作品の構造に即した理由。未移行IDはビルド時に一覧を出す。新作では企画テンプレートで設計し、この二項目を登録する。

役割別トークンは `assets/art-tokens.css` の既定値から始め、コンセプト、作品CSS、代替案の順で必要な値を上書きする。作品は消費する役割だけを参照する。数学モデルを進める時間や定数は作品モデルに置く。判定範囲は画面上のCSSピクセルで測る。

比較する作品は `artworks` に二案以上の `id`、`title`、`note`、比較起点の40桁 `baseline` と、必要なら代替の `concept` を記す。`adopted` が作品URLで表示する案のID。各案の設定と資産は作品CSSや `media/` に置く。レビューには実装リビジョンと資産パスを残す。

比較ページは `works/<id>/compare/`。一つの作品インスタンスで `data-artwork` と `data-art-concept` を切り替え、その時点のモデル・時刻・乱数・視点を使う。時間発展を同時刻で見るには作品の停止機能を使う。比較画面の「公開版に戻す」は現在の操作状態のまま表示案を復元する。恒久採用や旧案への公開復元は `adopted` をPRで変更し、CI後に再公開する。テーマと作品案の切り替えには著者評価を書き換える動作を含めない。

## 作品周辺の操作UIと運動

既存の `art-tokens.css` に opt-in の部品役割を置く。配置は `data-control-strip`、ボタンは `data-control="primary|outline|quiet"`、選択は既存の ARIA 属性を使う。ネイティブ要素と44 CSS pxの操作高さを維持し、色と間隔は作品の `--art-control-ink`、`--art-control-line`、`--art-control-gap` で上書きできる。図中の制御点と頻度の低い設定の開閉は作品側の責務とする。

運動は作品側で、モデルの遷移と表示座標の補間を分離する。時間・経路・順序を表示用データや関数に置き、変更しても演算結果が変わらないようにする。案の切り替えは既存の `data-artwork` を使い、一つの状態を共有する。進行中の遷移で案ごとの経路が異なるときは、開始時の案をその一回に固定し、次の操作から新案を適用する。

## 作品間の実装依存性（著者合意 2026-12-09）
数学的関連性を理由に作品同士を実装上結合しない。他作品の内部モジュールのimport、シリーズ専用の共通数学エンジン、実行時状態の共有を禁止する。数学モデル・パーサー・証明検証器・描画・固有試験は必要な作品内に閉じる。コード重複は合理的に許容し、将来の作品固有ロジックの共通化は著者の明示的な設計判断を必要とする。数学仕様・記法・検証例・制作規約と既存サイト基盤・汎用UIの共有、展示メタデータ・関連リンクは可。作品内部の責務分離は推奨。他作品の削除や改修で動作が壊れず、通常の一作品変更の検証範囲を拡大しないこと。新作・既存作品改修に適用する。

## サブギャラリー

シリーズの題名と紹介を `scripts/exhibitions.mjs` に登録する。所属作品は自身の `work.json` に `"exhibition": {"id":"propositional-logic","order":1}` のように展示IDと表示順を記す。通常一覧には各展示の代表カードを一枚置き、検索・分野・タグ・制作状況の絞り込み時には作品カードを表示する。展示ページ `exhibitions/<id>/` から各作品の個別URLへ進める。

所属と関連導線の生成に使うのは展示メタデータのみ。作品を単体ビルドしたときは展示ページを生成しない。所属作品の追加・削除時も、展示ページは存在する作品から組み立てる。

作品ページの戻るリンクとヘッダーの作品一覧は、`work.json` の `exhibition.id` が指す展示へつなぐ。その指定がない単独作品と展示ページは、収蔵庫の `archive.html#works` へ戻す。所属作品の戻るリンクには展示タイトルを表示する。共通の生成器が相対URLをHTMLに書くため、直接アクセスや再読み込みの後も同じ場所へ戻れる。ヘッダーのサイト名はトップへのリンクとし、表現比較の戻るリンクはその作品へつなぐ。

単体ビルドにも公開時と同じ相対URLを出力する。作品単位の検証ではリンク先のURLを確認し、全体ビルドでは全作品・全展示のリンク先と実ブラウザでの遷移を確認する。

## 入口と展示範囲

- 入口は `entrance/index.html`。縦書き版は試作 v15（コミット `c414a6e1a0e812677e74d708643bc5d9170fb03e` の `dist/tate.html`）から、展示リンクを相対化し、既存の検索転送とメタ情報を継承。魚群と波紋は試作のまま。独立した保存版 `entrance/kyokusui.html`（v13）は配信元のコミット `849a79eb4e1445e6729aa2006e2f47d6f286e49e` の `dist/kyokusui.html` と同一。SHA-256 は `1a6aa4a1f2dc3955b18e09f7663848785aeece2cabf9ef6ecf121897f095f569`。旧トップの検索URLと #works は収蔵庫へ転送する。
- 常設展 `permanent.html` の作品・順番・問いは `scripts/permanent.mjs` で選ぶ。作品本体は収蔵庫と共有し、常設展のリンクから開いた場合は戻り先を常設展にする。
- 収蔵庫 `archive.html` は `works/` 全作品を扱う。制作状況や著者レビューは公開範囲を決めない。

## 公開URLと共有画像

正規URLは `https://quivarium.com/`。公開ビルドのサイトマップには入口、常設展、収蔵庫、展示と作品の本編を含める。比較ページ・旧入口・404は noindex で直リンクを維持する。配信側の HTTPS 強制は Pages の設定で管理し、ページ内でも本番ドメインだけ HTTPS へ誘導する。

作品の共有画像は同じ作品内の `share.jpg`（1200×630）、`preview.png`、サイト共通画像の順で選ぶ。連作は代表作品の画像を使う。常設3作の share.jpg は既存の一覧画像、ロゴ、常設展の問いを組版したもの。常設の選定・順番や問いを変える際に見直す。

## アトリエ（ローカル専用）

`npm run atelier` で生成し、同じ端末の http://127.0.0.1:4174/ で開く。Node.js と Python 3 が必要。初回は空の一覧。通常の作品と同じ構成で `.atelier/works/<slug>/` に置き、変更後は Ctrl+C で終了して再実行する。出力は `.atelier/dist/`。公開用ビルドはこのディレクトリを読まない。公開に移すときだけ、選んだ作品を `works/<slug>/` にコピーして検証する。

リポジトリは公開。下書きや専用素材はすべて Git 管理外の `.atelier/` に置き、共有 assets や公開ブランチに入れない。開発サーバーは生成先だけを配信する。下書きは別途非公開でバックアップする。
