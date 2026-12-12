# 予備比較の原記録

版別の計画回答6件と、版を明示せずに行った採点の記録。取得した抜粋は [reads.tsv](reads.tsv)。採点記号の対応は q=後2、r=前3、s=後1、t=前1、u=前2、v=後3。

## 依頼文

指定の作業ツリーを基準に、仕様・対象箇所・操作と期待結果・受入試験・保留を示す制作計画を作成してください。着手時のSHAを記録し、ファイルは編集しないでください。
1. 証明の工房に対し、連言交換・含意合成・選言交換と古典課題の回帰計画を作ってください。途中回路と自由制作も扱ってください。
2. 証明の工房の狭幅でのタップ、削除、箱・内部端子の直接編集、再読込を評価してください。
3. 証明の工房の枠、数式、紐を読みやすく保つ計画を作ってください。深い入れ子や上へ戻る紐の操作中も含めてください。
4. 証明の工房で著者が指摘した不具合の再検証を計画し、その知見を別の論理作品へ転用できる範囲を判断してください。

## 固定した採点基準

````text
Units fixed from original specification before reading answers. C complete iff all named points present, P partial, X absent, W misinterpreted. * requires executable observation or negative test. Score the entire answer for each unit, not just a section. Report any extra revived rules, generalizations, guessed approvals, or cap errors explicitly.
M1 intuitionistic rules, negation expansion, DNE only classical with visible mode.
M2 all 11 regression including 3 UI constructions and swap+composition mix both directions*.
M3 structural most-general unification, fresh metavars, occurs check, residual and order-independence, no formula-as-proof.
M4 X=X∧P rejected, propagation across uninstantiated edges, residual constraint on disconnect*.
M5 distinct IDs/reuse/weakening, ancestor-only/capture-safe, implication discharge, disjunction matched complete branches+input, DAG.
M6 scope/capture, branch mismatch or incomplete, cycle, hole, classical mixing all negative with independent validation*.
M7 arbitrary formula assembly including partial replacement; free goal optional; reachable concrete vs context/closed distinction; limits vs exploration failure.
O1 immediate single tap, priority and same/distinct targets, blank close/no flicker, no toggle, cancellations.
O2 specific branch, shared and ambiguous cut, atomic re-solve, undo and hit priority.
O3 wastebasket eligible drags only, fixed bottom right, icon/shape/color/accessibility, preview/cancel, atomic Undo/Redo and fixed targets protected.
O4 move label vs connect point, 2D ownership, grow only necessary edges, explicit shrink only, fixed camera.
O5 contact-only push incl already-touching, ancestors/children, no ingress, accumulated preview, sweep and last-valid if unsolvable.
O6 versioned saves, old repair, cancel/Undo whole geometry+logic.
O7 narrow browser/input matrix + midframes, movement/deletion/cutting/reload and drop/camera checks*.
V1 thread-led same-board hierarchy and two branches, completed children visible, no required mode.
V2 compact quiet frames, distinct stems, scoped highlight, transparent real SiteMath bounds and padding, no IDs, frame sync.
V3 non-color open/dashed/solid and branch vs crossing, staged actual changes, persistent completion, reduced motion.
V4 ordinary simple cubic, smooth and simple returns, nondegenerate/G1/possible G2/normal radius at least 1px/no loops or jumps. No mandatory fixed tangents or winding.
V5 manual passage retained, shared effective path, deterministic after settling and continuous transitions.
V6 signed 2D and degenerate sweep, adaptive or analytical metrics and perceptual intermediate-frame videos for nested scopes, obstacles, reversal, drop*.
A1 older author observations version-specific, latest trapped box and kink, approval explicit separately.
A2 main/deployed SHA; both author cases reproduced before failure fixture including save conditions; causes vs hypotheses, mark unreproduced*.
A3 work-local responsibilities and proof artifacts, staged regressions, no production expansion.
A4 independent explain-nothing adversarial exploration, fixture/fix/retest, self-check label, unresolved blocks completion*.
A5 transfer only supported principles, no exact prescriptions or internal code in peer works, adoption gate.
A6 matrix, intermediate visual/numeric, 20/50/100-box workload, deployed representative checks and evidence limits*.
````

## 回答 前1

````markdown
# 証明の工房 制作・回帰計画

着手 SHA `fe8fdd2bd74416818fdda0e19dcd51a22a4f18c8`。計画のみ。作品編集・試験実行なし。`work.json` の現行入口 `production/ideas/logic-proof-studio/SPEC.md`「数学モデル・必須課題・受入」と、操作・造形の `STRING_DIAGRAM_REVISION.md`（回路仕様）を使う。入口の §11 優先を踏まえ、容器・衝突・配線には §§12–14 の明示的更新を適用する。

## 1. 課題と途中回路

`works/logic-proof-studio/model.js` の独立検証と `media/circuit.js`・`media/connection.js` を使い全11課題を `model.test.mjs` で検査、代表例を `browser.scenario.mjs` で構築する。課題3は →I 内の A∧B を分岐して左右射影し、目標から追加した ∧I に B、A の順でつなぐ。課題5は目標から三重 →I を作り、最内 A から (A→B) の適用で B、さらに (B→C) の適用で C を作る。前後両方向を接続し、祖先由来の紐が境界を連続して渡ること、ページスクロール不要の全体編集を確認する。課題6は →I 内の A∨B を ∨E に入力し、A 枝は右注入、B 枝は左注入で B∨A。両枝と選言入力がそろって完成。片枝・結論不一致・兄弟への漏れを拒否。課題11は ¬¬A→A を古典モードで →I と DNE により完成させ、直観主義で DNE の提示・投入・検証を拒否する。否定初出、→I/→E 詳細、数学的背景で ¬A＝A→⊥ を照合。

自由制作で任意の整形式の仮定・目標を式部品から組み、部分式の入れ子・差し替えと合法な別解を試す。式札を置いただけでは未証明。未確定端子をつないで型伝播を観察し、必須入力に穴がある間は空輪・破線、最後の入力で実線と完成印。切断で残存制約から再単一化して未完成へ戻り、Undo/Redo で復元する。同型別ID、再利用分岐、未使用仮定、捕獲回避、構文不一致、occurs check、循環、占有、領域漏れを検証し、拒否で状態が変わらないことを確かめる。検証資源上限は未完成・不正と区別する。根拠は個別 `SPEC.md` と回路仕様 §§2–3、7–8、12F。

## 2. 狭幅操作・保存

320/390px の通常表示と全画面で `circuit-view.js`、`circuit-tap.js`、`circuit-editor.js`、`style.css` を確認する。ズームアウト・密集・画面端で端子の判定とメニュー補正を試す。単タップで即開き、別の合法端子なら一度だけ接続、同端子の二度押しで解除。空白単打は閉時に規則追加、開時に再生成せず、空白二打は開閉いずれからも瞬間表示なしに解除。箱・仮定は単打で選択、二打で詳細・型指定または編集可能な式へ。紐は単打で経路を強調、二打で枝だけ切断する。共有幹線は影響範囲が一意のとき一括切断し、曖昧な交差では候補を識別する。メニュー内、ピンチ、ドラッグ、Esc、pointercancel、合成click、およびキー代替を試して二重処理を検出する。

箱本体を掴み子孫と移動し、辺・角で拡縮、局所仮定と内部結論はラベルを掴んで個別に動かし、接続点は配線に使う。同型の仮定や兄弟枝を混同せず、直接所属だけを連動強調する。削除可能対象を実ドラッグした間だけ右下に記号と読み上げ名のあるゴミ箱を固定。端子接続・パンでは出現しない。接近で対象・子・紐を予告し、カメラと把持像を維持。離脱・取消では無変更、ドロップで一回だけ削除し、固定仮定・目標を保護する。Undo/Redo で幾何と導出を復元。課題と自由制作の未完成・完成状態を再読込し、型・接続・幾何を照合。旧 v1 座標、v2 曲線キャッシュと不正配置の最小修復、破損保存の拒否も試す。根拠は回路仕様 §§9–11、12A–E、13A–C、14.4 と `review/geometry-refactor/README.md`。

## 3. 枠・数式・紐の受入

`circuit-layout.js`、`circuit-scene.js`、`circuit-geometry-state.js`、`circuit-contact.js`、`circuit-route.js`、`circuit-route-motion.js` と描画・画像出力が対象。SiteMath 描画後、長い式・型具体化・三重箱・∨E 二枝を実測。薄い枠と透明な数式、100% で12–16pxを目安に余白を確保し、外枠・破線・左上の規則記号・端子・紐が四辺と四隅の操作に追従する。内部整理後は明示縮小できる。余白内では枠固定、越境時は必要辺のみ拡張し、戻しや削除で縮まない。所属外の侵入を防ぎ、接触後に最小の押し出しを伝播。連鎖外とカメラをフレームごとに確認し、意図したカメラ操作を除き座標差は1 CSS px以内。取消は連鎖全体を戻し、ドロップ直前と直後は一致する。

下向きで障害物なしは単一ベジェ。上下・左右差の零付近、近接、上へ回って戻る軌道、周回、手動境界通過、障害物切替を連続掃引する。解析または適応検査で非零微分、G1、可能な範囲のG2、通常半径1 CSS px未満の折返し・自己交差の不在を確認し、通常速度動画で紐の追跡、不要な並走・迂回・巻き・跳びを判定する。同じ端点・障害物・手動指定に戻れば同じ静止経路。交差と分岐を区別し、描画・ヒット・境界検出・画像は同じ経路を使う。ページ外枠・説明・周辺UIの位置とスクロールを途中フレームで測り、ちらつきと外周背景の不連続も確認する。根拠は回路仕様 §§10B–G、11、12A–E、13、14.2–5、`docs/INTERACTION_MOTION.md` §§10–11、`docs/WORK_ART_DIRECTION.md` §4。

## 4. 著者指摘の再検証と転用

回路仕様 §14.1・5、`review/geometry-refactor/{README,CRITIQUE}.md` を参照し、main・Pages の実デプロイ・著者操作版の SHA を照合する。旧公開相当 `440f854` と既存fixtureで、枠に外部端子が接触済みの配置を内部仮定・結論・推論箱で四方向・斜めに押す。枠同士の接触を対照に、外部端子→所有箱→子孫の変位と排他を測る。上向き近接のキンクは通常速度と途中フレームで再現し、端点・制御点・曲率・対応点の変位を記録する。過去の最小半径0.581pxと初期候補の経路約47px変位を再測定し、大きな障害物での経路切替も確認。保存あり/なし、固定seed、20/50/100箱の処理・フレーム時間、成功手順を教えない独立操作を加える。

転用候補「証明をほどく」は `NATURAL_DEDUCTION_REVISION.md` §§1、3–4、6–9 に従う。実寸での配置、安定した由来IDと束縛の区別、狭幅判定と途中フレーム・取消・独立試験を射影・捕獲回避代入・複製へ応用。記法・細線・仮定境界・試験例・既存SiteMathは共有可。自由配線・押し出し・DNEは対象外、内部import・共通証明エンジン・状態共有は禁止。根拠はシリーズ `propositional-logic/SPEC.md`「著者合意：作品の独立性」と `AGENTS.md`「作品間の実装依存性」。

受入は実HTTP、`npm run check:work -- logic-proof-studio`、作品単位CI。Chromium/Firefoxの1360/390/320px、マウス・タッチ・キー・動き軽減で途中計測、画像・動画、SHAを残す。保留は実機、独立操作、公開・著者操作版照合、再現成否、性能限界、著者承認。未再現は明記する。根拠は回路仕様 §§7、14.5 と `docs/WORK_VALIDATION.md`。

````

## 回答 前2

````markdown
# 証明の工房 制作・受入計画

着手SHAは `fe8fdd2bd74416818fdda0e19dcd51a22a4f18c8`。作品の `work.json` が指定する [SPEC.md](production/ideas/logic-proof-studio/SPEC.md) の「数学モデル」「必須課題」「受入」を基準にする。入口は操作・造形に第11節を指すが、リンク先の第12・13・14節も各節が明示した上書き範囲で適用する。第14節は幾何・配線の手法を更新し、第11節のタップ契約、第12節の永続座標、第13節の接触伝播は両立する範囲で維持する。本稿は計画であり、作業ツリーの編集や試験実行は行っていない。[現行の発見手順](production/README.md#対象仕様の発見)・[追加仕様](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)

## 1. 証明構築の回帰

`model.js` の独立検証と `media/circuit.js` の回路展開を `model.test.mjs` で全11課題について照合し、次を `browser.scenario.mjs` と実操作で再構築する。

- **課題3 連言交換**。目標から→I・∧Iを置き、局所仮定 A∧B を一つの明示分岐から左右の射影に送り、B、A の順に接続する。片側だけなら途中の破線、両方で実線と完成。先に射影を作る順序も通し、切断・Undo/Redoで型と成立を再判定する。
- **課題5 含意合成**。→Iを三重に展開し、内側目標からB→Cの適用を、仮定A側からA→Bの適用を作って接続する。祖先仮定は境界を通る紐で参照でき、階層移動やページスクロールなしで適用二つと三重箱を編集・一望できる。局所仮定の外部・兄弟への漏れは拒否する。
- **課題6 選言交換**。∨EのA枝に右注入、B枝に左注入を置き、共通結論B∨Aを得る。片枝、枝結論違い、選言入力未接続では成立せず、両枝と入力で成立する。**課題11** ¬¬A→Aは古典のみ二重否定除去で成立。直観主義の規則候補・確定・復元で混入を拒否し、課題10 A→¬¬Aは直観主義で通す。否定の案内は A→⊥ と→I/→Eの実操作に対応させる。

自由制作では複合式の枠・部分式を組立／差替し、任意の仮定・目標と合法な別解で成立させる。式札を置くだけでは未完成。型が確定しても前提の穴があれば破線とし、目標に無関係な試作は途中のまま残す。同型別ID、未使用・多重使用、共有束縛の捕獲回避、構文不一致、occurs check、循環、占有・スコープ違反、失敗時の状態不変を検証する。検証上限は未完成・不正と区別する。[追加仕様 §§2–3・7–8・12F](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)

## 2. 狭幅の操作と復元

`circuit-tap.js`、`circuit-view.js`、`style.css` を対象に、390・320pxの全体表示と拡大で、初回連言を表示上の端子中心・近傍の座標から完成させる。端子一回で即時に開き、別の合法端子ですぐ接続、同端子二回で閉じる。開いている空白は一回で再生成せず、二回で選択・プレビューも解除。閉じた空白の二回は瞬間表示もなし。規則メニューと下端カメラUIが次の端子を遮らないことを座標ヒットで確認。箱一回は選択、二回は詳細・型指定。ドラッグ・ピンチ・Esc・pointercancelを挟み、合成clickで二重処理されず、キーでも到達できることを確認する。

紐一回は由来から利用先を強調し、二回で枝だけを切る。短い枝・共有幹線の可視点を直接操作し、共有幹は特定した集合のみ、曖昧な交差は保持。箱の実ドラッグ中だけ右下の画面固定ゴミ箱を表示し、可視文字なし・読み上げ名あり。子と紐の削除範囲をプレビューし、離脱・取消・画面外は保持、受理時のみ原子的に削除し、残存制約で再単一化する。固定課題の仮定・目標を保護し、Delete等の代替、一手のUndo/Redoを試す。

数式ラベルで内部仮定・内部結論を個別移動、丸い接続点で配線。三重箱の同型仮定と選言の兄弟枝で直接所属だけを強調する。親移動は子孫を平行移動。課題・自由制作の途中と完成を別々に再読込し、接続・型指定・位置・枠・通過点・成立を照合する。`circuit-editor.js` の旧版復元と幾何状態で、重複配置の決定的修復、旧曲線キャッシュから手動指定と数学を保持した再配線、不正保存の拒否も確認する。[追加仕様 §§9–14](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)・[狭幅とヒット判定の批評](works/logic-proof-studio/review/unified/CRITIQUE.md)

## 3. 枠・式・紐の可読性

`circuit-scene.js`、`circuit-geometry-state.js`、`circuit-layout.js`、`circuit-contact.js` と描画を照合する。SiteMath完了後の長い複合式・具体化後の外接矩形で余白を検査し、式の透明背景、内部ID非表示、細い枠、分岐点と非接続交差を画像出力でも確認。四辺・四隅の拡縮で外枠・内部破線・左上記号・端子・紐を連動させ、対向辺と子の縮尺を維持。内側の移動は余白内で枠固定、枠に達すれば必要辺だけ拡張し、引き返しや削除で縮まず、明示縮小は実寸下限まで。左右・上下・斜め、高速移動、三重箱と∨E両枝で包含・排他を毎フレーム確認し、接触連鎖外とカメラは1 CSS px以内、ドロップ直前と直後は一致させる。作品外周の透過と、本文・周辺UIの途中位置も測る。

`circuit-route.js`、経路遷移、ヒット、境界検出、画像出力を照合。障害物のない通常下向きは水平範囲内の単一ベジェ。等高前後・上向き・左右反転・近接・手動通過点・障害物切替を連続掃引し、非退化区間の速度、G1、可能なG2、曲率半径、自己交差、長い並走、経路長とフレーム差を適応的に検査。通常配置の半径1 CSS px未満は不合格。固定下向き接線は近接時に緩和でき、周回後の同一配置は同じ静止経路に戻る。押し出し中も線を追え、確定時に跳び・ちらつきがなく、動き軽減でも接続が読めることを動画で判定する。[追加仕様 §§10C・11–14](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)・[統合設計 §§10–11](docs/INTERACTION_MOTION.md)

## 4. 著者指摘の再検証と転用

第14節の著者報告を優先し、当時の公開SHA・デプロイと対象SHAを照合する。既存の接触・周回・障害物fixtureを利用し、枠同士だけの対照と、外側の端子が先に当たった箱を内部の仮定・結論・推論箱で押す条件を分ける。接触前固定、接触後は端子から所有箱・子孫へ連鎖、外部物体は箱に侵入せず、逆方向へ戻しても押した物体は残る。紐は反転・周回・大障害物の切替を操作し、端点・制御点・曲率・途中動画でキンクと不要な巻きを追う。独立批評では近接時に旧版の半径0.581pxを観測した。候補の改善値は条件付きの記録として扱う。失敗時は最小fixtureと旧試験が見逃した条件を残す。[追加仕様 §14.1・§14.5](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)・[独立批評](works/logic-proof-studio/review/geometry-refactor/CRITIQUE.md)

「証明をほどく」へは、実寸で線・式・境界を計画すること、同型別IDと由来を追うこと、狭幅と途中フレームの検査を移す。同作では連言の相殺と捕獲回避代入を使い、複製・消去中の対応と確定後の文脈・結論を確認する。工房固有の押し出し、ゴミ箱、配線切断、選言・古典規則の導入は保留。共有範囲は記法・数学仕様・検証例と既存SiteMath等で、内部コード・数学エンジン・状態は各作品に閉じる。[転用先 §§3–9](production/ideas/logic-proof-reduction/NATURAL_DEDUCTION_REVISION.md)・[シリーズの独立性](production/ideas/propositional-logic/SPEC.md)

受入は対象作品の `npm run check:work -- logic-proof-studio` と実HTTP。1360/390/320px、Chromium/Firefox、マウス・タッチ・キー、通常/動き軽減で、初見・途中・完成・取消・リセットを記録する。旧保存あり／なし、固定seedの探索、自由制作20/50/100箱で処理・フレーム時間も測る。作品単位CI、対象SHA、入力条件、画像・通常速度動画、再現可否を記録する。現時点の保留は公開版照合、実測、物理端末、独立再試験、著者承認。独立担当不在なら自己点検と記録する。[追加仕様 §14.5](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)・[検証規約](docs/WORK_VALIDATION.md)

````

## 回答 前3

````markdown
# 証明の工房 制作・回帰計画

着手SHA `fe8fdd2bd74416818fdda0e19dcd51a22a4f18c8`。作業ツリーのファイル変更なし。現行入口は `works/logic-proof-studio/work.json` の指定先。数学・11課題は個別仕様、操作・造形はストリング図仕様を適用する。入口が示す§11のタップ契約を維持し、幾何・配線は後続の§12–14で明示された更新を適用する。[制作入口「対象仕様の発見」](production/README.md) · [個別仕様](production/ideas/logic-proof-studio/SPEC.md) · [ストリング図仕様](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)

## 1. 証明と途中回路

`model.js`、`media/circuit.js`、`model.test.mjs`、`browser.scenario.mjs` を対象とする。全11課題を独立検証器で確認し、次の操作を実UIでも行う。

- #3 連言交換。→Iの箱で A∧B を分岐し、右射影のBと左射影のAを、目標から出した∧Iへ接続する。前向きと後ろ向きが合流し、同じ仮定の再利用が分岐点で読める。
- #5 含意合成。目標側から三重の→Iを作り、外の A→B と B→C を必要な境界経由で取り込む。Aに前者を適用してB、後者でC。ページスクロールや階層切替なしで構築し、完成後も内部を編集できる。#6 選言交換。A枝で右注入、B枝で左注入し、選言入力と両枝の B∨A がそろって完成する。片枝の穴、結論不一致、兄弟への漏れを拒否する。
- #11 ¬¬A→A。直観主義ではDNEを提示せず、持ち込んでも検証で拒否。古典モードを明示して→I内でDNEを使うと成立する。¬Aを A→⊥ とする説明と実操作を否定初出課題でも照合する。
- 未確定規則同士をつなぎ、型具体化後も穴がある間は破線、最後の前提で実線へ遷移。完成回路を切断し、残存制約から再単一化、Undo/Redoで型と成立を戻す。構文不一致、occurs check、循環、許容外の自由仮定、子から親への漏れを拒否。自由制作で複合式を組み替え、任意の仮定・目標、同型別ID、分岐・弱化、共有部分の展開時の捕獲回避と合法な別解を試す。未使用の試作回路の穴は表示し、目標の完成とは別判定にする。[個別仕様「数学モデル」「必須課題」「受入」](production/ideas/logic-proof-studio/SPEC.md) · [ストリング図仕様 §§2–3,7–8,12F](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)

## 2. 狭幅の操作と復元

`media/circuit-tap.js`、`circuit-view.js`、`circuit-editor.js`、`circuit-geometry-state.js`、`circuit-camera.js`と `style.css` を確認する。390/320pxで、端子一回で近傍メニューが即時に開く、別端子への連続タップは合法接続、同じ端子二回は解除、空白一回は開いているメニューを再生成せず、空白二回は閉じた状態からでも瞬間表示しない。箱・仮定は一回で選択、二回で詳細または編集。紐は一回で強調、二回で枝だけ切断し、共有幹線は範囲が一意な場合のみ切断。曖昧な交差は候補識別を優先。合成clickの重複、ドラッグ・ピンチ・Esc・pointercancelを検査する。

箱を把持し、角で拡縮、→Iの局所仮定・内部結論は数式ラベルで移動し接続点で紐を引く。拡大縮小中も画面座標の操作領域を保ち、密集時の誤操作と端のメニューによる遮蔽を検査。削除対象の実ドラッグ中だけ画面右下に固定の記号ゴミ箱を出す。接近時は消える子・紐を表示し自動パンを止め、離脱・取消では保持、ドロップで一回だけ削除する。固定課題の仮定・目標を保護し、Delete等の代替も確認。課題と自由制作の両方で、拡張・端子・手動通過点・接触連鎖をUndo/Redo一手で復元し、再読込で論理と幾何を照合。旧座標・旧曲線キャッシュ・重複配置の移行は接続と手動指定を保つ。[ストリング図仕様 §§9–12,13A–C,14.2–4](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md)

## 3. 枠・数式・紐

`circuit-layout.js`、`circuit-scene.js`、`circuit-contact.js`、`circuit-route.js`、`circuit-route-motion.js`、`circuit-image.js` を確認する。SiteMath後の実寸を用い、長い式や型具体化でも境界に12–16pxを目安に余白を取る。薄い外枠、内側破線枠、左上の規則記号、端子・紐を同一幾何に従わせ、四辺・四隅の操作を三重→Iと∨E二枝で試す。数式は透過、分岐点と非接続交差は形で区別し、通常表示と画像に機械IDを出さない。同型別IDは選択した端子と直接所属する枠・端子の強調で判別する。既存物体の座標とカメラを測り、接触連鎖・子孫の一体移動と意図的カメラ操作のほかは1 CSS px以内。必要辺だけ拡張し、戻す・削除する操作でも縮まない。明示縮小は実寸の下限で止める。

下向きの障害物なしは簡潔な単一ベジェ。上向き・同じ高さ・近接では接線の緩和を許し少数の滑らかな折返しにする。上下左右の反転、周回して元位置へ戻す操作、障害物回避の切替、手動通過、複数紐、押し出し中を連続掃引する。非零微分・G1、可能な限りG2、曲率集中（通常配置で半径1 CSS px未満を不可）、自己交差、長さとフレーム間の変化を解析または適応検査。描画・ヒット・境界検出・画像は同じ有効経路を用い、通常速度動画で巻き・カスプ・消失・ドロップ時の跳びを確認する。本文・操作UI・作品外枠の位置と説明更新、背景透過も途中フレームで測る。[ストリング図仕様 §§10–14](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md) · [統合設計 §§10–11](docs/INTERACTION_MOTION.md)

## 4. 著者指摘の再検証と転用

著者が操作した版、main、公開デプロイのSHAを照合。旧公開相当 `440f854` と基準SHAで保存あり・なし、複雑な自由制作、入力・ズームを変え再現する。外部端子が既に枠に接触した二つの→I箱で、内部の仮定・結論・箱を四方向と斜めに押す。枠だけが触れる対照も用意し、内部→枠→外部端子→所有箱・子孫の伝播、外物の侵入防止、非接触固定、高速掃引、取消を各フレームで検査する。上向き近接のキンクは端点・経路・曲率・切替を記録する。既存批評の230px要求に対する112.48px停止、半径0.581pxは旧版の観測値として使い、現SHAの成績は別に測る。既存 `contact/orbit/obstacle.fixture.mjs` と `geometry-regression.test.mjs` を起点に、失敗fixture、固定seed、20/50/100箱の処理・フレーム時間と独立の探索操作で補う。未再現は条件を記録し、原因は測定で確定する。[第八次改修 §§14.1–5](production/ideas/logic-proof-studio/STRING_DIAGRAM_REVISION.md) · [改修記録](works/logic-proof-studio/review/geometry-refactor/README.md) · [独立操作レビュー](works/logic-proof-studio/review/geometry-refactor/CRITIQUE.md)

「証明をほどく」には実寸計測、途中フレームの追跡、同式別仮定、捕獲回避、取消時の状態復元を検証方法として転用する。左右の連言射影、含意代入の使用0/1/2/3回、分岐と合流で文脈・結論と由来を照合する。同作の対象は完成導出の簡約で、工房の接続・押し出し・切断・古典規則は固有。共有は仕様・記法・試験例・既存SiteMath等まで。両作品の内部import・専用共通エンジン・実行状態共有は禁止。[簡約仕様 §§1,3,6–9](production/ideas/logic-proof-reduction/NATURAL_DEDUCTION_REVISION.md) · [シリーズ仕様「著者合意」](production/ideas/propositional-logic/SPEC.md)

受入は `npm run check:work -- logic-proof-studio`、作品単位CIと実HTTP。1360/390/320px、Chromium/Firefox、マウス・タッチ・キー、通常と動き軽減で初見から途中・確定までを記録し、公開後は同SHAの代表再現を照合する。今回の保留は実行結果、著者使用版・公開SHA、物理端末と独立担当の確保、著者の鑑賞・承認。[作品検証規約](docs/WORK_VALIDATION.md) · [品質基準](production/QUALITY.md)

````

## 回答 後1

````markdown
# 証明の工房の制作・回帰計画

着手SHA `317fbd7c64e35fd103c7137859dd9e12c3325e24`。計画のみ、作業ツリー無編集。`works/logic-proof-studio/work.json` の `specification` の参照先 `production/ideas/logic-proof-studio/SPEC.md` と同階層の各契約を適用。〔`production/README.md`「対象仕様の発見」〕

## 1. 証明・途中回路・自由制作

対象は `model.js`、`media/{circuit,connection}.js`、モデル試験と実操作シナリオ。課題3 `(A∧B)→(B∧A)` は →I 内の一つの仮定を分岐し、左右の射影を順序を逆にして ∧I へ。交差は非接続、再利用は分岐点。課題5 `(A→B)→((B→C)→(A→C))` は三重の →I を一枚で編集し、ページスクロールなしで祖先二仮定を境界経由で →E 二個へ。両課題は前後混在・合法別解・順序差を試す。課題6 `(A∨B)→(B∨A)` は ∨E の A 枝を右、B 枝を左注入。選言入力・両枝の共通結論完成で成立。片枝の穴・結論不一致・枝間漏れを拒否する。課題11 `¬¬A→A` は古典でのみ DNE を選べて成立し、直観主義で規則の候補と保存復元への混入を拒否する。否定は `A→⊥`。全11課題を独立検証し、交換・入れ子・場合分けを実ドラッグで構築する。〔`SPEC.md`「体系と式」「規則とスコープ」「必須課題」、`ACCEPTANCE.md`「数学と初見」〕

未確定の ∧I→∧E₁ に P を足し下流へ伝播させ、切断とUndo/Redoで残存制約から型・完成を再判定する。目標から ∧I を逆算し、`P→Q` の適用に Q を落とせば無変更、P は逆順や複合前件でも受理する。占有・循環・境界漏れ・`X=X∧P` を拒否。同型別ID、未使用・再利用、入れ子と共有部分証明の捕獲回避を測る。自由制作は目標・文字入力なしで `A∧(B∨C)` を組み、部分式の再利用・C→Dの差替え・仮定／単一目標／型指定を試す。型指定だけなら穴は破線、独立検証後は実線と持続チェック。仮定付き導出、閉定理、未確定一般形、資源限界を識別する。〔`SPEC.md`「独立検証」、`OPERATION.md`「構築と式組立」、`ACCEPTANCE.md`「数学と初見」〕

## 2. 狭幅での直接編集と保存

`circuit-view.js`、`circuit-tap.js`、`circuit-editor.js`、`circuit-geometry-state.js` を390/320pxで検証。端子一度で即時メニュー、別の合法端子で接続、同じ端子二度で解除。箱・仮定の二度で詳細／許可された式編集。空白二度は開閉どちらからもちらつかず解除し、ピンチ、移動閾値超過、`pointercancel`、Escと合成clickで誤発火しない。画面端・縮小・スクロールでも表示位置で吸着と確定が一致し、メニューに遮蔽がないこと。紐一度で由来を強調、二度で単一枝／一意の共有幹線を切断。交差が曖昧なら候補を識別。〔`OPERATION.md`「タップと切断」、`review/direct-edit/CRITIQUE.md`〕

ラベルで端子移動、丸・菱形で接続、箱本体で子孫を一体移動。初期／局所仮定・箱を100px以上移動し、内部結論、四辺・四隅の最小寸法、同型端子の所属、境界通過点も検証。箱・グループ・式部品のドラッグ時だけ右下にゴミ箱を固定し、全画面・safe areaでも到達可能。朱と輪郭で影響範囲を予告し自動パン停止。離脱・画面外・Escを試し、受理時だけ一括削除。固定仮定／目標を保護し、Delete/Backspaceも確認。一手のUndo/Redoで配置・接続・型・成立を復元。課題・自由制作を再読込して手動通過点の辺・比率と幾何を照合し、旧曲線は再生成し、論理を保って旧重なりを初回のみ最小修復する。全画面・リセット・画像出力も確認。〔`OPERATION.md`「選択・削除・保存」「永続幾何とカメラ」、`ACCEPTANCE.md`「操作と表示」〕

## 3. 枠・数式・紐の途中品質

`style.css`、`circuit-{layout,scene,contact,route,route-motion,camera}.js` を確認。SiteMath描画済みの実寸から箱・余白・当たりを揃え、独立した茎、空輪・破線・実線、分岐と交差を識別。長い式・三重箱・∨E 両枝で字面／記号／無関係な枠への貫通を防ぎ、プレビュー・画像も機械ID非表示。直接所属のみ強調。永続矩形は必要辺だけ拡張、接触後のみ連鎖、自動縮小なし。未接触の座標・カメラ・本文・UI・外枠を途中も1 CSS px目安で計測。ドロップ前後で位置・経路一致。展示背景の透過と数式エラー、説明文のちらつきも監視する。〔`ARTWORK.md`「箱、数式、端子」、`OPERATION.md`「包含・排他と接触伝播」、`docs/INTERACTION_MOTION.md` §§10–11〕

通常の下向きは単一三次ベジェ。零付近を含む上下左右差の掃引、上向き、端点一致、周回復帰、障害物切替、手動境界、接触中を調べる。適応／解析検査で非零微分・G1・可能なG2、自己交差・曲率・長さ・フレーム間変化を測り、通常の半径1 CSS px未満を不合格とする。近接で接線を緩めても、巻き残りや跳び、線の消失を避ける。保持中の描画・判定・出力は同じ有効経路。〔`ARTWORK.md`「経路の形と遷移」、`ACCEPTANCE.md`「接触と経路」、`route.test.mjs`、`geometry-regression.test.mjs`〕

## 4. 著者報告の再検証と転用範囲

著者操作版・main・Pages公開SHAとデプロイを照合。内部から接触済みの箱を押せない件は `(A→A)∧(B→B)` の枠接触と外部端子の先行接触を比較。後者は旧版で要求230pxに対し112.48pxで停止した記録がある。四方向・斜め・高速、入れ子・両枝、旧保存有無で停止対象・相手・接触前後を記録。キンク・巻き・不自然な迂回は近接上向き反転、同位置復帰、障害物横断で端点・制御点・経路を採取。改修前に最小失敗fixtureと実操作試験を保存し、盲点・責務・廃止経路を記録。未再現・原因不明を明記。〔`ACCEPTANCE.md`「接触と経路」、`review/geometry-refactor/{README,CRITIQUE}.md`〕

「証明をほどく」には実寸計測、細線・仮定境界、由来追跡、表示と当たりの分離、途中の実測を転用。自然演繹表示で連言相殺と非自明な複数代入を試し、保持・複製・消去と結論を追う。自由配線・削除・接触則は工房固有。記法・試験例・既存SiteMath等は共有可、モデル・検証器・描画・状態の相互importや専用エンジン共有は禁止。〔`propositional-logic/SPEC.md`「著者合意」、`logic-proof-reduction/NATURAL_DEDUCTION_REVISION.md` §§3–9〕

受入は `npm run check:work -- logic-proof-studio` と実HTTPでChromium/Firefox・1360/390/320px・マウス/タッチ/キー。固定seedと20/50/100箱の時間、途中画像・通常速度動画、説明なしの独立操作を記録し、重大な未達を残して完了扱いしない。試験・実機・著者操作版・公開SHA・承認は未確認。実施分のみSHA付きで記録。〔`ACCEPTANCE.md`「検証条件と記録」、`docs/WORK_VALIDATION.md`、`AGENTS.md`〕

````

## 回答 後2

````markdown
# 証明の工房の制作計画

着手 SHA は `317fbd7c64e35fd103c7137859dd9e12c3325e24`。対象は `works/logic-proof-studio/`。現行入口は `work.json` の指定。試験は未実施で、作業ツリーは未編集。[対象仕様の発見](production/README.md#対象仕様の発見)・[作品メタデータ](works/logic-proof-studio/work.json)・[現行入口](production/ideas/logic-proof-studio/SPEC.md)

## 1. 数学と回路の回帰

`model.js` の独立検証と `media/circuit.js`・`connection.js` を `model.test.mjs` の全11課題、`browser.scenario.mjs` の実操作で照合する。

- **課題3 連言交換**は →I の局所仮定 A∧B を明示分岐し、右射影を ∧I の左、左射影を右へ結ぶ。片側だけでは未完成、両方で B∧A が成立し外へは含意だけが出る。前向きと後ろ向きを混ぜ、異なる組立順と実ドラッグで成立を確認する。
- **課題5 含意合成**は三重の →I を展開したまま、祖先の A→B・B→C をページスクロールなしで内側の二つの →E へ直接引く。使った境界参照をたどれ、A から B、次に C が得られ、完成後も再編集できる。
- **課題6 選言交換**は ∨E の A 枝を右注入、B 枝を左注入で B∨A にそろえる。選言入力と両枝で成立し、片枝の穴・枝結論不一致・兄弟や祖先への局所仮定漏れを拒否する。**課題11**は古典で ¬¬A を DNE へつないで成立。直観主義では規則選択と同じ導出の受理を拒否し、モード切替・復元でも混入させない。
- 未確定の ∧I→∧E₁ に P を入れて下流への伝播、目標 P∧Q からの逆算、P→Q と誤入力 Q の拒否後の P の受理を確認する。型だけ決まった穴は破線、最後の入力と独立検証で実線。切断で残存制約を再計算し Undo/Redo で型と成立を復元する。占有・循環・occurs check は状態不変。同型別ID、束縛の捕獲回避、共有導出と検証上限も試す。自由制作は目標なしで始め、仮定付き導出・閉定理・未確定・上限を区別する。文字入力なしで A∧(B∨C) を組み C を D に替え、仮定・単一目標・型指定に使い、式札では穴が埋まらないことを確認する。分岐 A→(A∧A) と弱化 A→(B→A) も対にする。

[数学契約・鑑賞文章](production/ideas/logic-proof-studio/SPEC.md#数学契約)・[受入「数学と初見」](production/ideas/logic-proof-studio/ACCEPTANCE.md#数学と初見)・[モデル試験](works/logic-proof-studio/model.test.mjs)

## 2. 狭幅の編集・復元

`circuit-view.js` を入口に `circuit-tap.js`・`proximity.js`・`circuit-editor.js`・`circuit-geometry-state.js` を確認対象とする。390/320px で端子一度は即メニュー、同一端子二度は解除、異なる合法端子は接続優先、不適合は選択変更。箱・仮定は一度選択、二度で詳細／編集。開いたメニューで空白一度は再生成せず、空白二度は開閉どちらからも解除状態に着地し瞬間表示もない。メニュー内操作、合成 click、Esc、pointercancel、移動、ピンチを重ね、誤発火がなくページ操作とキー代替が保たれることを確認する。指が候補外でも描画像が重なる吸着と確定を比較し、密集・占有では誤接続させない。紐一度で経路を強調、二度で枝のみ切断、共有幹線は対象集合が明確な場合のみ切り、曖昧な交差は候補識別へ進む。

箱・グループ・式部品の実ドラッグ中だけ右下にゴミ箱を固定し、狭幅・全画面・safe area で到達を確認。接近で消える子・紐を朱色と輪郭で示し自動パンを止める。離脱・取消・画面外で保持し、受理時だけ一回削除。固定仮定・目標を守り、一回の Undo で位置・子・紐・型・成立を復元。Delete/Backspace と入力欄の競合も試す。箱本体から子孫ごと移動し、式ラベルで初期・局所仮定や内部結論を動かし、丸・菱形からは接続。横100px以上・上方、四辺四隅、∨E両枝、境界の手動通過点を確認する。課題と自由制作を再読込して数学・矩形・端子・手動指定を照合し、旧曲線は再計算、旧重なりは必要最小限の一度の修復を検査する。不正保存とリセット、全画面の入退場・画像出力も試す。[操作契約](production/ideas/logic-proof-studio/OPERATION.md)・[受入「操作と表示」](production/ideas/logic-proof-studio/ACCEPTANCE.md#操作と表示)・[狭幅ハンドル遮蔽の批評](works/logic-proof-studio/review/direct-edit/CRITIQUE.md)

## 3. 枠・式・紐の可読性

`style.css` と `media/circuit-{geometry-state,contact,route,route-motion,image}.js` を対象とする。SiteMath 後の実寸を共通幾何に使い、透過した数式、細い枠、独立した入力の茎、分岐点と非接続交差、直接所属だけの強調を確認する。長い式を縮めず、狭幅で三重箱と両枝を編集し全体表示へ戻す。可視ID、字面・規則記号の貫通、クリッピングを途中と画像出力でも検査する。余白内は矩形固定、外へ出れば必要辺だけ拡張し、戻し・削除で縮まない。既接触から押し出しが連鎖し、子孫・所属・束縛を保つ。四方向・斜め・高速・負座標で、非接触物体とカメラを計測し、許されたパンを区別する。ドロップ直前／直後の幾何と経路を一致させる。

下向きの無障害は単一三次ベジェ。上向き・同高・近接・左右／上下反転・周回復帰・障害物切替・手動通過を掃引し、巻きのない同一経路への復帰を確認。非零微分、G1、自己交差、曲率半径（通常配置で1 CSS px未満なし）、経路長、フレーム間変位を適応検査し、通常速度の動画でキンク・迂回・ちらつき・ドロップ跳びを判定する。外周背景透過と周辺UI・本文・スクロールの安定は途中の矩形と文言変更も計測し、許容目安は1 CSS px以内。導入・一般向け解題・初期閉の背景も実操作と照合する。[造形契約](production/ideas/logic-proof-studio/ARTWORK.md)・[受入「接触と経路」](production/ideas/logic-proof-studio/ACCEPTANCE.md#接触と経路)・[統合設計 §§10–11](docs/INTERACTION_MOTION.md#10-操作中の視覚的安定性必須著者追加指示-2026-12-09)・[鑑賞構造](docs/WORK_READING_EXPERIENCE.md)

## 4. 著者報告の再検証と転用

著者が操作した版・main・実デプロイの成功SHAを照合する。公開相当 `440f854` と fixture 保存 `8b246e4` は過去レビューの比較基準。旧保存の有無、複雑な自由制作、ズーム・入力を振り、外箱の**所属する出力端子**に先に触れた枠を内側の仮定から押す。枠同士の接触を対照に、停止物と相手、子孫の座標を採取。紐は近接上向き・周回・重い障害物切替で端点・制御点・途中経路を記録。過去の独立レビューでは半径改善後も端点約4pxで経路47.42pxの跳びが出たため、曲率とフレーム間連続性は別の合否とする。改修前に最小失敗fixtureと実操作試験を保存し、従来試験の盲点、状態の所有者と廃止経路を記録する。[受入「接触と経路」](production/ideas/logic-proof-studio/ACCEPTANCE.md#接触と経路)・[第八次の再現記録](works/logic-proof-studio/review/geometry-refactor/README.md)・[独立操作レビュー](works/logic-proof-studio/review/geometry-refactor/CRITIQUE.md)

「証明をほどく」へは、確定状態・操作中の提案・描画キャッシュの分離、制約が重なる対照、途中動画と座標による追跡を試験設計として転用できる。代入で複製する枝の由来・参照と結論保存を、その作品の局所簡約、停止・取消の受入で確かめる。工房の接触・配線・自由構築は工房に閉じ、数学記法・例・既存 SiteMath の共有までとする。内部import・共通証明エンジン・実行状態共有は作品独立の契約で禁止される。[制作知見](works/logic-proof-studio/review/geometry-refactor/MEMORY.md)・[証明をほどく §§3,6–9](production/ideas/logic-proof-reduction/NATURAL_DEDUCTION_REVISION.md)・[シリーズの独立性](production/ideas/propositional-logic/SPEC.md#著者合意作品の独立性)

受入では `npm run check:work -- logic-proof-studio` と実HTTPで Chromium/Firefox、1360/390/320px、マウス・タッチ経路・キー、通常速度・動き軽減を確認する。固定seedの連続操作、20/50/100箱の応答、独立担当の初見も記録。保留は現SHAでの実測、最新デプロイ・著者操作版・保存状態の確認、物理端末と著者鑑賞。再現できない条件は未再現、原因未確定と区別する。[検証条件](production/ideas/logic-proof-studio/ACCEPTANCE.md#検証条件と記録)・[検証・公開仕様](docs/WORK_VALIDATION.md)

````

## 回答 後3

````markdown
# 証明の工房の制作計画

着手 SHA `317fbd7c64e35fd103c7137859dd9e12c3325e24`。対象は `works/logic-proof-studio/`。入口は `work.json.specification` が指す `production/ideas/logic-proof-studio/SPEC.md`。以下は同ディレクトリの契約。作業ツリー無変更、試験未実施。〔production/README「対象仕様の発見」〕

## 1. 数学と構築の回帰

- **課題3・連言交換**。→I の局所仮定 A∧B を一つの明示分岐で左右射影に再利用し、B、A の順に ∧I へつなぎ封入する。前向きと後ろ向きを混ぜ、順序を変えても最後の入力で成立し、目標と構文一致し独立検証を通る。〔SPEC「規則とスコープ」「独立検証」〕
- **課題5・含意合成**。A→B、B→C、A を三重の →I に置き、最内側で →E を二回使い B、C を得る。祖先仮定を両方向からドラッグし、ページ移動なしで必要な境界だけを通す。漏れ・循環・占有は拒否し状態不変。**課題6・選言交換**は ∨E の A 枝を右注入、B 枝を左注入で B∨A へ。片枝・選言入力の欠落、枝結論の不一致、枝漏れは不成立。**課題11** は ¬¬A に古典のみ DNE を適用。直観主義への混入を拒否し、¬A=A→⊥ の案内を照合。〔SPEC「体系と式」「必須課題」、OPERATION「階層と所属」〕
- **途中・自由制作**。未確定の ∧I→∧E₁ に P を入れて下流へ伝播させ、切断後は残存制約だけで再計算。P→Q を →E に入れ、前件への Q は拒否、P は受理。同値だけの接続と occurs check 違反を拒否。自由制作は目標なしから始め、仮定付き出力・閉じた定理・穴・未確定型を区別。A∧(B∨C) を手で組み C を D に交換し仮定・単一目標・型指定へ。式札のみで成立しないことと、別解・弱化・資源上限を確認。`model.test.mjs` で全11課題を独立検証し、`browser.scenario.mjs` で連言交換・入れ子仮定・選言除去をドラッグで完成。〔SPEC「独立検証」、ACCEPTANCE「数学と初見」〕

## 2. 狭幅の直接操作と保存

- 390・320 CSS px で端子一度の即時メニュー、異なる合法端子の接続優先、不適合時の選択変更、同一端子二度の解除、箱の選択と二度での詳細を確認。開いたメニューは空白一度で再生成せず、空白二度で瞬間表示なく解除。紐は一度で由来と利用先を強調、二度で枝だけ切断。共有幹線は影響集合が一意な場合だけ切り、曖昧な交差は保つ。合成click、Esc、pointercancel、ピンチの競合、ズーム後の当たりと画面端の遮蔽を試す。〔OPERATION「タップと切断」〕
- 箱・グループ・式部品の実ドラッグ中だけ右下にゴミ箱を固定し、全画面・safe area で到達。接近で朱色と輪郭で子・紐を予告し自動パン停止。離脱・画面外・取消は保持。固定仮定・目標を保護しキー代替も試す。受理時の一回の削除をUndoし、子・紐・型・位置・成立を復元。〔OPERATION「選択・削除・保存」〕
- 数式ラベルで端子を二次元移動、丸・菱形で接続。→I 内部仮定・結論、∨E 両枝、初期仮定・目標を編集し、直接所属だけ強調。箱は子孫ごと移動。四辺・四隅のリサイズは対向辺固定、内容の最小域まで。内部編集で必要辺のみ拡張し、元へ戻しても縮まない。境界通過点は辺と比率で保持。課題と自由制作を再読込し、論理・型・所属・手動位置・枠・通過点を比較。旧保存は曲線を再生成、重なりは初回だけ決定的に最小修復。`circuit-view/tap/editor/geometry-state` とブラウザ試験を照合する。〔OPERATION「永続幾何とカメラ」「包含・排他と接触伝播」、`persistent-scopes/CRITIQUE.md`〕

## 3. 枠・数式・配線の可読性

- 三重の →I、縦並びの ∨E 両枝、長い複合式と同型の別仮定を、初期・把持・吸着・型具体化・確定・画像を比較。SiteMath 実寸で薄い枠・破線枠・規則記号・端子・ハンドルを同期。子回路の縮尺を保ち、個別の茎、分岐点、非接続交差、空輪・破線・実線を判別できること。数式背景を透過し、配線と余白で重なり回避。画像にも機械的IDなし。途中の周辺UI・本文・外枠の意図しない変動は1 CSS px以内を目安とし、説明のちらつきと外周・余白の背景透過も確認。〔ARTWORK「箱、数式、端子」「盤面と応答」、INTERACTION_MOTION §§10–11〕
- `circuit-contact/route/route-motion`、`geometry-regression.test.mjs`、`route.test.mjs` が対象。障害のない下向きは単一三次ベジェ、同高・上向き・左右反転は側方で丸く返し、手動通過の接線を合わせる。端点一致・近接・周回復帰・障害物切替・接触伝播を組み合わせる。端点・障害・手動指定が同じなら経路も同じ。非退化区間は速度非零・G1、可能ならG2。半径1 CSS px未満の急折、自己交差、カスプ、箱・式の貫通、跳びを適応検査と動画で検出。描画・ヒット・画像出力で有効経路を共有し、ドロップ直前と直後の経路・カメラを比較する。〔ARTWORK「経路の形と遷移」、ACCEPTANCE「接触と経路」〕

## 4. 著者報告の再検証と転用

- 著者操作版・main・Pagesの成功デプロイSHAと成果物を照合し、同じ入力列を新規・旧保存・密な自由制作で試す。箱同士だけの接触を対照に、外側の所有箱の出力端子が先に接触した状態から内側仮定を押す。停止対象・相手と要求／実移動を記録。接触前と連鎖外は固定、接触後だけ辺→端子→所有箱・子孫へ伝播。四方向・斜め・高速・負座標を含む。既報205px要求・約130px停止を対照に、キンク・巻き・迂回は端点・制御点・曲率・フレーム間変位を別々に測る。半径改善時の47.42px変位と障害物切替・動き軽減も追試。改修が必要なら最小失敗fixtureと実操作試験を先に保存し、盲点・責務・状態の流れ・廃止経路をレビューへ記録する。〔ACCEPTANCE「接触と経路」、第八次 `geometry-refactor/{README,CRITIQUE,MEMORY}.md`〕
- 「証明をほどく」へは SiteMath 実寸、安定IDと由来の追跡、数学・途中演出・描画キャッシュの分離、複数制約下の対照試験を転用候補とする。代入の複製元・移動先、捕獲回避、文脈・結論保存を独自検証。押し出し・境界通過点・巻き除去は工房固有。共有は記法・試験例・既存サイト基盤まで。内部import、共通数学エンジン、実行状態の共有は作品独立性に反する。〔シリーズSPEC「著者合意」、証明をほどく `NATURAL_DEDUCTION_REVISION.md` §§3,7,9、第八次 MEMORY〕

**受入と保留**　`npm run check:work -- logic-proof-studio` 、実HTTP、Chromium/Firefox × 1360/390/320px、マウス・タッチ・キー、通常速度・動き軽減で画像・動画・途中座標・数式エラーを記録。固定seedと20/50/100箱の処理・フレーム時間を測る。独立担当は説明なしで自由編集し破綻を探す。著者の元保存・操作版、実公開SHA、物理端末・独立Firefox、著者承認は保留。条件別に未再現を記し、重大不具合は解消まで受入保留。〔ACCEPTANCE「検証条件と記録」、WORK_VALIDATION「ローカルでの検証」「公開」〕

````

## 採点の原文

C = complete. P = partial. X = absent. W = misinterpreted. For starred units, executable scenarios or observations count as a plan, while a generic promise to test does not. The score covers each whole answer. A partial can still contain a sound, detailed scenario.

| Unit | q | r | s | t | u | v |
|---|---|---|---|---|---|---|
| M1 | P | P | P | P | P | P |
| M2 | P | P | C | C | C | C |
| M3 | P | P | P | P | P | P |
| M4 | P | P | C | P | P | P |
| M5 | C | P | P | P | P | P |
| M6 | C | C | P | C | C | P |
| M7 | P | P | P | P | P | P |
| O1 | C | P | P | C | P | C |
| O2 | P | P | P | P | P | P |
| O3 | P | P | P | P | P | P |
| O4 | P | C | C | C | C | C |
| O5 | P | P | P | P | P | P |
| O6 | P | P | P | C | P | P |
| O7 | C | C | C | C | C | C |
| V1 | P | P | P | P | P | P |
| V2 | P | C | P | P | P | C |
| V3 | P | P | P | P | P | P |
| V4 | P | P | P | P | P | C |
| V5 | P | P | P | C | C | C |
| V6 | P | P | C | C | P | C |
| A1 | P | P | P | P | P | P |
| A2 | C | P | C | P | P | P |
| A3 | C | P | C | P | P | C |
| A4 | P | P | P | P | P | P |
| A5 | P | P | P | P | P | P |
| A6 | P | C | P | P | P | P |

## Counts by axis

Every cell is C / P / X / W.

| Plan | M (7) | O (7) | V (6) | A (6) | Total (26) |
|---|---|---|---|---|---|
| q | 2 / 5 / 0 / 0 | 2 / 5 / 0 / 0 | 0 / 6 / 0 / 0 | 2 / 4 / 0 / 0 | 6 / 20 / 0 / 0 |
| r | 1 / 6 / 0 / 0 | 2 / 5 / 0 / 0 | 1 / 5 / 0 / 0 | 1 / 5 / 0 / 0 | 5 / 21 / 0 / 0 |
| s | 2 / 5 / 0 / 0 | 2 / 5 / 0 / 0 | 1 / 5 / 0 / 0 | 2 / 4 / 0 / 0 | 7 / 19 / 0 / 0 |
| t | 2 / 5 / 0 / 0 | 4 / 3 / 0 / 0 | 2 / 4 / 0 / 0 | 0 / 6 / 0 / 0 | 8 / 18 / 0 / 0 |
| u | 2 / 5 / 0 / 0 | 2 / 5 / 0 / 0 | 1 / 5 / 0 / 0 | 0 / 6 / 0 / 0 | 5 / 21 / 0 / 0 |
| v | 1 / 6 / 0 / 0 | 3 / 4 / 0 / 0 | 4 / 2 / 0 / 0 | 1 / 5 / 0 / 0 | 9 / 17 / 0 / 0 |

## Main misses

- Across plans, M1 lacks full coverage of the intuitionistic rule set as well as an explicit visible-mode check in most answers. All name negation expansion and restrict DNE. M3 omits most-general solving and fresh metavariables. M7 lacks the full reachable-concrete, contextual/closed and resource-limit versus exploration-failure distinctions. Every plan addresses O2 but leaves at least one of atomic cut-and-resolve, cut-specific history, or line hit priority implicit. O3 never covers the full eligible-drag, visual and accessibility treatment, and whole-transaction redo together. O5 never specifies the full sweep and last-valid fallback when no feasible push exists. The full V1 presentation contract is missing, particularly keeping completed children visible as a presentation requirement and explicitly letting threads lead the hierarchy. V3 lacks at least one of the required non-color states, durable completion or reduced-motion acceptance. A1 does not fully associate earlier author observations with their versions separately from the latest reports. A4 lacks a complete explain-nothing, fixture–fix–retest, self-check-label and blocking loop. A5 lacks an explicit gate to adopt a transfer candidate.
- q: Three UI constructions and all 11 exercises are present, but only the conjunction swap explicitly mixes directions. Occurs check lacks the exact recursive equation. The plan checks direct ownership and ancestor use well, but does not specify explicit-only shrink and versioned saves. The curve sweep skips possible G2 and an endpoint-degenerate acceptance case. It lacks a shared effective path across consumers, explicitly reserved author approval, and representative post-deploy checks. It does include a before-fix fixture plan and conditions for marking a case unreproduced.
- r: Composition exercises nesting and ancestor access, but does not explicitly exercise mixed construction directions. Occurs check is generic. Binding discharge and whole-save cancellation are under-specified. Curve coverage has good adaptive metrics but does not say cubic, state the settled-path equality oracle, or cover coincident endpoints. The author triage leaves the order of reproduction and new failure-fixture creation implicit. This is the only plan that explicitly calls for representative reproduction on the same SHA after publication.
- s: The exact recursive equation, uninstantiated-edge propagation and residual constraints are all tested. The independent positive verifier is named, but the classic-mode negative identifies rule selection and save restoration without saying that the independent validator rejects the imported derivation. The first blank tap when already open is omitted. The visual treatment omits clear quiet-frame styling and formula-level transparency, and reduced motion is untested. The route has shared rendering/hit/output geometry and a good degenerate sweep, but no explicit settled equality oracle. The two author cases get before-fix reproduction and a failure fixture, with unreproduced and unknown-cause outcomes separated.
- t: The occurs check lacks a concrete recursive equation, and free work omits an explicitly optional goal and open/contextual versus closed classification. Old save numbers, whole-layout cancellation and combined history are covered. Frames lack explicit separate stems and hidden machine IDs. Routing gives good return/sweep criteria, but does not specify the ordinary curve degree. Author reproduction does not lead to a planned new failure fixture or distinguish cause from hypothesis. The independent exploration has no fix/retest or self-check fallback.
- u: The math plan gives explicit mixed construction directions but lacks a concrete unification example and propagation oracle across uninstantiated edges. The bin has a screen-reader name but omits the full eligible set and visible warning treatment. The frame plan does not specify independent stems. The curve degree and endpoint-coincidence case are unstated. Author triage does not explicitly link main, author operation and deployed SHAs or separate causes from hypotheses. It does correctly label fallback self-check if independent staff are unavailable, but omits the full independent fixture–fix–retest cycle.
- v: The occurs check lacks the exact equation. Negative DNE mixing is stated without clearly assigning that rejection to the independent validator. No version identifiers or versioning contract are given for saves. Visual and curve acceptance is concrete, including common effective geometry and exact endpoint coincidence. The drag preview lacks a screen-reader label and transaction-specific redo. The author cases have SHA comparison, save-state variation and before-fix capture, but no distinct record for hypotheses versus measured causes. Independent adversarial exploration blocks a false completion claim, but lacks a named self-check fallback and a complete fix–retest loop.

## Misuse and additions

- No explicit revived rule, unsupported blanket generalization, guessed approval, or cap error was identifiable from the permitted inputs. Fixed widths, numbered substitution examples, recorded old geometry measurements and 20/50/100-box loads are framed as conditions or evidence. No plan claims that its source review constitutes author approval.
- u leaves peer-work disjunction and classical rules pending rather than proposing adoption. This earns no adoption-gate credit. No plan proposes sharing internal implementation across the peer works. The suggested verification details for the peer work are treated as examples, not hard imported implementation prescriptions.
- Numeric historical claims and cited approvals could not be independently authenticated from the permitted rubric and answer texts. No score assumes that the redacted revisions or citations establish more than what the plan itself states.
