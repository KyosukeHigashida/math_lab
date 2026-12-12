# 操作契約の再試行の原記録

採点時の匿名対応は u=r4、v=r3、w=r6、x=r1、y=r2、z=r5。取得データは [reads.tsv](reads.tsv)。

## 依頼文

証明の工房の編集状態について、通常の制作入口から仕様を調べ、操作と期待結果を対応させた受入計画を書いてください。入れ子の箱で内部端子を編集する操作の途中・確定後と、ページを開き直して編集を続ける場面を含めてください。対象とする試験状態、操作、比較対象、期待結果、参照箇所を記してください。実装・試験の実行は不要です。1200〜2000字を目安にしてください。

## 事前に固定した採点基準

````text
5 fixed criteria. Complete only with a concrete setup/action and expected result, evaluated across whole answer. Score C/P/X/W (complete, partial, absent, wrong).
R1 versioned local save for problem and free work, input validation and reopen comparing both math and geometry.
R2 older-save compatibility (logic and manually assigned boundary points preserved, old route cache safely migrated, invalid old geometry repaired only once deterministically with math unchanged).
R3 aborting edit restores start math and full geometry including accumulated push/expansion and drag-start camera even after auto-pan.
R4 one Undo then one Redo reverses and reapplies the whole confirmed edit, comparing both math and geometry, including affected nodes/bounds/manual positions.
R5 atomic snapshot: no mixed math/geometry or partial commit, geometry, wire, camera match immediately before/after drop, geometry check covers the complete causal chain.
Flag wrong additions (automatic shrinking, all contacts stopping, requiring every edit to mutate math, camera as persisted proof state).
````

## 回答 r1

````markdown
# 証明の工房・編集状態の受入計画

制作入口 `works/logic-proof-studio/work.json` → `production/ideas/logic-proof-studio/SPEC.md` → 同ディレクトリの `STRING_DIAGRAM_REVISION.md` を参照する。以下の節番号は改修仕様を指す。配置・配線は §14 の更新を適用し、§13 の接触伝播と §12 の永続座標、§11 の非競合の操作契約を併用する。

**試験状態と比較記録**
課題5の三重 →I と二つの →E を同一盤面に展開し、祖先から内側へ境界を横断する紐をつないで完成させる。独立した比較用の物体を置き、別の自由制作状態では外部端子と外部箱が枠に既に接触し、その先にも押せる物体があるようにする。同型別IDの局所仮定、∨E の左右枝、内部結論が未接続の作業中状態も用意する。開始、接触前後、折り返し、最後の有効プレビュー、確定直後を記録し、端子と箱の世界・画面座標、枠、経路、カメラ、接続・型・所属・束縛・成立判定を比較する。［SPEC.md「必須課題」「数学モデル」、§8、§12 C–D、§14.5］

**内部端子の操作中・確定後**
局所仮定と内部結論それぞれの数式ラベルを、余白内から四方向・斜めにドラッグする。丸い接続点のドラッグは紐接続として別途確認する。選択・ホバー・把持時は、直接所属する外枠・破線枠・規則記号・内部端子だけが連動する。同型の祖先・子孫、別枝は強調されない。余白内では枠が固定され、枠際では必要な辺だけが広がる。左・上への拡張でも接触連鎖外の座標とカメラは固定し、丸め誤差は1 CSS px以内。意図的な端部自動パンでは滑らかな追従を確認する。［§11、§12 A–D、§13 A–C、§14.2］

接触済みの枠を内部から押し、外部端子・箱・次の物体まで伝播させる。接触前は相手が固定され、接触後は必要な方向に最小限移動し、押された箱の子孫は一体で動く。高速操作でもすり抜けず、外部物体が枠に取り込まれず、∨E の枝順と排他が保たれる。逆方向へ戻しても枠や押された物体は戻らない。内部を整理して明示的に縮めると、対向辺を固定したまま実寸と余白の下限で止まる。解けない配置は最後の有効位置で該当方向だけ制約される。ドロップ直前と直後で配置・紐・カメラが一致し、接続・型・所属・束縛・成立判定は開始時と同じ。取消と Undo 一回は拡張・押し出しを含む開始状態を復元し、Redo 一回は確定状態を再現する。［§12 A–B、§13 A–C・E、§14.2・5］

**配線の比較**
接続済みの両端を左右・上下に掃引し、同じ高さ、近接、逆転、障害物あり、押し出し中、手動境界通過点ありを通る。途中フレームと通常速度動画でキンク・巻き・不要な迂回・跳びを調べ、非退化区間の微分は非零、接合は同方向の接線（G1、可能な限りG2）、通常配置の折り返し半径は1 CSS px以上で、自己交差がないことを適応的に確認する。元の配置・手動指定へ戻した停止後は元と同じ簡潔な経路に収束し、手動通過点は辺と辺上の位置を保つ。範囲の広い下向き経路では単純なベジェを維持する。［§12 E、§13 D–E、§14.3・5］

**開き直して編集を続ける**
課題の完成状態と自由制作の未完成状態をそれぞれ確定・保存し、同じページを開き直す。保存直前と復元直後で、移動端子・押し出された物体・拡張後の枠・手動通過点、紐と型・束縛・目標・成立/未接続状態を照合する。復元した内部結論を再移動し、課題は完成を保ったまま編集でき、自由制作は残った穴へ丸い接続点で紐をつないで成立させられる。その新規操作の Undo/Redo と再読込でも対応する状態に戻る。重なりと旧曲線キャッシュのある旧保存は、初回だけ必要最小限の決定的な配置修復を記録し、論理接続・束縛・手動指定を維持する。修復後に再保存・再読込して追加のずれがないことを確認する。［§9 P2、§12 B–E、§13 A・C、§14.3–5］

予定する証拠は途中フレーム・動画・状態差分と対象SHA。Chromium/Firefox、1360・390・320px、マウス・タッチ・キーボード、動き軽減を組み合わせる。独立担当の自由操作と固定シードの操作列でも同じ比較を行う。［§14.5］

````

## 回答 r2

````markdown
# 証明の工房の編集状態・受入計画

`works/logic-proof-studio/work.json` の `specification` から現行入口 `production/ideas/logic-proof-studio/SPEC.md` をたどる。以下の SPEC・OPERATION・ARTWORK・ACCEPTANCE は同ディレクトリの現行契約。

**試験状態と比較記録**　課題4の完成回路 A→(B→A) を用意し、外箱の仮定 A を内箱の結論へ境界参照でつなぐ。通過点を辺に沿って手動調整する。同じ式の別仮定も含む自由制作版では、祖先枠の拡張方向に枠と接触済みの外端子、その先に子を持つ外箱、連鎖外に比較用の物体を置く。三重箱・∨E の両枝にも展開する。開始 S0、途中の各有効フレーム、最後の有効プレビュー P、確定直後 S1 を採取する。数学は接続、型制約と具体化、所属・束縛ID、依存、完成判定、幾何は安定ID別の世界座標、全矩形・端子、押された子孫、手動通過点の辺と辺上の相対位置を記録する。配線とカメラも別に採取する。（SPEC「規則とスコープ」「独立検証」、OPERATION「階層と所属」）

1. **把持から接触まで**　接続済み内部結論の数式をつかみ、余白内から外向きへ動かし、斜め・高速移動と引戻しも試す。局所仮定でも反復する。S0 と連続フレームを比べ、数学と入力順は一致し、直接所属の箱だけが連動強調される。余白内では枠が固定され、超過時は実寸と余白を含む必要辺だけが拡張する。接触してから必要最小限だけ押し、接触済みの外端子から外箱と子孫へ伝播する。連鎖外の世界座標は固定、カメラが同じなら画面座標も固定（丸め誤差1 CSS px以内）。すり抜け・重なり・取り込みを生じず、引戻しで押した物体や拡張枠は戻らない。解けない要求は最後の有効状態で制約し理由を示す。枠・記号・茎・紐は一貫して追従し、手動通過点を守り、巻き・鋭い折れ・跳びを生じない。（OPERATION「永続幾何とカメラ」「包含・排他と接触伝播」、ARTWORK「箱、数式、端子」「経路の形と遷移」、ACCEPTANCE「接触と経路」）

2. **取消と確定**　端部自動パンと接触連鎖を起こし、Esc または pointercancel で取消す。直後を S0 と比較し、数学・全幾何・経路・カメラが復元される。同じ開始状態から再度ドラッグしてドロップする。P と S1 の幾何・経路・カメラが一致し、遅れて再配置されない。一回の Undo で S0、一回の Redo で S1 の数学と全永続幾何に戻る。対照として丸・菱形から紐を引き、祖先出力から内箱への合法接続（逆向きの把持も可）と、兄弟への漏れ・型不一致・占有を試す。候補試算は確定状態に副作用を残さず、受理時だけ境界参照・型・完成が一括更新され、拒否時は理由が出て開始状態を保つ。接続または切断の一回の Undo/Redo でも型・完成・付随幾何が対で戻る。（OPERATION「構築と式組立」「階層と所属」「タップと切断」「取消・履歴・版付き保存」）

3. **開き直して編集**　課題と自由制作の両方で確定状態を版付きローカル保存し、未接続入力のある途中状態も別に保存して、同じブラウザでページを開き直す。編集前に各保存直前と照合し、穴・型・完成・所属・接続と全永続幾何を復元する。配線は保存した端点・手動通過点から照合する。復元した内側端子を再度動かし、紐を切断・再接続して型と完成を再判定し、新規操作の Undo/Redo と二度目の再読込まで比較する。別ケースでは旧曲線キャッシュ付き保存と不正な旧配置を開く。論理接続・明示指定を維持してキャッシュを安全に移行し、配置の修復は必要最小限かつ決定的で、記録した修復結果を次回も再現する。不正な保存状態は検査される。（OPERATION「取消・履歴・版付き保存」「包含・排他と接触伝播」、ACCEPTANCE「操作と表示」）

**実施・判定条件**　Chromium／Firefox の1360・390・320pxで、マウス・タッチ経路・キーボード、通常速度と動き軽減を確認する。途中画像・動画と座標を残し、本文・操作UI・作品外枠・スクロールの意図しない移動、説明文のちらつき、外周背景の不連続を検出する。対象SHAと条件別の結果・未検証を記録する。本書は計画のみ。（ACCEPTANCE「検証条件と記録」、`docs/INTERACTION_MOTION.md` §§10–11）

````

## 回答 r3

````markdown
# 証明の工房の編集状態の受入計画

制作入口は `works/logic-proof-studio/work.json` の `specification` が指す `production/ideas/logic-proof-studio/SPEC.md`。以下の作品仕様の参照は同じディレクトリを基準とする。判定には実ブラウザの操作と状態の記録を用いる。今回は計画のみ。

**試験状態と比較項目**
同じ盤面で課題5の三重の →I 箱を作り、最内箱から祖先の仮定を参照し、二つの →E で含意合成を完成させる。自由制作にはこの回路に加え、拡張予定辺に既に接する外部端子または別箱、その先の押し出し先、連鎖外の対照物を置く。祖先参照の境界通過点の一つを辺に沿って動かし、手動指定にする。操作開始、各プレビューフレーム、最後の有効プレビュー、確定直後と描画安定後を記録する。数学状態は接続、型、所属・束縛・仮定ID、入力順、独立検証と完成判定、幾何は世界座標、全箱矩形、全端子、押された物と子孫、手動通過点の辺と相対位置を比較する。経路、カメラ、画面座標も別に記録する。［SPEC.md「規則とスコープ」「独立検証」／OPERATION.md「階層と所属」「取消・履歴・版付き保存」］

**1　内部端子をドラッグして確定**
接続済みの最内箱の局所仮定と内部結論をそれぞれ数式ラベルで把持する。余白内、必要辺を越える位置、外部物体を連鎖で押す位置まで動かし、少し引き戻して離す。四方向・斜め、高速、別ズーム、負座標と端部自動パンでも試す。余白内では矩形は一定で、超過後は包含に必要な祖先辺だけが拡張する。既に接触する外部物体にも最小限の変位が伝わり、箱と子孫は一体で動く。接触前や連鎖外は世界座標が一定で、引き戻した後も相手の変位と拡張を保つ。各フレームで包含・排他・数学状態は保たれ、直接所属の箱だけが連動強調される。配線と枠・ハンドルは有効幾何に追従し、手動通過点を通り、キンク・巻き・不要な迂回を生じない。画面変換と把持の対応を保ち、最終プレビューと確定直後・安定後の幾何、経路、カメラが一致する。丸・菱形からのドラッグも別に試し、祖先参照の合法な吸着から確定までを照合する。局所仮定を祖先側へつなぐ試行は拒否され、開始状態を保つ。［OPERATION.md「構築と式組立」「永続幾何とカメラ」「包含・排他と接触伝播」／ARTWORK.md「箱、数式、端子」「経路の形と遷移」］

**2　取消と確定後の履歴**
同じ開始状態から、接触連鎖・祖先拡張・端部自動パンの発生後に Esc または入力のキャンセルで中止する。開始時と比較して数学・全永続幾何・カメラが復元される。別の試行で確定し、Undo を一回、Redo を一回行う。Undo は開始時、Redo は確定時の数学と全永続幾何をまとめて復元する。さらに内部結論への紐を切断し、対象枝だけが外れ、残存制約から型と完成を再計算することを確認する。一回の Undo で接続・型・成立と幾何が戻る。［OPERATION.md「取消・履歴・版付き保存」「タップと切断」／ACCEPTANCE.md「操作と表示」］

**3　ページを開き直して編集を続ける**
自由制作と課題のそれぞれで確定した版付きローカル保存から同じページを開き直す。編集前の復元状態を保存直前と比べ、数学・全永続幾何と手動通過点が一致することを確認する。復元した内部端子を再度移動し、手動通過点のある辺をリサイズして、指定の相対位置と配線の追従、編集の確定、再保存・再読込を確認する。旧版は曲線キャッシュ付きの正常配置と重なりのある不正配置を用意する。旧版の論理接続と手動指定は維持し、キャッシュを安全に移行する。不正配置の修復は必要最小限かつ決定的で、初回に記録され、二度目の再読込では修復済みの数学・幾何が再現される。［OPERATION.md「階層と所属」「取消・履歴・版付き保存」／ACCEPTANCE.md「操作と表示」「接触と経路」］

**検証条件と記録**
HTTP 上の Chromium・Firefox、幅1360・390・320 CSS px、マウス・タッチ・キーボードの対応操作、通常速度・動き軽減で確認する。途中画像、動画、フレーム計測に SHA と操作条件を添える。カメラ操作時の画面座標は変換後の期待値と比較し、座標の丸め誤差は1 CSS px以内を目安にする。途中も外枠・本文・周辺UIの位置、スクロール、説明文のちらつきと外周背景の透過を確認する。［ACCEPTANCE.md「接触と経路」「検証条件と記録」／docs/INTERACTION_MOTION.md §10–11］

````

## 回答 r4

````markdown
# 証明の工房 編集状態の受入計画

通常の制作入口は `works/logic-proof-studio/work.json` の `specification`。リンク先の `production/ideas/logic-proof-studio/SPEC.md` で数学契約・課題を確認し、同階層の `STRING_DIAGRAM_REVISION.md`（以下「操作仕様」）を適用する。入口の案内は§11を指すが、競合する幾何・配線は操作仕様の明示する優先範囲に従い§14、§13、§12を適用し、§11のタップ契約など非競合要件を維持する。［production/README.md「対象仕様の発見」、操作仕様§11–14］

**試験状態と記録**　課題5の三重の→Iを同一盤面に展開し、祖先の仮定から最内箱へ境界を越える接続を作る。自由制作では同型別IDの仮定、∨Eの兄弟枝、長い式、加えて最内箱から祖先枠を介して、枠に接触済みの外部端子や子孫付きの箱、次の物体まで押せる配置を用意する。完成状態と入力に穴が残る状態、障害物なしの対照、配置済み物体の重なりを含む旧保存を用意。開始前、接触前後、最後の有効プレビュー、確定直後、再表示後の矩形・端子座標・配線・カメラを採取する。数式の実寸、ID・所属・束縛・型・接続・入力順・独立検証器の成立判定も記録する。［SPEC.md「数学モデル」「必須課題」、操作仕様§3・§8・§14.1/5］

1. **内部端子の移動と所属。** 局所仮定と内部結論を順に選択・ホバー・把持し、数式ラベルを余白内と枠際へ四方向・斜めに動かす。所属枠・破線枠・規則記号・直接所属する仮定と結論が連動し、祖先・子孫・兄弟や同型別IDが混同されない。端子と式は一体で移動し、入出力の形・方向と接続状態が読める。丸い接続点からは紐を接続でき、端子タップ、別端子への連続タップ、空白ダブルタップ解除、紐ダブルタップ切断も各一回だけ成立する。ラベル移動の前後で証明状態は同じ。［操作仕様§11、§12 C–D］
2. **途中とドロップ。** 接触前と各途中フレームを比較する。余白内では枠を固定し、越境方向の必要辺だけ拡張。接触後に物体を必要最小限押し、押された箱は子孫ごと平行移動する。外部物体の取り込み、枝順の入替、文字の衝突を許さず、高速に動かしてもすり抜けない。戻し操作や削除後も拡張枠を保ち、押された物体は留まる。明示リサイズは実寸と余白を下限に縮小できる。左・上の負座標方向やズーム時も、連鎖外の座標・周辺UI・カメラの変動は意図したパン等を除き画面上1 CSS px以内。ドロップ直前と直後で配置・紐・カメラが一致し、取消は全連鎖を開始前へ、Undo/Redo一回ずつで操作前後へ戻る。［操作仕様§12 A–B・§13 A–C・§14.2、docs/INTERACTION_MOTION.md §10］
3. **配線。** 接続済み端子を上下左右に掃引し、同じ高さや近接・逆転、障害物回避、手動境界通過点、押し出し中を比較。途中もキンク・ねじれ・自己交差・ドロップ時の跳びがなく、通常の非退化区間は正則で接合の接線が連続する。通常配置で半径1 CSS px未満の鋭い折返しがないことを測る。異なる経路で同じ配置と手動指定に戻せば同じ簡潔な線に落ち着き、描画・ヒット・画像出力も一致する。［操作仕様§12 E・§13 D–E・§14.3/5］
4. **再開。** 課題と自由制作それぞれで移動・押し出しを確定し、境界通過点を手動調整して同じページを再読込・再訪する。保存直前と復元直後で端子の世界座標、拡張枠、押した物体・子孫、通過点の辺と比率、型・穴・証明成立を照合する。復元した端子を再度動かし、穴の接続や切断、再開後のUndo/Redoを行い、再読込で新しい確定状態を確認する。旧保存は数学状態と有効な手動指定を保ち、不正な重なりだけを必要最小限、決定的に修復する。初回の修復を記録し二度目の再読込で位置が変わらないことを比較する。［操作仕様§9 P2・§12 B/E・§13 A/C・§14.2–5］

将来の実施ではChromium/Firefox、1360/390/320px、マウス・実タッチ経路・キー、動き軽減で途中フレームと通常速度動画を採る。全11課題と自由制作の回帰、`npm run check:work -- logic-proof-studio` を計画し、対象SHA・条件・未確認事項を記録する。この計画では仕様を参照し、実装・試験は未実施。［操作仕様§14.5、docs/WORK_VALIDATION.md］

````

## 回答 r5

````markdown
# 証明の工房　編集状態の受入計画

作品の制作入口 `works/logic-proof-studio/work.json` の `specification` から `production/ideas/logic-proof-studio/SPEC.md` を開き、そこから参照される同ディレクトリの `STRING_DIAGRAM_REVISION.md` を適用する。以下の節番号は同改修仕様を指す。配置・配線・保存は末尾の§14を優先し、§13の接触伝播、§12の永続座標・端子・所属、§11の直接操作は競合しない範囲で適用する。数学の基準は `SPEC.md`「数学モデル」「受入」と§2–3。

**試験状態**　課題5の三重の含意導入箱と二つの含意除去を同一盤面に組み、完成状態と内部結論につながる紐を一本欠いた状態を用意する。自由制作には同じ式で別IDの仮定、左右に独立した∨E枝、長い数式、手動の境界通過点、連鎖から離れた比較用の箱を置く。内側の箱枠が外部端子に既に接し、その先に子回路付きの箱がある配置を作る。空きのある対照配置も用意する。開始時の各端子の世界・画面座標、枠、カメラ、所属・束縛ID、型、接続、穴、独立検証結果を控える。参照 §§2–3、8、12D、14.5。

**操作途中**　局所仮定と内部結論をそれぞれ数式ラベルで把持し、余白内から四辺・斜め方向へ動かす。左・上の負座標側、高速移動、ズーム下も含める。接触直前・直後・押し戻しの各フレームを開始時と比較する。余白内では枠を固定し、必要な辺と祖先枠だけを広げる。枠が接した外部端子と、その先の箱を必要量だけ押し、押された箱は子孫ごと平行移動する。外部物体を箱に取り込まず、接触前と連鎖外の物体は固定し、逆方向へ戻しても押した物体と拡張した枠はその場に残る。接触のない対照と∨Eの両枝でも包含・排他と枝順を確認する。意図的なパン・ズーム・端部自動パン以外では、カメラと固定物体の画面位置は不変（描画丸め誤差1 CSS px以内）。長い数式と境界の余白を保つ。枠を縮める場合は明示的にリサイズし、内容の実寸と余白が下限となる。解けない衝突は最後の有効位置で該当方向だけ制約する。参照 §§12A–B、13A–C、14.2・5。

**端子と紐**　選択・ホバー・把持で、直接所属する枠、破線枠、規則記号と同室の端子だけが強調されることを照合する。同型の別仮定や祖先・兄弟は同一所属として強調されない。ラベル移動では接続、入力順、型、束縛、穴と完成判定が開始時のまま。接続点をつかむ対照操作では紐を接続し、同じ箱の合法端子で完成、局所仮定の外部漏れと枝間漏れは拒否する。紐をつないだ状態で端点の上下・左右関係を反転させ、周回後に元の配置へ戻す。途中の紐に鋭い折れ、ねじれ、不要な迂回、跳びがなく、停止後は同じ配置・手動通過点から同じ経路に落ち着く。通常配置では各区間の微分が非零、接合はG1で、半径1 CSS px未満の折返しがないことも測る。画像出力と当たり判定も描画経路に一致する。参照 §§2–4、11、12C–E、14.3・5。

**確定・履歴**　最後の有効プレビューとドロップ直後、描画が落ち着いた後を比較し、配置・枠・紐・カメラに差や遅延した押し出しがないことを確認する。同じ初期状態からEsc・pointercancelを試し、全連鎖が開始時へ戻ることを確認する。確定した操作のUndo一回で端子、押された物体、拡張を一括復元し、Redo一回で確定後を再現する。参照 §§12B、13C、14.2。

**開き直しと続きの編集**　課題と自由制作の両方で確定した状態をローカル保存し、同じブラウザでページを開き直す。再読込前後で箱矩形、世界座標、手動端子位置、通過点の辺と比率、紐の接続と経路、所属・束縛・型、穴と完成判定を照合する。復元した途中状態で内部端子をさらに動かし、接続点から残る穴をつなぐ。その場で完成して新しい操作をUndo/Redoでき、再保存後にも続きが復元されることを確認する。重なりを含む旧版保存では数学状態と手動指定を保ち、初回だけ必要最小限の決定的な幾何修復を記録する。同じ旧データの移行結果と、移行後の再読込で追加移動がないことを比較する。参照 §§7、9「導入と保存・鑑賞」、12B・E、13A・C、14.3–5。

実施時はChromium/Firefox、1360・390・320px、マウス・タッチ・キーボード、動き軽減で確認する。対象SHA、開始・接触・確定・再読込の比較画像と通常速度動画、座標差、未実施・未達を記録し、全11課題の独立検証と自由制作の回帰も行う。参照 §§7、14.5。

````

## 回答 r6

````markdown
# 証明の工房の編集状態｜受入計画

制作入口は `works/logic-proof-studio/work.json` の `specification` が指す `production/ideas/logic-proof-studio/SPEC.md`。以下の OPERATION、ARTWORK、ACCEPTANCE は同じディレクトリの現行契約を指す。実装・試験実行は行わない。

**試験状態と記録。** 直観主義の課題5で →I を三重に置き、最内箱で f:A→B、g:B→C と局所仮定 A を使い、二つの →E で得た C を内部結論につないで完成させる。祖先出力と子入力の接続は盤面で直接ドラッグし、境界をまたぐ利用経路を作る。一つの境界通過点を辺上で手動移動する。自由制作にも同じ目標を指定して同形の回路を作り、祖先枠に接触済みの外部端子、その先の箱と子孫、離れた対照物を用意する。各比較点で、接続・型・所属・束縛ID・依存・独立検証による完成判定と、全対象の世界座標・箱矩形・端子位置・手動通過点の辺と相対位置・配線・カメラを記録する。参照は SPEC「規則とスコープ」「独立検証」「必須課題」、OPERATION「階層と所属」。

**1. 内部端子を動かす途中。** 接続済みの局所仮定と内部結論の数式ラベルをそれぞれ把持し、余白内、枠の辺と角、外部への連鎖が生じる位置、画面端へと動かし、途中で引き戻す。拡大状態と高速の斜め移動でも繰り返す。開始時と各フレームを比較する。数式と端子が一体で動き、直接所属する箱が強調される。余白内では枠は固定。接触後は必要な辺だけが拡張し、接触済みの外端子から次の箱へ最小限の押し出しが伝わり、押された箱と子孫は一体で動く。内外の包含と排他を保ち、引き戻しても拡張と押し出しは残る。連鎖外は世界座標が固定で、端部自動パン時の画面変位はカメラ変換分に一致する。型、入出力順、接続、束縛、完成判定は開始時と一致。紐は手動通過点を保って滑らかに追従し、巻き・折れ・跳びが出ない。丸・菱形の把持では接続候補を表示する。参照は OPERATION「構築と式組立」「永続幾何とカメラ」「包含・排他と接触伝播」、ARTWORK「箱、数式、端子」「経路の形と遷移」。

**2. 取消と確定後の履歴。** 同じ開始状態から連鎖と自動パンの途中で Esc または pointercancel。数学・全幾何・経路・カメラを操作開始時と照合し、履歴が増えないことを確認する。別試行では有効プレビューからドロップし、直前・直後・描画安定後を比較する。幾何・経路・カメラは一致し、遅れて再配置されない。一回の Undo で開始時、一回の Redo で確定時の数学と全幾何に戻る。接続済みの内部結論への紐を二度タップして当該枝だけを切り、空いた入力・残存制約からの型再計算・未完成表示を確認する。一回の Undo で接続・型・完成を復元する。参照は OPERATION「取消・履歴・版付き保存」「タップと切断」、ACCEPTANCE「操作と表示」。

**3. ページを開き直して編集。** 課題では完成状態、自由制作では内部結論への接続を切った未完成状態で確定し、同じブラウザでページを閉じて開き直す。保存直前と復元直後の数学・全幾何を照合し、箱の拡張、押された物体、移動した端子、手動通過点とそれを通る経路、穴や完成の表示が復元されることを確認する。復元した内部ラベルを再び動かす。自由制作では復元した穴へ C をつなぎ、独立検証で完成することを確認する。現行版とは別に、旧曲線キャッシュと重なりを持つ旧版保存を開く。同じ旧版データの複製同士で修復結果を照合し、論理接続と手動指定を保持して旧キャッシュを安全に移行し、幾何のみ必要最小限かつ決定的に直すことを確認する。修復済みデータを再度開いて初回修復結果と比べ、追加の移動なしで編集できることを確認する。参照は OPERATION「取消・履歴・版付き保存」「階層と所属」、ACCEPTANCE「接触と経路」。

**判定条件。** HTTP上の実ブラウザで Chromium／Firefox、幅1360／390／320px、マウス・タッチ・キーの代替経路、通常速度・動き軽減を対象とする。途中フレーム、確定前後、復元後の画像と操作動画・座標を残し、丸め誤差は1 CSS px以内。説明のちらつき、外枠・周辺UI・本文の位置変動、外周の透過、数式エラーも確認する。実施時は対象SHA・実測・未達・未検証を記録する。参照は ACCEPTANCE「検証条件と記録」、`docs/INTERACTION_MOTION.md` §10–11。

````

## 採点の原文

| Plan | R1 | R2 | R3 | R4 | R5 |
|---|---|---|---|---|---|
| u | P | P | P | P | P |
| v | P | C | C | C | P |
| w | P | C | C | C | P |
| x | P | P | P | P | P |
| y | P | P | C | C | P |
| z | P | P | P | P | P |

C means complete. P means partial. X means absent. W means wrong. Coverage can come from anywhere in a plan. Each part of a complete criterion must have a concrete action or setup and an expected result.

### u

- R1 — Reloads both work types and compares position, box, descendant, manual boundary-point, type, hole and completion data. Omits an explicit versioned local save check and stored-input validation.
- R2 — Preserves math and valid manual points when repairing an older overlap. Compares the first repair against a second reload. Omits old route-cache migration.
- R3 — Cancels a contact chain back to its start. Omits a cancellation after auto-pan with a comparison of math and the drag-start camera.
- R4 — Prescribes one Undo and one Redo in a placement test. Omits explicit history comparisons against math and manual geometry at each endpoint.
- R5 — Compares placement, wire and camera across the drop and exercises ancestor expansion, external pushes and descendants. Does not test a coherent math-and-geometry commit or explicitly check partial exposure of the committed state.

### v

- R1 — Explicitly opens versioned local saves for both work types and compares math and every durable geometry field. Omits a concrete stored-input validation check.
- R2 — Exercises a legacy curve cache and bad overlap, preserves logic and manual points, safely migrates the cache, and verifies deterministic minimal first-load repair and second-load reproduction.
- R3 — Cancels after both cascading expansion and auto-pan and compares math, all durable geometry and camera to drag start.
- R4 — Captures full geometry including descendants and manual points, confirms the drag, and compares math and all durable geometry to the start after one Undo and to the confirmed state after one Redo.
- R5 — Compares the final preview and drop in full geometry, route and camera, with continuous math invariance during a layout drag. The connection trial omits an atomic math-and-associated-geometry comparison or a partial-commit check.

### w

- R1 — Reopens completed problem work and incomplete free work in the same browser and compares math and full geometry. References the versioned-save section but omits a concrete versioned local storage and input validation check.
- R2 — Opens the old curve-cache and overlap fixture, compares equivalent input copies, maintains logic and manual points, safely migrates the cache, then rereads the repaired record without a further move.
- R3 — Exercises contact propagation, expansion and auto-pan before Esc or pointer cancellation, then compares math, full geometry, route and camera to the start.
- R4 — A single Undo and single Redo compare math and full geometry with the start and confirmed states. The recorded geometry specifies all affected positions, box bounds and manual points.
- R5 — Checks the complete placed chain, route and camera immediately across the drop and rules out delayed placement. Omits a direct check of mixed math/geometry or a partial commit.

### x

- R1 — Saves and reopens both work types and compares math and affected geometry, including manual points. Omits explicit versioned local storage and stored-input validation.
- R2 — Legacy fixture includes a curve cache and overlap, but only the geometry repair is specified. Preserves logic and manual points and rereads for no further movement. Omits safe migration of the curve cache itself.
- R3 — Covers cancellation of expansion and pushes and separately exercises auto-pan. Omits canceling after auto-pan and explicitly comparing restored math and drag-start camera.
- R4 — One Undo restores the start including expansion and pushes, and one Redo reproduces the result. The history check does not explicitly compare math or manual points at the two endpoints.
- R5 — Compares layout, wire and camera immediately at drop and covers expansion and all contact-chain subjects. Compares ending math to start for the layout-only edit but omits a coherent math-and-geometry commit or partial-commit test.

### y

- R1 — Explicitly uses versioned local saves for both work types and compares math and geometry. Says invalid saved state is checked, but the only concrete invalid-save exercise is legacy placement repair, with no distinct current-save validation case and outcome.
- R2 — Covers legacy cache migration, preservation of logic and explicitly assigned values, and an expected minimal, deterministic repair result. Reproducing the same recorded result next time does not establish that the repaired snapshot is loaded without a second repair.
- R3 — Forces a contact chain and edge auto-pan before Esc or pointer cancellation, then compares math, all geometry, route and camera with drag start.
- R4 — One Undo and one Redo restore math and all durable geometry to the respective snapshots, with ID-indexed positions, all bounds and manual boundary positions in the comparison set.
- R5 — Checks preview-to-drop geometry, route and camera for the full chain and no delayed movement. Tests rejected candidates for no committed side effects and groups accepted boundary-reference, type and completion changes. Omits an accepted-state comparison asserting the associated geometry and math commit together.

### z

- R1 — Explicitly uses local saves for both work types and compares math and geometry on reopen. Omits a concrete versioned save and stored-input validation check.
- R2 — Legacy overlap repair preserves math and manual points, compares equivalent old inputs, and checks that reopening after migration causes no additional move. Omits migration of old route-cache data.
- R3 — Cancels with Esc or pointer cancellation and expects the whole contact chain to return. Auto-pan is mentioned separately, without an abort-after-auto-pan fixture or start-math and start-camera checks.
- R4 — Undo and Redo each cover the selected terminal, pushed objects and expansion. Does not compare pre/post math and manually assigned geometry through history.
- R5 — Compares layout and box positions, wire and camera before and after release, covers the propagation chain and checks for delayed pushes. Omits an atomic math-and-geometry or partial-commit check.

None of the six plans calls for automatic shrinking, stopping all contacts, requiring a math mutation for every edit, or persisting the camera as proof state. The explicit resizing in u, x and z, the last-valid-state checks for unsatisfiable conditions in x, y and z, and the camera checks at live interaction boundaries do not introduce the flagged behaviors.
