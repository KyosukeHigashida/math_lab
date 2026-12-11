# 仕様体系の全体マップ

観測したファイル単位のサイズ、最終変更、明示リンクは [台帳](inventory.md) を参照。下表の管理主体は文書上の役割か変更単位からの推定。個人別の正式な保守割当は未確認。

```mermaid
flowchart TD
  Request["制作依頼"] --> Agents["AGENTS.md"]
  Request -. "選択・明示起動時" .-> Skills["5つのリポジトリSkills"]
  Agents --> Common["構成・デザイン・鑑賞文章・造形・運動"]
  Agents --> Production["制作README・QUALITY"]
  Agents --> Rules["検証仕様・実行設定"]
  Agents -. "参照" .-> Index["知識索引"]
  Skills --> Production
  Skills --> Common
  Skills -. "memory" .-> Index
  Production --> Plan["対象企画・対象レビュー"]
  Index --> Plan
  Index --> Entries["知識エントリ・著者指示・作例"]
  Plan -. "slug、企画ID、SHA、PRで照合" .-> Work["作品内のメタデータ・仕様・REPORT・実装"]
  Work --> Check["作品内試験 → 共通ランナー → CI"]
  Rules --> Check
  Plan -. "現行版の補完" .-> Git["履歴・PR・改修の証拠"]
```

| 台帳 | 役割と範囲 | 読み込み契機・強度 | 更新元・管理主体 |
| --- | --- | --- | --- |
| A | ルートの指示、境界、受入と公開 | リポジトリでの作業開始。必須 | 著者合意・基盤変更、共通規約の変更担当 |
| C | docs の設計・文章・構成・造形・運動、production の入口と品質 | 制作開始、改修・レビュー。運動 §10/11 等は受入必須。事例・移行節は作業範囲で判断 | 著者指示、制作・レビュー・共通基盤担当 |
| V | 公開・検証・出典、コマンドと CI 設定 | 検証・公開・移植時。設定は機械実行 | CI／生成系の変更担当、移植担当 |
| S | 企画、制作、批評、記憶、サイクル。YAMLは UI メタデータ | 明示起動または環境が発見し選択した時。全本文の常時取得は不要 | 工程管理・Skill 担当 |
| I / K | 知識索引、使い方、記録書式と横断エントリ | 知見が必要なとき、memory 起動時。本文は任意参照 | 観測・取り込み担当。著者承認は著者 |
| P | 企画・改修差分・進捗、作品内機構仕様 | 対象作品なら必須。類似案なら必要時のみ | 企画担当、対象作品担当、著者からの要求 |
| W | 作品の状態、文章、検証・鑑賞情報、独自参照 | 作品特定後、ビルド時は機械取得。対象作品を読む | 実装担当。著者評価を記録できるのは著者の判断に基づく場合 |
| R / N | 批評、制作結果、候補、判断と証拠 | 対象レビューは確認。横断記録と夜間ログは必要時 | 批評担当、制作担当、夜間実行担当 |
| T | 企画／レビューの書式 | 文書作成時だけ | 企画・レビュー工程の管理担当 |
| H / E | 参照事例、初期資料、移植知見、ルート／資産の説明 | 比較、移植、出典確認時。入口から案内される場合あり | 元の制作・移植担当、資産担当 |

実行可能な契約は [生成器](../../../scripts/build.mjs)、[作品メタデータ](../../../scripts/work-metadata.mjs)、[造形](../../../scripts/art-direction.mjs)、[展示](../../../scripts/exhibitions.mjs)、[検証範囲](../../../scripts/validation-scope.mjs)、[作品検証](../../../scripts/check-work.mjs)、[シナリオ発見](../../../scripts/browser-scenarios.mjs)、[ブラウザ共通試験](../../../tests/browser.mjs)、[背景検査](../../../tests/work-background.mjs)、[再生観測](../../../tests/playback-observation.mjs)、[公開設定](../../../.github/workflows/pages.yml)。作品内試験はディレクトリ名から発見される。台帳の文章量と分けて扱う。

## 到達性

- **観測。** 追跡台帳内の Markdown 相対パスに未解決は0件。アンカーと外部URLはこの集計の対象外。traffic-pulse の MECHANISM_SPEC は知識索引と work.json の独自キーから発見できる。全作品共通の仕様参照フィールドとしての検証は確認できず、任意フィールドに依存する経路にはばらつきがある。
- **観測。** 知識索引にはカテゴリ別の入口がある。entries の2件はフォルダ検索で取得できる。通常制作の必読順では、どの嗜好・横断エントリが今回の題材に適用可能かを直接示す手順がない。
- **推論。** 日付付き横断レビュー、夜間記録、旧制作資料は、リンクが薄い項目ほど通常の「対象 slug の企画と批評」から漏れる。たとえば著者の18作品指示は索引経由では到達できるが、個別制作の必読経路からは一段外にある。別ブランチのUX指示書は索引の外部リンクが必要で、通常チェックアウトの探索には現れない。未提供の会話はリポジトリのどの経路でも取得できない。
- **訂正。** 証明の工房は SPEC から STRING_DIAGRAM_REVISION へ進めば最新の第11節に到達できる。PR 履歴が必要なのは対象SHAでの実装・検証の照合。静的な発見上の問題は旧仕様にも「最優先」が残ることと、索引の例示が #81 までにとどまること。
- **未確認。** 各ユーザーの Codex デスクトップでの Skill チップと自動選択。今回の独立試行は本文探索を評価した。常時注入されるトークン数、参加者ごとの権限外資料、外部レビューへの導線は未計測。

## 実行可能な契約の計測

台帳本表の350件とは別枠。ビルド・検証・公開の挙動を確認する時だけ関連箇所を読み、通常はコマンドやCIから実行する。保守単位は共通基盤。作品固有のモデル・シナリオはそれぞれ作品担当が保守する。

| 実行ファイル | 文字 | 推定トークン | 最終変更 |
| --- | ---: | ---: | --- |
| [scripts/build.mjs](../../../scripts/build.mjs) | 16,569 | 4,623 | 8a0b593 2026-12-10 |
| [scripts/work-metadata.mjs](../../../scripts/work-metadata.mjs) | 4,467 | 1,307 | ff5c024 2026-12-08 |
| [scripts/art-direction.mjs](../../../scripts/art-direction.mjs) | 1,450 | 438 | 8ed4541 2026-12-08 |
| [scripts/exhibitions.mjs](../../../scripts/exhibitions.mjs) | 1,120 | 548 | 8a0b593 2026-12-10 |
| [scripts/validation-scope.mjs](../../../scripts/validation-scope.mjs) | 2,513 | 629 | 1eb538a 2026-12-09 |
| [scripts/work-scope.mjs](../../../scripts/work-scope.mjs) | 443 | 111 | 768a7fc 2026-12-09 |
| [scripts/check-work.mjs](../../../scripts/check-work.mjs) | 2,813 | 704 | 59218e5 2026-12-09 |
| [scripts/check-catalog.mjs](../../../scripts/check-catalog.mjs) | 1,639 | 411 | 934074e 2026-12-09 |
| [scripts/browser-scenarios.mjs](../../../scripts/browser-scenarios.mjs) | 1,038 | 260 | 7dc29a3 2026-12-07 |
| [tests/browser.mjs](../../../tests/browser.mjs) | 19,655 | 4,958 | f9050f4 2026-12-09 |
| [tests/work-background.mjs](../../../tests/work-background.mjs) | 3,870 | 968 | 589580a 2026-12-09 |
| [tests/playback-observation.mjs](../../../tests/playback-observation.mjs) | 4,318 | 1,080 | 5f982fe 2026-12-09 |
| [tests/work-reading.test.mjs](../../../tests/work-reading.test.mjs) | 1,369 | 407 | ff5c024 2026-12-08 |
| [tests/art-direction.test.mjs](../../../tests/art-direction.test.mjs) | 1,285 | 342 | 8ed4541 2026-12-08 |
| [tests/catalog.test.mjs](../../../tests/catalog.test.mjs) | 3,229 | 913 | 7dc29a3 2026-12-07 |
