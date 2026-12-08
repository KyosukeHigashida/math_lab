# 第4次改修の記録

[第4次改修指示書](2026-12-08-gpt-polish4.md)に基づき、改修前の main `b392ee58900f6d7ce48bbba722227519feb3dd35` と比較した。実ブラウザの前後比較、操作動画、数学・ブラウザの検証、6軸の観察と制約は各レビューを参照。創作型の分光器と対称性の種には、実際に描いた模様の画像も収録した。

## 重点6作品

| 作品 | 試してほしい操作 | 制作記録 |
| --- | --- | --- |
| 砂の余韻 | 257×257の盤に砂を落として二つの模様を作り、加算した盤を一波ずつ、または一括で安定化させる。 | [レビュー](sand-echo/2026-12-08-polish4-codex.md) · [REPORT](../../works/sand-echo/REPORT.md) |
| 温度と、そろいたい隣人 | 大きな一盤に文字を描き、温度を変えて模様の残り方を観察する。 | [レビュー](spin-domains/2026-12-08-fourth-pass-codex.md) · [REPORT](../../works/spin-domains/REPORT.md) |
| 水路がつながる瞬間 | 成分を選び、水準の上下で合流前の輪郭と分裂のきっかけを確認する。 | [レビュー](rain-connect/2026-12-08-fourth-review.md) · [REPORT](../../works/rain-connect/REPORT.md) |
| 対称性の分光器 | 太さを変えて65×65の盤に描き、射影された筆跡と消去の伝播を追う。 | [レビュー](symmetry-spectrometer/2026-12-08-polish4-review.md) · [REPORT](../../works/symmetry-spectrometer/REPORT.md) |
| 関係式の彫刻 | 生成元の辺をたどり、有限群の全体像と無限群の有限の観察窓を切り替える。 | [レビュー](relator-sculpture/2026-12-08-window-and-world.md) · [REPORT](../../works/relator-sculpture/REPORT.md) |
| 対称性の種 | 色と太さを選んで種を描き、p4mとp4が複製する模様を比べる。 | [レビュー](symmetry-seed/2026-12-08-fourth-pass-codex.md) · [REPORT](../../works/symmetry-seed/REPORT.md) |

## その他の作品

| 作品 | 試してほしい操作 | 制作記録 |
| --- | --- | --- |
| 隣へ寄せる織り目 | 輪郭の位置と、収束へ向かう世代ごとの筆跡を重ねて見る。 | [レビュー](midpoint-loom/2026-12-08-polish4-review.md) · [REPORT](../../works/midpoint-loom/REPORT.md) |
| 足し算が彫る三角形 | 模様の拡大・縮小と、セルの親・桁が作る自己相似形を追う。 | [レビュー](pascal-light/2026-12-08-polish4-codex.md) · [REPORT](../../works/pascal-light/REPORT.md) |
| ずれる織り目 | 自由に描いた形へせん断を順に重ね、合成や順序を比較する。 | [レビュー](shear-weave/2026-12-08-fourth-pass-codex.md) · [REPORT](../../works/shear-weave/REPORT.md) |
| トーラスの糸 | 奥行きのあるトーラスを回し、見える糸と奥に隠れた糸を見分ける。 | [レビュー](torus-threads/2026-12-08-polish4.md) · [REPORT](../../works/torus-threads/REPORT.md) |
| 平行移動の記憶 | 球面上で閉路をたどり、接平面の矢印の帰還角と閉路の面積を見比べる。 | [レビュー](holonomy-memory/2026-12-08-polish4.md) · [REPORT](../../works/holonomy-memory/REPORT.md) |
| 確率の運搬屋 | 輸送線の両端を照合し、計画ごとの途中の確率分布を同じ時刻・縮尺で比べる。 | [レビュー](probability-carrier/2026-12-08-polish4.md) · [REPORT](../../works/probability-carrier/REPORT.md) |
| 局所世界の縫い目 | 領域の重なりを直接触り、局所の対応をつないで閉路のずれを調べる。 | [レビュー](local-gluing/2026-12-08-fourth-review.md) · [REPORT](../../works/local-gluing/REPORT.md) |
| ロボットの配置空間 | 障害物を動かし、配置空間の進入禁止領域が同じ動きで変形する様子を見る。 | [レビュー](robot-space/2026-12-08-polish4.md) · [REPORT](../../works/robot-space/REPORT.md) |
| ハノイの塔の配置 | 状態グラフの再帰部分を選び、円盤の配置と合法手を図から探索する。 | [レビュー](hanoi/2026-12-08-graph-exploration.md) · [REPORT](../../works/hanoi/REPORT.md) |
| 渋滞は後ろへ歩く | 時空図を直接調べ、個別の車と逆方向に進む渋滞波を区別する。 | [レビュー](traffic-pulse/2026-12-08-polish4-codex.md) · [REPORT](../../works/traffic-pulse/REPORT.md) |
| つながらない輪 | 最短を予想して欠陥を動かし、試行結果を見直す。 | [レビュー](parity-ring/2026-12-08-fourth-review.md) · [REPORT](../../works/parity-ring/REPORT.md) |
| 逆算する運動 | 現行作品を再評価。除外候補を維持し、作品本体と掲載は従来どおり。 | [レビュー](motion-functions/2026-12-08-polish4.md) · [REPORT](../../works/motion-functions/REPORT.md) |

## 別担当による操作確認

- 砂山は、初期の大盤を押すと拡大窓が動き、同じ位置の崩れ方を確認できた。狭幅では結果の文章と停止操作を見るためにスクロールが必要なことがある。
- イジング模型は、無地から描いて再生できた。狭幅では設定が盤より先に並んでいたため、この確認を受けて配置を再調整した。
- 対称性の種は、p4に切り替えて二筆を描き、模様を拡大できた。基本領域と一マスの像の対応は390pxでも同時に読めた。独立の数学確認でp4とp4mの作用の閉性、平行移動、折り返し前後の軌道一致も確認した。

## 今回の評価の範囲

数学テストとブラウザ試験では、計算結果、図と入力の整合、停止・リセットなどの状態を確認した。描画性能の測定条件、個別に検証した端末相当の幅・入力方法、既知の制約は作品別の記録を参照。著者の鑑賞・承認、実機タッチ、スクリーンリーダーは未確認。
