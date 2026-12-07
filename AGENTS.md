# math_lab の制作規約

math_lab は数学インタラクティブの試作・鑑賞・評価用の静的サイトです。作品ごとに独立して作業できるように、「作品のディレクトリ」を変更の単位とします。

1. [構成と作品追加](docs/ARCHITECTURE.md)を読み、`works/<slug>/` に `work.json`・`model.js`・`view.js`・`style.css` を置く。通常の作品追加では共通ギャラリー・登録表・他作品を変更しない。
2. [デザイン原則](docs/DESIGN_GUIDELINES.md)に従い、数学モデルはDOMから分離する。図と数式の対応、キーボード操作、狭い幅での読みやすさを確認する。
3. 数式はすべてLaTeXから共通 `SiteMath` で描く。作品は自分のモデルと共通アセットだけに依存し、`math_platform` への実行時アクセスを作らない。
4. `npm test` と `npm run build`、HTTPでの試用を行う。新作の数学的不変条件は作品内の `model.test.mjs` に置ける。ブラウザの実操作、数式エラー、狭幅を確認し、SHA・確認条件・既知の制約をPRに記録する。
5. 移植する場合は元のコードや試作を保存し、元のリビジョンと差異を記録する。記録先は[資産の出典](docs/ASSET_PROVENANCE.md)または作品内の `PROVENANCE.md`。
6. 夜間の並列制作は作品ごとに別ブランチ・別作業ツリーを使う。著者が鑑賞・承認するまではブランチで共有し、mainへのマージや本番公開は明示指示があるときに行う。

過去の判断と著者のフィードバックは [LESSONS_LEARNED.md](docs/LESSONS_LEARNED.md) を参照する。
