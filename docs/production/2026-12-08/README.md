# 第1期制作キュー

状態: ready-for-production（企画承認済みではなく実装着手可能という意味）。実装済みとは区別する。

| 企画 | 実装先 |
|---|---|
| [局所世界の縫い目](01-local-gluing.md) | works/local-gluing/ |
| [関係式の彫刻](02-relator-sculpture.md) | works/relator-sculpture/ |
| [対称性の分光器](03-symmetry-spectrometer.md) | works/symmetry-spectrometer/ |
| [平行移動の記憶](04-holonomy.md) | works/holonomy-memory/ |
| [確率の運搬屋](05-optimal-transport.md) | works/probability-carrier/ |

## Codexへの制作指示
最新mainを取得し、AGENTS.md、docs/ARCHITECTURE.md、DESIGN_GUIDELINES.md、LESSONS_LEARNED.md、担当企画を読む。既存作品・進行中PRと衝突しないか確認する。
各作品を独立ブランチ・作業ツリーで制作する。企画を単なるスライダー付き図に縮退させない。最初の画面で直接操作できること、予測→操作→結果→比較→数学的説明の順を守る。正しい数学モデルと不変条件を先に実装し、描画と分離する。企画の数学的誤りが見つかれば修正根拠をREPORT.mdに記す。
既存共通ファイル・他作品・企画書を原則変更しない。各作品に work.json, model.js, view.js, style.css, model.test.mjs, REPORT.md を置く。SiteMathを利用し、PC・スマートフォン・キーボードで実操作する。npm test、npm run build、ブラウザテストを実施し、実際の図からpreview.pngを作る。
各作品の完成条件を一つずつ確認し、未達事項を隠さない。PRにSHA、数学テスト、実操作、スクリーンショット、既知の制約を記録。CI成功後のマージと公開はAGENTS.mdに従う。競合や検証失敗時は保護ルールを回避しない。品質を落として件数を達成しない。時間・予算不足時は作品単位で区切り、未着手・進行中・検証済みを報告する。
