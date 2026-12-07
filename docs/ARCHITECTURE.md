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
```

slugには小文字英数字とハイフンを使用。メタデータの日付は `YYYY-MM-DD`、任意の `tone` は `sage`、`sand`、`blue` のいずれかです。初期の分野は離散数学・幾何・解析で、通常は近い既存の分野名を使います。新しい分野に共通ファイルの変更は不要です。

`view.js` は `async mount(root, { math = window.SiteMath } = {})` をexportし、初回描画が終わったら `root.dataset.ready = "true"` とし、`{ destroy() }` を返します。解除時にはイベント・タイマー・DOMを片付けます。複数のrootの状態を共有しないでください。数学モデル、スタイル、素材は作品フォルダ内に置きます。配信される追加素材は `media/` に置き、実行用の分割JSが必要な場合もそこから相対参照できます。

移植時は `model.js`・`view.js`・CSS・素材を移し、ホストの `SiteMath` を一度読み込んで、専用rootへ `mount` します。単独でHTTP配信する場合は生成された個別ページと `assets/` の相対関係をそのまま保ちます。

## 起動と検証

`npm run build` → `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist`。生成物はGitには含めません。数学テストは `npm test`。ブラウザテストは `npm ci` と `npx playwright install chromium firefox` 後に `npm run test:browser`、Firefoxは `BROWSER=firefox npm run test:browser`。試験は `/math_lab/` 配下、PCとスマートフォン幅で行います。

Pagesのワークフローはbootstrap・mainのpushとPRでビルド・検証します。公開は明示的に `main` で手動実行し、`publish` を有効にした場合に限ります。利用開始時にリポジトリ管理者がPagesのSourceをGitHub Actionsに設定します。
