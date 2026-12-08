# 新シリーズ重点改修 — GPT設計レビュー（2026-12-08）
基準 main: 9a7557ccf9fb75e92c369bdb8b6f56428a3fbffc。制作記録を読んだ設計レビューであり、GPTによる実ブラウザ操作・美的評価ではない。著者はレビューをCodexへ伝達するよう指示したが、作品の承認ではない。現行コードと実画面を確認して差分を判断すること。

## 共通方針
操作方法は明確に、数学的結論は先取りしない。具体物を直接クリック・ドラッグし、予想→操作→結果→構造の発見を設計する。外部ボタンは設定・履歴・表示切替等に限定。説明は短い操作案内と任意の数学解説に分離。色・形・位置・動きに意味を持たせ、一度に一つの意味変化（移動、整列、外枠変化、縮尺変更を分離）。変化したものと保存されたものを同時に識別できるようにする。正解を再生するだけの装置にしない。ただし初見者を放置せず、段階的なヒントを用意する。
シリーズはタグの集合ではなく、複数作品を通じて一つの数学的主題が深まる構成とする。フィボナッチ＝異なる対象に同じ漸化式、不変量＝到達不能性と判定の限界、配置空間＝対象全体が対象になる、単振動＝異なる現象から共通方程式を抽出、Weyl群＝幾何操作の関係から代数構造へ。シリーズ導線の共通基盤変更は別PRで扱う。
優先順位 P0: 単振動、フィボナッチ敷き詰め、ドミノ配置空間。P1: 欠けたチェス盤、8パズル、アフィンWeyl A2。P2: 平方和、漸化式。新作の追加よりこの8作品を磨く。既存の良い操作・数学モデル・アクセシビリティを壊さない。

## 実行・受入
AGENTS.md、docs/DESIGN_GUIDELINES.md、production/README.md、production/QUALITY.md、対象SPEC・REPORT・過去レビューを読む。最新mainと作業中PRを確認、作品単位の独立ブランチ/作業ツリーで競合を避ける。共通変更は別PR。数学モデルとDOMを分離、数式はSiteMath。各作品の数学テストとbrowser.scenario.mjsを更新。npm test、npm run build、npm run test:browser、HTTP実ブラウザ操作。1360/390/320px、マウス・タッチ相当・キー、連打、途中リセット、動き低減、数式、横はみ出しを確認。説明を開く前の一手、因果、次の探索、結論の先取りを確認し、実際の画面・動画と観察を記録する。未実施の検証を明記し、著者評価を上書きしない。CI成功後のPRマージ・公開は現行AGENTS.mdに従う。mainへのpushだけでは公開されない。mainでworkflow_dispatch publish=trueを実行し成功確認。品質が不足する作品は未完了として記録する。

## 個別レビュー（必読）
- [P0 単振動の普遍性](harmonic-oscillator-universality/2026-12-08-gpt-series-depth.md)
- [P0 先頭のタイルを外す](fibonacci-tilings/2026-12-08-gpt-series-depth.md)
- [P0 ドミノの配置空間](domino-tiling-space/2026-12-08-gpt-series-depth.md)
- [P1 ドミノの残り色](mutilated-chessboard/2026-12-08-gpt-series-depth.md)
- [P1 8パズルの二つの世界](sliding-puzzle-invariant/2026-12-08-gpt-series-depth.md)
- [P1 三つの鏡で平面を歩く](affine-weyl-a2/2026-12-08-gpt-series-depth.md)
- [P2 正方形で育つ長方形](fibonacci-square-sum/2026-12-08-gpt-series-depth.md)
- [P2 二つの数から始める](fibonacci-recurrence/2026-12-08-gpt-series-depth.md)

将来企画（今回の実装対象外）: 色反転パズルのmod 2不変量、ペグ・ソリティアの重み付き単調量、Coxeter型比較。巡回篩等の未実装企画は今回レビュー対象外。
