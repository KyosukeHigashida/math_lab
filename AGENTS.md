# math_lab の制作規約

math_lab は数学インタラクティブの試作・鑑賞・評価用の静的サイトです。作品ごとに独立して作業できるように、「作品のディレクトリ」を変更の単位とします。

1. [構成と作品追加](docs/ARCHITECTURE.md)を読み、`works/<slug>/` に `work.json`・`model.js`・`view.js`・`style.css` を置く。通常の作品追加では共通ギャラリー・登録表・他作品を変更しない。
2. [デザイン原則](docs/DESIGN_GUIDELINES.md)に従い、数学モデルはDOMから分離する。図と数式の対応、キーボード操作、狭い幅での読みやすさを確認する。
3. 数式はすべてLaTeXから共通 `SiteMath` で描く。作品は自分のモデルと共通アセットだけに依存し、`math_platform` への実行時アクセスを作らない。
4. `npm test` と `npm run build`、HTTPでの試用を行う。新作の数学的不変条件は作品内の `model.test.mjs` に置ける。ブラウザの実操作、数式エラー、狭幅を確認し、SHA・確認条件・既知の制約をPRに記録する。
5. 移植する場合は元のコードや試作を保存し、元のリビジョンと差異を記録する。記録先は[資産の出典](docs/ASSET_PROVENANCE.md)または作品内の `PROVENANCE.md`。
6. 夜間の並列制作は作品ごとに別ブランチ・別作業ツリーを使う。制作後は作品ブランチで検証し、必要なテストとCIが成功した変更をPR経由でmainへマージし、GitHub Pagesの公開デプロイ完了まで確認する。著者から継続的な自動マージ・デプロイの許可を受けているため、通常の制作ごとに再確認しない。検証失敗や競合がある場合は原因を解消してから進め、保護ルールを回避しない。

過去の判断と著者のフィードバックは [LESSONS_LEARNED.md](docs/LESSONS_LEARNED.md) を参照する。

## 数学企画・批評の共有
制作前に [production/README.md](production/README.md) と [production/QUALITY.md](production/QUALITY.md) を読む。対象企画・対象作品の批評を確認し、数学的体験を実装都合で削らない。企画担当と実装担当を分離し、著者の鑑賞・承認をAIが代行しない。作品数より品質を優先する。
