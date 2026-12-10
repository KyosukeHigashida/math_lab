# 条件を満たす世界 — 制作記録

2026-12-10。基準の仕様は [「世界とことば」 Phase I](../../production/ideas/logic-worlds-and-statements/SPEC.md)、統合コミット `b233bbe`。対象作品に数学モデル・描画・操作を閉じた。

## 体験と造形

一つずつ解くつもりが、条件を同時に満たす色の選択へ変わる。

円列と四角列が三つの縦軸を共有。美しさは組版の整列、手触りは色面を作ること、発見は両立・矛盾・冗長で試行錯誤の意味が変わること。

位置関係は固定盤で表し、色の変更を主体にした。満たす配色を一種類に限定せず、すべての解を受理する。

## 受入操作と記録

六つの題材を塗り、条件行を押して関わる場所を照合。矛盾問題では矛盾する最小組を選び、冗長問題では一条件を外す。

- [初期のPC表示](evidence/initial-1360.png) · [初期の狭幅](evidence/initial-390.png) · [操作後の対照表示](evidence/contrast-390.png)
- 数学試験。7分類21問。全729配色で解の存在と判定を確認。矛盾2問と冗長1問、個数、右隣と同列、入れ子量化を検証。
- Chromiumで1360・390pxとキーボード、初期・操作直後・反復・リセット、表示切り替え、背景透過を確認。320pxはタップ相当と動き軽減を試し、横はみ出しと数式エラーがないことを確認。主要操作で作品後の解題位置が動かないことを回帰試験に記録。
- 実機タッチ、スクリーンリーダー、著者による鑑賞・承認は未確認。検証した実装SHAとCIの結果は作品PRに記録する。

## Phase I 改修

PR #106 の末尾 A・E・F・G（`f6d76e4`）を適用。実装開始時の main は `85fc86a`。元の七分類21問を保持し、「別のつくり方」に四つの実験を加えた。著者による鑑賞・承認はこの記録に含まない。

- **組版。** 通常ウェイトの文を中央に置き、対照時は真下にSiteMathの完全な論理式を一度だけ描く。文中の語句と式の該当部分を選び、同じ対象を図から確かめる。全体の真偽は外側の定幅欄に留め、部分の評価は対象や個数とともに別欄へ置く。表示切替では配色・進捗を維持し、選択中の部分だけを解除する。
- **矛盾と冗長。** 円の三色列、四角の三色列を三進数として、27列×27行の地図の位置を定めた。各マスの斜め二面は先頭の円・四角の色を表す。選択時は六色全部を地図の下に拡大する。集合の交差を求めてマスを同じ座標から消し、条件を外すと元の位置に戻す。矛盾では空集合への最後の一手を、冗長では残数とマス位置の両方が変化しない一手を確かめる。
- **四種類の対話。** 属性は六色面の塗り替え（729通り）、位置は四図形の交換（24通り、2解）、接続は円から方形への線（512通り、4解）、絞り込みは27配色から見本 `[0,1,1]` を残す条件の選択。造形はそれぞれ色面、領域、二列と線、配色地図を中心にした。位置はマウスとタッチで追従・予告し、盤外で戻り、交換相手も動く。矢印キーと二回押す操作も用意した。
- **数学検証。** 独立した判定式で旧21問の全729配色および追加四問を照合した。矛盾では条件一つを外したときの非空性、冗長では残集合の同一性、候補では世界IDと表示タイルの一致を確認した。色名を文法に合わせ、含意が真でも前件が偽になる場合に二つの判定を区別した。
- **ブラウザ検証。** HTTPでChromiumの1360・390・320 CSS pxを操作。マウスドラッグ、指相当のイベント、キーボード、通常動作と動き軽減、画面幅、背景透過、SiteMath、繰り返し操作を確認した。作品単位の `check:work` は1360・390px、320pxは同じ作品シナリオを直接実行。動作途中のフレーム間で盤・周辺操作・後続本文の位置・寸法・表示を照合した。ローカルのFirefoxはPlaywright配布先のHTTP 403で実行できなかった。実機・スクリーンリーダー読み上げも未確認。

| 記録 | 1360 px | 390 px | 320 px |
| --- | --- | --- | --- |
| 初期 | [旧](evidence/phase-i/before-initial-1360.png) · [新](evidence/phase-i/after-initial-1360.png) | [旧](evidence/phase-i/before-initial-390.png) · [新](evidence/phase-i/after-initial-390.png) | [旧](evidence/phase-i/before-initial-320.png) · [新](evidence/phase-i/after-initial-320.png) |
| 同じ配色・対照 | [旧](evidence/phase-i/before-contrast-1360.png) · [新](evidence/phase-i/after-contrast-1360.png) | [旧](evidence/phase-i/before-contrast-390.png) · [新](evidence/phase-i/after-contrast-390.png) | [旧](evidence/phase-i/before-contrast-320.png) · [新](evidence/phase-i/after-contrast-320.png) |

追加場面は[入れ子の式の部分選択](evidence/phase-i/after-nested-320.png)、地図の[初期](evidence/phase-i/after-atlas-start-390.png)・[適用](evidence/phase-i/after-atlas-filter-390.png)・[空集合](evidence/phase-i/after-atlas-conflict-390.png)・[復元](evidence/phase-i/after-atlas-restore-390.png)、[ドラッグ途中](evidence/phase-i/after-drag-390.png)・[確定](evidence/phase-i/after-position-390.png)、[接続の成立](evidence/phase-i/after-network-390.png)。

## 独立批評を受けた改善

最初の独立批評は `860eb0f` で実施。冗長性の確認が、画面の適用条件と異なる全条件集合を参照する問題を指摘された。確認ボタンは現在の集合から選んだ条件を実際に外し、残数の前後とIDの一致をその場で示すようにした。全条件を適用してから候補を変えずに外した場合を達成とする。途中の部分集合も比較できる。[513→729の変化](evidence/phase-i/revision-redundancy-change-390.png)・[19→19の一致](evidence/phase-i/revision-redundancy-equal-390.png)。

入れ子の条件では合計数の下に、変数の範囲と代入ごとの組を置いた。`x` ごとに `y` を探す場合と、一つの `y` を全 `x` に照合する場合を区別した。組を選ぶと対応する図形だけが細線と輪郭でつながり、対応先が空の場合は `∅` と破線を示す。全体の真偽は同じ欄に残る。[証人](evidence/phase-i/revision-binding-witness-390.png)・[反例](evidence/phase-i/revision-binding-counterexample-390.png)。

三色の地図は全三色を左から順に並べ、729配色の地図は行列の意味を図のそばに置いた。選んだマスは六色または三色を図形と色名で示す。初期の色面操作では重複する案内をまとめ、320×844 CSS pxでも最初の条件と色面を同時に見られるようにした。[三色の地図](evidence/phase-i/revision-sieve-three-colors-320.png)・[狭幅の最初の画面](evidence/phase-i/revision-first-viewport-320.png)。
