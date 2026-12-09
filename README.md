# math_lab — 数学実験室

図を動かしながら数学の構造を眺める、独立した作品ギャラリーです。初期作品は、ハノイの塔の配置、ロボットの配置空間、運動を元にした集合です。

## ローカルプレビュー

Node.js 22以降とPython 3で起動できます。

```sh
npm run build
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

[http://localhost:3000/](http://localhost:3000/) を開いて作品を選びます。ビルドと通常の閲覧にはnpmでの依存インストールが不要です。

## 作品を追加する

[AGENTS.md](AGENTS.md) を読み、`works/<slug>/` に作品を置いてビルドします。共通一覧の登録作業は不要です。複数タグ、制作状況、前提知識、AI検証、著者評価は任意のメタデータで記録できます。旧作品のメタデータは変更不要です。

作品だけを変更した場合は、Node.js 22以降とPython 3を用意し、`npm ci` と `npx playwright install chromium firefox` の後に `npm run check:work -- <slug>` を実行します。対象作品を一時ディレクトリにビルドし、数学とブラウザのテストを実行します。複数のslugを空白区切りで指定できます。

全作品の数学テストは `npm test`。ブラウザテストは `npm ci`、`npx playwright install chromium firefox` の後に `npm run test:browser`。`BROWSER=firefox npm run test:browser` でFirefoxを使います。各作品の `browser.scenario.mjs` を自動検出し、共通の画面確認と個別操作試験を実行します。

一覧は題名・概念・前提知識の検索、分野・タグ・制作状況の組合せで絞り込めます。条件はURLに保持します。詳しい記録は各作品の「作品情報・検証と評価」にあります。

[作品追加・メタデータ・テストの詳細](docs/ARCHITECTURE.md)

## 検証・マージ・公開

[Atelier運用](docs/ATELIER.md)に従い、試作品は `develop` で検証・配信する。一般公開は作者が承認した作品だけを `main` の個別PRへ移し、必須CIと作者の環境承認を経てGitHub Pagesに配信する。作品単位の差分検証は維持する。

手動公開は作者が `main` で `publish=true` と完全な `approved_sha` を指定する。定期実行は全作品の回帰試験を行う。

作品ページの導入、解題、数学的な背景の執筆とレビューは [鑑賞構造・文章制作仕様](docs/WORK_READING_EXPERIENCE.md) を参照してください。

展示と作品固有の造形については [アートディレクション仕様](docs/WORK_ART_DIRECTION.md) と [コンセプトライブラリ](production/ART_CONCEPTS.md) を参照してください。

### 試作品の取り扱い

このGitHubリポジトリは公開です。`develop` や作品ブランチ、PRのソースと制作記録も閲覧できます。Atelierの配信サイトはサーバー側で認証し、未承認の作品は一般公開サイトに掲載しません。
