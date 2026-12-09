# 数学作品の制作・批評システム
GPTは着想・数学的体験・参照試作を担当し、Codexは仕様の実現・検証・洗練を担当する。著者は鑑賞と採否を担当する。作品数より体験の質を優先する。
## 読む順序
1. AGENTS.md、docs/DESIGN_GUIDELINES.md、[鑑賞構造・文章制作仕様](../docs/WORK_READING_EXPERIENCE.md)
2. [作品設計・アートディレクション仕様](../docs/WORK_ART_DIRECTION.md) と production/QUALITY.md
3. 対象企画と対象作品の批評のみ（全企画を毎回読む必要はない）

操作や演出の発想を探すときは、[全18作品の改修から引き継ぐ設計アイデア](ideas/2026-12-08-overhaul-patterns.md)へ。実例の動画と個別企画を参照できる。
## ディレクトリ
- ideas/<id>/SPEC.md: 着想から制作仕様まで。同一IDを維持し、移動せず status を更新。
- ideas/<id>/prototype/: 任意の参照HTML、画像、コード。出典と再現手順を添える。
- reviews/<slug>/<date>-<reviewer>.md: 作品別の批評。過去の批評を上書きしない。
- templates/: 企画・批評の書式。
- works/ は従来通り実装の置き場所。production は公開ビルドに含めない。
## 状態と担当
seed → concept → ready → implementing → implemented → reviewed → accepted。修正が必要なら revision に戻す。ready は企画担当が仕様を確定した状態。accepted は著者のみが決定する。AIのレビューは著者の承認を意味しない。
並列制作では企画IDを含むブランチとPRを作り、同じIDの作業中PRを確認して重複着手を避ける。厳密な排他ロックではないため、担当の割当は事前に調整する。共通基盤変更は別PR。企画・レビューは対象ごとに独立ファイルとし、中央の手動登録表を作らない。
## 完了
実装担当はPRに企画パス、参照試作との差分、数学テスト、操作テスト、実ブラウザの確認結果、未解決事項を記載。実行していない検証は明示する。実装済みと鑑賞済みを区別する。既存のマージ・公開規約に従う。

夜間制作は [Atelier運用](../docs/ATELIER.md) に従う。企画・実操作証拠・作者判断は作品IDと版に結び付け、公開できる記録を保存する。
