# 関係式の彫刻

status: ready-for-production
slug: relator-sculpture

## 1. 核となる着想
異なる語が関係式を課した瞬間に同じ元となる。ab と ba、a³ と e を予測。

## 2. 数学的定義と成立条件
自由群 F(a,b) と正規閉包による商。まず F→Z²（[a,b]=1）→(Z/3)²（a³=b³=1）。別分岐 C3*C2→S3（a³=b²=(ab)²=1）。自由群は逆文字消去、Z²は指数和、有限群は厳密な座標/置換で等号判定。

## 3. 発見
異なる語が関係式を課した瞬間に同じ元となる。ab と ba、a³ と e を予測。

## 4. 操作と状態変化
生成元のボタンで語を組み、二つの語をピン留めし、関係式カードを追加して像を比較。任意関係式の判定は実装対象外。

## 5. 視覚表現
左右に同じ語の軌跡、中央に Cayley グラフ、下に語と正規形。無限グラフは有限半径表示、境界を明記。

## 6. 演出順序
自由群の枝→逆元消去→可換化で四角が閉じる→周期関係で有限化→非可換有限群の別分岐と比較。元の軌跡を薄く残し同一視と再配置を別演出。

## 7. 誤解防止・既存との差
有限描画の端を群の端と呼ばない。一般の語問題を解けると主張しない。単なる対称図形の群作用ではなく商写像と語の同値が主題。

## 8. 参照文献
Dummit & Foote, Abstract Algebra（free groups, presentations）；Magnus, Karrass & Solitar, Combinatorial Group Theory。

## 9. 完成条件
各商写像で積と逆元が保存。有限例の位数9,6、S3でab≠ba、関係式が成立。無限表示の切断を明記。

共通条件: AGENTS.md と docs/ARCHITECTURE.md、DESIGN_GUIDELINES.md、LESSONS_LEARNED.md を遵守。図を先に、説明は発見の後。操作の意味変化を一段ずつ。モデルとDOM分離、SiteMath、キーボード・タッチ、狭幅、実ブラウザ、npm test/build。作品専用 REPORT.md に検証と制約を記録。
