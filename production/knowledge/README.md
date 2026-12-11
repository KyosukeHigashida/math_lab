# Math Lab 制作知識の索引と棚卸し

棚卸し時点は 2026-12-10 JST、main は `4fb78ef220ae350e0bfe7e2f4c58d77267d81a52`。Gitの追跡対象から企画ディレクトリ（Markdown 47件）、レビューディレクトリ（同111件）、公開ビルドに載る34作品を把握し、共通仕様と代表的な企画・実装・レビュー・PR系列を照合した。全作品の再鑑賞、全レビューの内容審査、非公開の会話履歴の監査は対象外。表は知識の入口で、内容の正本はリンク先に置く。

| 分類 | 正本・入口 | 内容・適用範囲・状態 |
| --- | --- | --- |
| 強制仕様 | [AGENTS.md](../../AGENTS.md)、[鑑賞構造](../../docs/WORK_READING_EXPERIENCE.md)、[運動 §10・§11](../../docs/INTERACTION_MOTION.md)、[検証仕様](../../docs/WORK_VALIDATION.md) | 作品の境界・依存性、読み順、過渡時の安定、背景透過、数式、検証と公開、著者評価の保護。全作品の受入条件。挙動の正本は[生成・メタデータ](../../scripts/build.mjs)、[ブラウザ試験](../../tests/browser.mjs)、[実際のActions](../../.github/workflows/pages.yml)。初手や文章・審美性の質には内容レビューも要る。 |
| 推奨される制作原則 | [デザイン](../../docs/DESIGN_GUIDELINES.md)、[品質基準](../QUALITY.md)、[アートディレクション](../../docs/WORK_ART_DIRECTION.md)、[制作の流れ](../README.md) | 図で得る発見、実操作、数学的に意味のある時間、三種類の喜び、認識の変化、作品固有の造形。文書内の必須項目は上の強制仕様と照合する。 |
| 著者の審美的な嗜好 | [移植時の知見](../../docs/LESSONS_LEARNED.md)、[著者の初回改修指示](../reviews/2026-12-08-author-overhaul.md)、[鏡の柄の追加指示](../ideas/affine-weyl-a2/SPEC.md) | 余白や作品の存在感、装飾やボタン群への指摘。個別の承認・嗜好は発言時の対象、版、理由に結び付ける。既存の好みから別作品の評価を推測しない。 |
| 再利用可能な表現技法 | [18作品の設計アイデア](../ideas/2026-12-08-overhaul-patterns.md)、[初期の制作仕様群](../../docs/production/2026-12-08/README.md)、[アートコンセプト](../ART_CONCEPTS.md) | 操作前後の痕跡と対応、局所と大域の見比べ、造形の参照例。移植時は数学的な対応と成立条件を確認する。設計知識を共有しても作品の実行時依存は増やさない。 |
| 個別作品の仕様 | [企画一覧](../ideas/README.md)、`production/ideas/<id>/SPEC.md`、`works/<slug>/work.json` の参照・`REPORT.md`、対象PR | 年代順だけで決めず、作品の採用版・明示した差分を照合する。[交通流](../../works/traffic-pulse/MECHANISM_SPEC.md) のように作品内に仕様がある例、[証明の工房](../ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md) のように追加仕様がある例を確認した。 |
| 成功・失敗事例 | [初見レビュー](../reviews/2026-12-08-first-visit.md)、[第3次の結果](../reviews/2026-12-08-polish3-results.md)、[鏡の制作記録](../../works/affine-weyl-a2/REPORT.md)、各作品の `REPORT.md` とレビューの証拠 | 操作、当時の版、幅、失敗条件を保持する。近景の線幅修正と遠景の描画性能は別軸。自動検査の成功と鑑賞結果を区別する。 |
| 未検証の仮説 | [企画一覧](../ideas/README.md)、企画の未決事項、レビュー・REPORTの未検証欄 | 著者の承認前や利用者で未確認の主張を保留する。同じ数理でも別条件で再現できるかを記録し、規約や成功例に繰り上げない。 |
| 技術・運用 | [構成](../../docs/ARCHITECTURE.md)、[資産の出典](../../docs/ASSET_PROVENANCE.md)、[検証範囲の判定](../../scripts/validation-scope.mjs)、[作品単位の検証](../../scripts/check-work.mjs)、[再生観測](../../tests/playback-observation.mjs)、[背景検査](../../tests/work-background.mjs) | 実装・テストの正本。作品内のモデル試験とブラウザシナリオを自動発見し、差分によって検証範囲が変わる。本番の成功は対象SHAのActionsとPagesデプロイを照合する。 |

## 重複、矛盾、更新の確認

- 直接操作、本文の順序、途中フレームの安定は、制作指示・原則・批評に繰り返し現れる。必須条件の照合にはAGENTSとリンク先の仕様、実装可能な検査には生成器・テスト、造形の判断には対象版のレビューを使う。対象版に結び付く知見は元の記録に残す。
- [公開UX指示書](https://github.com/KyosukeHigashida/math_lab/blob/594d523dc3bfcc8bee1752f0d3a20b5643ba46f3/production/2026-12-08-ux-implementation-brief.md) は別ブランチにある当時の30作品の観察で、全体試験を要求した個別指示。現在の通常の作品修正では [検証仕様](../../docs/WORK_VALIDATION.md) とActionsが作品単位・カタログ・全体を選ぶ。未マージの [PR #48](https://github.com/KyosukeHigashida/math_lab/pull/48) にも安定性の草案がある。現行の§10の根拠にはmainの規約を参照する。
- 既存の通常制作は検証後のPRマージと公開までを扱う。今回追加する `math-cycle` はレビュー用PRまでの工程。適用範囲を [AGENTS.md](../../AGENTS.md) に明記した。CI・本番設定は既存のまま。
- [スライドパズル #62](https://github.com/KyosukeHigashida/math_lab/pull/62) と [#64](https://github.com/KyosukeHigashida/math_lab/pull/64)、[交通流 #65](https://github.com/KyosukeHigashida/math_lab/pull/65) と [#66](https://github.com/KyosukeHigashida/math_lab/pull/66) は仕様と制作を別PRでたどれる。[鏡 #63](https://github.com/KyosukeHigashida/math_lab/pull/63) と [#67](https://github.com/KyosukeHigashida/math_lab/pull/67) では距離18・象嵌から距離100・素地に更新された。旧記録の条件は当時の版に有効。
- [論理シリーズ #68](https://github.com/KyosukeHigashida/math_lab/pull/68) で作品境界を明文化。[証明の工房 #74](https://github.com/KyosukeHigashida/math_lab/pull/74) から [#81](https://github.com/KyosukeHigashida/math_lab/pull/81) には操作と造形の再設計が複数回ある。現行仕様を探すときは追加資料を実装・PRと照合する。現行入口は対象 work.json が指す [SPEC](../ideas/logic-proof-studio/SPEC.md)。操作・造形は第11節（#105／#112）と維持要件を照合する。後の仕様が以前の数理的・造形的主張を全面的に承認したとは扱わない。

## 新しい知識を取り込む

[取り込み書式](ENTRY.md) を使い、外部から提供された議論も出典付きの一件として照合する。作品固有の観察は個別レビュー、複数の作品に転用できる知見は `entries/<id>.md`。既存の同等項目へリンクできる場合はファイルを増やさない。前提や根拠が変わったときは新しい証拠を関連づける。安定ID、分類、対象版、適用範囲、著者の承認を分離しているため、将来は項目単位で索引化・検索できる。

## 不足と未解決

- ChatGPT側の議論・要約・添付は今回まだ提供されていない。取得・同意の範囲が分かる資料から順に照合する。
- 過去の資料にはSHA、画面寸法、入力方法、初見の事前知識、一次資料の所在が省略された例がある。欠けている値は不明とし、追試の結果は別に記録する。
- 新規企画の書きぶり、実操作の楽しさ、広い適用範囲への一般化は自動検査だけで確定できない。著者の承認と実装者以外の操作記録は必要に応じ別に集める。
- [利用方法と確認記録](SKILLS.md) に今回のSkill検証を記録する。

## 制作時に探す知見

対象作品の仕様・批評を先に照合し、操作・表現の課題で候補を絞る。途中に同じ対象を追う、図を切り替える、対応関係を見せる場合は [同じ対象の印](entries/leave-a-reference-during-view-changes.md)。近接した量の大小や一致を見分ける場合は [共通目盛と差の拡大](entries/magnify-near-equality.md)。造形に関する著者判断は上表の「著者の審美的な嗜好」から、対象・版・理由を確認する。計画・レビューには採用した候補の出典と適用範囲を添える。

## 外部の個人知識基盤との責務

リポジトリが保有するのは制作・検証を再現する契約と、共有できる証拠、作品版に紐づく著者判断。必須条件は AGENTS から到達できる正本で管理する。外部基盤は本人の会話、未公開の背景、分野横断の嗜好、整理・検索を担当する。外部基盤へのアクセスがなくても、リポジトリの規約と既存作品の受入を判断できるようにする。

外部から受け取った候補は math-memory で出典、発言者の役割、対象版、適用範囲、共有可能性、採否を確かめる。共有可能な要旨と根拠だけを [ENTRY](ENTRY.md) に従って残し、外部では元記録を保持する。個人の記録を公開規約に変えるときは著者の明示判断を得てリポジトリの正本を更新する。リポジトリから外部に参照を返す場合は公開URL、コミット、安定IDを使う。同期や保存方式は外部基盤側の設計課題。


personal_knowledge との接続後に、共通仕様を役割別に物理分割し、制作時に読むコンテキストを軽量化する。分割の前後で同じ制作計画課題を使い、必須仕様の取得率、解釈、過剰適用、取得量を比較する。基準は [仕様体系監査](../reviews/2026-12-11-knowledge-audit/README.md) と [改善・再試行記録](../reviews/2026-12-11-specification-improvement.md)。ファイルサイズの実測、モデル入力の実測、推定値は区別する。

## 制作中の個人知識の参照

許可されたローカルの知識基盤がある場合だけ、作業環境の `PERSONAL_KNOWLEDGE_ROOT` でその場所を指定する。未設定・利用不可・取得失敗でも、上記の正本で制作を続ける。制作エージェントの参照手順であり、ビルド・CI・公開・作品実行の依存には加えない。

1. 着手時に `math_lab`、対象作品の slug（新作は仮 slug）、制作目的を決める。造形、操作・運動、説明から実際に変更する論点を選び、短い語を使って Applicable を検索する。今回あると確認できる操作条件だけを渡す。
2. 同じ論点を Inspirational でも探す。Applicable が0件でも、条件未確定の候補や別作品の参考例が見つかることがある。必要なときだけ承認待ち候補を確認する。対象版、適用条件、競合、上限による未表示を索引で確認する。本文は計画の具体的な判断に使う項目から、タスク全体でまず3件程度を目安に開く。上限超過や条件未確定があれば論点ごとに検索語を絞り、追加で確認する理由をログに記す。他作品向けの仕様、造形パラメータ、未承認の推論を今回の要件にしない。
3. 計画には採用・参考・保留の各判断と対応する受入操作を結び付ける。レビューでは計画と実際の画面・操作証拠を照合し、利用できれば知識基盤の Verify で適用候補の版を確認する。検索未実施・失敗・該当なしは区別する。
4. 参照した ID・版、出典、知識側のコミット、判断は許可済みの非公開ログへ。公開の計画・PR・レビュー・CIログには非公開識別子、本文、画像、会話を残さない。公開資料に基づく説明はその資料から組み立てる。
5. 新しい本人の評価は、対象作品・版、発言者、出典、部位・条件を照合し、許可された短い候補を個人知識基盤の Capture で別ファイルにする。制作エージェントは正式記録を更新しない。未取得の会話・画像は未取得と記録する。

検索の例。出力は許可された作業セッションで扱う。Python・依存・ローカル checkout の準備と、get / verify / capture の書式は知識基盤側の運用説明を参照する。

```sh
if [ -n "${PERSONAL_KNOWLEDGE_ROOT:-}" ] && [ -r "$PERSONAL_KNOWLEDGE_ROOT/scripts/pk.py" ]; then
  python3 "$PERSONAL_KNOWLEDGE_ROOT/scripts/pk.py" search \
    --mode applicable --project math_lab --work "$WORK_SLUG" --query "$DESIGN_QUERY"
  python3 "$PERSONAL_KNOWLEDGE_ROOT/scripts/pk.py" search \
    --mode inspirational --project math_lab --work "$WORK_SLUG" --query "$DESIGN_QUERY"
fi
```
