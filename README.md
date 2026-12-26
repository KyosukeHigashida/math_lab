# Quivarium — 数学実験室

図を動かしながら数学の構造を眺める、独立した作品ギャラリーです。初期作品は、ハノイの塔の配置、ロボットの配置空間、運動を元にした集合です。

## 制作中の作品を探す

[作品別の作業ブランチ一覧](docs/WORK_BRANCHES.md) から、Claude・Codex の作業先、共有試作、未統合の変更を確認できます。[共同作業の手順](docs/COLLABORATION.md) に着手前の確認と引き継ぎの書き方をまとめています。

## ローカルプレビュー

Node.js 22以降とPython 3で起動できます。

```sh
npm run build
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

[http://localhost:3000/](http://localhost:3000/) を開いて作品を選びます。ビルドと通常の閲覧にはnpmでの依存インストールが不要です。

## 展示と制作中の作品

トップは「曲水」。[常設展の選定リスト](scripts/permanent.mjs)と、公開作品を集める収蔵庫を分けています。公開前の下書きは `.atelier/works/<slug>/` に置き、`npm run atelier` で [アトリエ](http://127.0.0.1:4174/) を開きます。下書きは Git に保存されません。[展示範囲とアトリエの使い方](docs/ARCHITECTURE.md#入口と展示範囲)も参照してください。

## 作品を追加する

[AGENTS.md](AGENTS.md) を読み、`works/<slug>/` に作品を置いてビルドします。共通一覧の登録作業は不要です。複数タグ、制作状況、前提知識、AI検証、著者評価は任意のメタデータで記録できます。旧作品のメタデータは変更不要です。

作品だけを変更した場合は、Node.js 22以降とPython 3を用意し、`npm ci` と `npx playwright install chromium firefox` の後に `npm run check:work -- <slug>` を実行します。対象作品を一時ディレクトリにビルドし、数学とブラウザのテストを実行します。複数のslugを空白区切りで指定できます。

全作品の数学テストは `npm test`。ブラウザテストは `npm ci`、`npx playwright install chromium firefox` の後に `npm run test:browser`。`BROWSER=firefox npm run test:browser` でFirefoxを使います。各作品の `browser.scenario.mjs` を自動検出し、共通の画面確認と個別操作試験を実行します。

一覧は題名・概念・前提知識の検索、分野・タグ・制作状況の組合せで絞り込めます。条件はURLに保持します。制作状況が未記入の作品は「未記載」です。記録のある制作状況・検証・評価は各作品の「作品情報」内にあります。

[作品追加・メタデータ・テストの詳細](docs/ARCHITECTURE.md)

## 検証・マージ・公開

新作・改修は[操作と描画の再発防止](docs/INTERACTION_MOTION.md#操作と描画の再発防止)を設計と初稿確認に使う。ブラウザ試験の `REVIEW interaction` は、該当操作を切り出して再測定する目印。

通常の制作は PR で検証し、main への反映後に Actions で対象 SHA の自動公開を確認する。検証範囲、手動公開、定期回帰は [検証・公開の正本](docs/WORK_VALIDATION.md) と [実行設定](.github/workflows/pages.yml) を参照。レビュー用 math-cycle の範囲と著者評価の扱いは [AGENTS.md](AGENTS.md) を参照。

- 作品ページの導入、解題、数学的な背景の執筆とレビューは [鑑賞構造・文章制作仕様](docs/WORK_READING_EXPERIENCE.md) を参照してください。
- 展示と作品固有の造形については [アートディレクション仕様](docs/WORK_ART_DIRECTION.md) と [コンセプトライブラリ](production/ART_CONCEPTS.md) を参照してください。
