# math_lab の制作規約

math_lab は数学インタラクティブの試作・鑑賞・評価用の静的サイトです。作品ごとに独立して作業できるように、「作品のディレクトリ」を変更の単位とします。

1. [構成と作品追加](docs/ARCHITECTURE.md)を読み、`works/<slug>/` に `work.json`・`model.js`・`view.js`・`style.css` を置く。通常の作品追加では共通ギャラリー・登録表・他作品を変更しない。
2. [デザイン原則](docs/DESIGN_GUIDELINES.md)に従い、数学モデルはDOMから分離する。図と数式の対応、キーボード操作、狭い幅での読みやすさを確認する。
3. 数式はすべてLaTeXから共通 `SiteMath` で描く。作品は自分のモデルと共通アセットだけに依存し、`math_platform` への実行時アクセスを作らない。
4. `npm test` と `npm run build`、`npm run test:browser`、HTTPでの試用を行う。作品固有の操作試験は担当作品内の `browser.scenario.mjs` に置く。共通ランナーへ作品IDの分岐を追加しない。新作の数学的不変条件は作品内の `model.test.mjs` に置ける。ブラウザの実操作、数式エラー、狭幅を確認し、SHA・確認条件・既知の制約をPRに記録する。
5. 移植する場合は元のコードや試作を保存し、元のリビジョンと差異を記録する。記録先は[資産の出典](docs/ASSET_PROVENANCE.md)または作品内の `PROVENANCE.md`。
6. 並列制作は作品ごとに独立ブランチを使い、担当外の作品・共通一覧を編集しない。既存の作業ツリーとユーザーの変更を保護する。通常の作品追加では共通基盤を変更せず、必要な基盤変更は範囲を限定した別タスクとして行う。検証・マージ・公開は下記の方針に従う。
7. `tags`・`status`・`prerequisites` などの分類は担当作品のwork.jsonに保存する。制作完了と著者承認は同じ意味ではない。
8. AIは自分が実際に実行した検証のみ `aiValidation` に記録できる（対象SHA・日付を付ける）。`authorReview` は著者自身の評価、または著者が明示した評価の転記に限る。CI成功、公開完了、AIの目視確認から鑑賞済み・承認済みを推測しない。既存の著者評価を上書きしない。


過去の判断と著者のフィードバックは [LESSONS_LEARNED.md](docs/LESSONS_LEARNED.md) を参照する。

## 検証・マージ・公開

実際の設定は [.github/workflows/pages.yml](.github/workflows/pages.yml) を正とします。`main`・`bootstrap/**` へのpushと、`main`宛てPRは検証のみです。公開は `workflow_dispatch` を **mainで、publish=true** として実行した場合に限り、検証成功後にGitHub Pagesへデプロイします。mainへのpushだけでは公開されません。

通常の制作では、検証済みの作品ブランチをPR経由でmainへマージし、エージェントが続けて上記の公開実行を開始して成功まで確認します。これは著者からの継続的な許可に基づく運用で、作品ごとの再確認は不要です。CI・保護ルール・他の制作との競合を無視して進めません。著者による鑑賞・承認は公開とは別の記録です。
