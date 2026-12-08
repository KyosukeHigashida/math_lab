# 8パズルの二つの世界　シリーズ重点改修

基準 5716fa8。実装担当が公開用ビルドをChromiumで操作した。著者と第三者による初見評価は未実施。

旧版は初期表示で偶数と奇数が出て、5の着地と同時に弧が2組消えた。改修後は二盤の位置を保ち、空白の隣の数字をそのまま押せる。着地後は一手前の盤の小図を上の行から一列へほどき、空白を除く。前後の盤に共通する数字を同じ位置の由来から追い、5と7、5と6の二回の交換を目で確かめる。

| 観点 | 操作と観察 |
| --- | --- |
| 数学的正確性 | 隣接交換を合法な盤の一手から生成。横手は0回、縦手は2回。列の一交換で増減する反転は1組。盤Aの初手で偶数→奇数→偶数を観察した。途中の奇数は列の状態で、盤の一手は既に着地している。 |
| 着想 | 盤Bでも5を滑らせると同じ経過で奇数へ戻る。最初は偶奇を表示せず、番号が列に並んでから弧と数を見せる。どちらが目標に届くかは盤上で試せる。 |
| 視覚表現 | 番号を保ったまま上、中、下の行を一列へ動かし、空白だけが消えてから列を詰める。交換の二枚を盤と列で同じ色にする。増えた弧は実線、消えた弧は破線にした。 |
| 操作 | クリック、Enter、矢印、無効手、連打を確認した。盤の移動後は列の再生を待たず次の手を始められる。320px・390pxではタッチエミュレーションで両盤の5と段階ボタンを操作した。 |
| 発見 | 盤Aで2→3→6→2と動かしてから5を縦に滑らせると、7–5が消え、5–2が増える。反転数6→5→6の過程で、同じ個数でも組が変わったことを確認した。 |
| 美的完成度 | 1360pxと390pxでは二盤が同じ高さで比較できる。320pxでは縦に積み、盤のタイルを押せる大きさと列の読みやすさを保った。 |

数学テストは121件。モデルと作品固有のChromium試験で、実際の配置から隣接交換を生成すること、横手、反転の一増一減、途中リセットと動きの低減、数式と横はみ出しを確認した。Firefoxのローカル実行と実機タッチは未確認。

| 幅 | 改修前 | 改修後の初期表示 | 1回目の交換後 | 2回目の交換後 |
| --- | --- | --- | --- | --- |
| 1360px | [画像](series-depth-evidence/before-1360.png) | [画像](series-depth-evidence/after-1360.png) | [画像](series-depth-evidence/first-exchange-1360.png) | [画像](series-depth-evidence/settled-1360.png) |
| 390px | [画像](series-depth-evidence/before-390.png) | [画像](series-depth-evidence/after-390.png) | [画像](series-depth-evidence/first-exchange-390.png) | [画像](series-depth-evidence/settled-390.png) |
| 320px | [画像](series-depth-evidence/before-320.png) | [画像](series-depth-evidence/after-320.png) | [画像](series-depth-evidence/first-exchange-320.png) | [画像](series-depth-evidence/settled-320.png) |

[旧版の縦手直後](series-depth-evidence/before-vertical-390.png) · [改修後の列への展開中](series-depth-evidence/unfolding-1360.png) · [通常速度の操作動画](series-depth-evidence/operation.webm)
