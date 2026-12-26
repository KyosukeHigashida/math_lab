# Codexデスクトップで Quivarium のSkillsを使う

1. `.agents/skills/` が入っているブランチをチェックアウトし、Codexデスクトップで `quivarium` のリポジトリルートをプロジェクトとして開く。切り替えた直後は同じプロジェクトから新しいスレッドを開始する。
2. 入力欄に `$` を入力してSkillを選ぶか、下の例のように名前と対象を明示する。名前が出ない場合は現在のチェックアウトを確認し、プロジェクトを開き直す。Skillを発見できないクライアントでは該当する `SKILL.md` を指定して読むこともできる。
3. 対象作品のslug、基準となる仕様やSHA、欲しい成果を添える。ブラウザで確認できる対象がある場合はそのURLを示すか、ローカルビルドを依頼する。サイクルは作業ブランチとレビュー用PRで止まる。

| Skill | 入力例 | 担当から外れる例 |
| --- | --- | --- |
| [math-ideation](../../.agents/skills/math-ideation/SKILL.md) | `$math-ideation で、局所ルールから全体の変化が見える企画を3案比較して` | 受け入れ仕様が確定済みで実装する |
| [math-production](../../.agents/skills/math-production/SKILL.md) | `$math-production で、指定のSPECに従って traffic-pulse を改修・検証して` | 改修をせず独立した鑑賞レビューを書く |
| [math-critique](../../.agents/skills/math-critique/SKILL.md) | `$math-critique で、traffic-pulse の初手と二つの軌跡の見分けを確認して` | すでに集めた記録から横断知識を抽出する |
| [math-memory](../../.agents/skills/math-memory/SKILL.md) | `$math-memory で、添付の会話要約を既存レビューと照合して` | 未確認の現象をブラウザで新たに観察する |
| [math-cycle](../../.agents/skills/math-cycle/SKILL.md) | `$math-cycle で、1作品を企画・制作・批評・改善・再検証まで進めて` | 1件の既存レビューだけが必要 |
| [math-spec-refactor](../../.agents/skills/math-spec-refactor/SKILL.md) | `$math-spec-refactor で、証明の工房の現行仕様と移管台帳を照合して` | 受入仕様が確定済みで作品を実装する |

## 検証と制約

- OpenAI公式 [skill-creator](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.system/skill-creator) の `init_skill.py` で5件を初期化し、`quick_validate.py` で構造を確認。案内用の `agents/openai.yaml`、初期プロンプトのSkill名、相対リンク、各Skillの起動範囲、規約との整合も確認。内部リンクは78件。起動条件は上の入力例と担当外の例を記述上で照合した。
- [試行レビュー](../reviews/traffic-pulse/2026-12-10-math-critique-pilot.md) を実ブラウザで実行した。初期配置を揃えるプリセットと台数だけを変える操作で結果が異なり、比較の再現条件を明確にする改善提案が得られた。
- `npm test` は183件成功。`npm run build` で34作品を生成。`BROWSER=chromium CHROMIUM_PATH=/usr/bin/chromium npm run check:work -- traffic-pulse` はモデル12件、Chromium 1360・390pxの既存シナリオ（内部で320pxも確認）が成功。
- CodexデスクトップのGUIでチップが表示されることと、自動選択のモデル実行は未確認。Cloud内で同系統のアプリサーバーを起動して発見処理を検査しようとしたが、ローカルのCodex状態ディレクトリが読み取り専用のため初期化できなかった。明示起動と担当境界を上の例で示す。
- 規約とCIはSkillを読み込まずに適用される。通常のマージ・公開フローを維持し、`math-cycle` の例外はAGENTSに明記した。今回の試行で著者評価は作成していない。
