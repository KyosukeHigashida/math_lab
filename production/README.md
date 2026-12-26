# 数学作品の制作・批評システム
GPTは着想・数学的体験・参照試作を担当し、Claude と Codex は依頼ごとに実装・検証・レビューの担当範囲を分け、[共同作業の手順](../docs/COLLABORATION.md) と [作品別の作業ブランチ一覧](../docs/WORK_BRANCHES.md) で照合する。著者は鑑賞と採否を担当する。作品数より体験の質を優先する。
## 読む順序
1. AGENTS.md、docs/DESIGN_GUIDELINES.md、[鑑賞構造・文章制作仕様](../docs/WORK_READING_EXPERIENCE.md)
2. [作品設計・アートディレクション仕様](../docs/WORK_ART_DIRECTION.md) と production/QUALITY.md
3. 対象企画と対象作品の批評のみ（全企画を毎回読む必要はない）

操作や演出の発想を探すときは、[全18作品の改修から引き継ぐ設計アイデア](ideas/2026-12-08-overhaul-patterns.md)へ。実例の動画と個別企画を参照できる。
## 仕様の種類と正本

- **必須**　[AGENTS](../AGENTS.md) の制作規約とリンク先の現行受入条件。構成は [ARCHITECTURE](../docs/ARCHITECTURE.md)、初見の設計は [DESIGN_GUIDELINES](../docs/DESIGN_GUIDELINES.md)、文章は [WORK_READING_EXPERIENCE](../docs/WORK_READING_EXPERIENCE.md)、造形は [WORK_ART_DIRECTION](../docs/WORK_ART_DIRECTION.md)、操作と運動（背景・途中安定性を含む）は [INTERACTION_MOTION](../docs/INTERACTION_MOTION.md)。批評には [QUALITY](QUALITY.md) を使う。
- **条件付き**　対象の個別仕様、移植、共通基盤、検証・公開、レビュー用サイクルなど。依頼範囲と適用条件を照合する。公開手順は [WORK_VALIDATION](../docs/WORK_VALIDATION.md)、挙動は [Pages workflow](../.github/workflows/pages.yml) が正本。
- **履歴的指示**　初期導入・一斉移行の計画、旧版の改修、対象SHA付きの判定。移行・監査を依頼されたときや、現行仕様の来歴を調べるときに参照する。
- **参考事例**　作例、代替案、知見、嗜好。採用済みの対象・版・理由を確認する。転用候補は [知識索引](knowledge/README.md#制作時に探す知見) から探す。

## 対象仕様の発見

1. 既存作品は `works/<slug>/work.json` の `specification` が指定する Markdown を現行入口とする。ファイル名だけなら作品内、`production/` で始まるパスはリポジトリルートから解決する。
2. 指定がなければ `production/ideas/<slug>/SPEC.md`、次に作品内の `REPORT.md` を参照する。企画の対象が一致することを確認する。どれもなければ個別の文書化された契約は未確認と記録し、現行実装・数学テスト・操作シナリオを変更前の基準にする。異名やシリーズに属する既存作品の現行仕様は、作品側の `specification` からリンクする。
3. 現行入口に採用した差分と維持する条件が指定されていれば、その適用範囲を使う。レビューや PR で対象 SHA と実装を照合する。企画・レビューの日付のみで優先順位を決めない。
4. 新作では [企画一覧](ideas/README.md) で和名、英名、シリーズ名、近い操作や数学を検索し、対応する既存作品・受入操作を比較する。依頼に編入が含まれる場合に限りシリーズ固有契約を適用する。
5. 着手計画には基準 SHA、現行入口、適用節、関係する批評・嗜好の出典と適用範囲を記す。確認できなかった項目は保留として記す。

### 新作の仕様参照と既存作品の移行

新規作品の `work.json` には、数学モデル・操作・受入条件を定めた現行仕様への `specification` を原則必須とする。作品固有の仕様または対象が明示されたシリーズ仕様を指す。例外が必要な場合は、理由と現行の判断根拠を PR に記録する。参照を記載した場合は既存のパス検証を通す。

既存作品は改修の対象になったときに、参照できる現行仕様を確認して段階的に追加する。独立した仕様が見つからない場合は、該当する REPORT や現行実装・試験を判断根拠として明示する。参照欄を埋めるためだけの仕様書は作らない。

### 仕様のリファクタリング

[仕様移管の手順](spec-refactor/README.md) と `math-spec-refactor` を使う。対象作品の入口・現行契約・受入と、版付き履歴を移管台帳で照合する。移行後の改修では適用する正本の節を更新し、判断経緯をレビューに記録する。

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
