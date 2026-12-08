# 第3次ブラッシュアップの記録

[第3次改修指示書](2026-12-08-gpt-polish.md)に基づき、改修前の main `534ae1667e50560afe0f3544d9c3d30fdd5b4a4d` と比較した。重点6作品では、局所に起こした変化が大域に現れるまでを目で追えることを軸にした。実ブラウザでの確認、前後画像、操作動画、6軸の所見は各作品のレビューに記した。

## 重点6作品

| 作品 | 試してほしい操作 | 記録 |
| --- | --- | --- |
| 砂の余韻 | 盤に砂を落とし、拡大窓の四方向への粒の移動と、盤の端での流出を追う。 | [レビュー](sand-echo/2026-12-08-polish-codex.md) · [REPORT](../../works/sand-echo/REPORT.md) |
| 温度と、そろいたい隣人 | 候補スピンと四近傍を照合し、同じ試行が二つの温度でどう判定されるか比べる。 | [レビュー](spin-domains/2026-12-08-third-pass-codex.md) · [REPORT](../../works/spin-domains/REPORT.md) |
| 水路がつながる瞬間 | 水準を54%から62%へ上げ、成分の合流、探索前線、貫通経路を順に見る。 | [レビュー](rain-connect/2026-12-08-third-review.md) · [REPORT](../../works/rain-connect/REPORT.md) |
| 対称性の分光器 | 原画に一筆描き、離れた位置へ現れる筆跡を原画・成分・再合成で照合する。 | [レビュー](symmetry-spectrometer/2026-12-08-polish-review.md) · [REPORT](../../works/symmetry-spectrometer/REPORT.md) |
| 関係式の彫刻 | 生成元と逆向きの辺を歩き、点と向き付きの辺が同一視される段階を追う。 | [レビュー](relator-sculpture/2026-12-08-causal-polish.md) · [REPORT](../../works/relator-sculpture/REPORT.md) |
| 対称性の種 | 三角形に描いた筆跡から、回転・鏡映・平行移動で広がる模様を見る。 | [レビュー](symmetry-seed/2026-12-08-third-pass-codex.md) · [REPORT](../../works/symmetry-seed/REPORT.md) |

## その他の作品

| 作品 | 試してほしい操作 | 記録 |
| --- | --- | --- |
| 隣へ寄せる織り目 | 頂点を動かし、初期輪郭と収縮していく直前の世代を重ねる。 | [レビュー](midpoint-loom/2026-12-08-polish-review.md) · [REPORT](../../works/midpoint-loom/REPORT.md) |
| 足し算が彫る三角形 | 256段の模様を拡大し、選んだセルを親と桁ごとの因子に照らす。 | [レビュー](pascal-light/2026-12-08-polish-codex.md) · [REPORT](../../works/pascal-light/REPORT.md) |
| ずれる織り目 | 図形を直接ずらし、操作列の順序による形の違いと面積を比べる。 | [レビュー](shear-weave/2026-12-08-third-pass-codex.md) · [REPORT](../../works/shear-weave/REPORT.md) |
| トーラスの糸 | 糸をたどり、正方形の両側の境界とトーラス上の一点を照合する。 | [レビュー](torus-threads/2026-12-08-polish3.md) · [REPORT](../../works/torus-threads/REPORT.md) |
| 平行移動の記憶 | 閉路を一周し、金色の弧で出発時と帰還時の矢印を比べる。 | [レビュー](holonomy-memory/2026-12-08-polish3.md) · [REPORT](../../works/holonomy-memory/REPORT.md) |
| 確率の運搬屋 | 荷物を割り当て、同じ時刻に二つの計画の荷物が進んだ区間を見比べる。 | [レビュー](probability-carrier/2026-12-08-polish3.md) · [REPORT](../../works/probability-carrier/REPORT.md) |
| 局所世界の縫い目 | 重なりを渡り、局所の差が閉路に沿ってどう累積するかを見る。 | [レビュー](local-gluing/2026-12-08-third-review.md) · [REPORT](../../works/local-gluing/REPORT.md) |
| ロボットの配置空間 | ロボットをつかみ、部屋と配置空間を見比べて接触点と探索経路を追う。 | [レビュー](robot-space/2026-12-08-polish3.md) · [REPORT](../../works/robot-space/REPORT.md) |
| ハノイの塔の配置 | 円盤を動かし、対応する配置グラフの辺と再帰的な部分の位置を見る。 | [レビュー](hanoi/2026-12-08-disk-and-edge-polish.md) · [REPORT](../../works/hanoi/REPORT.md) |
| 渋滞は後ろへ歩く | 車の軌跡と、後方へ伝わる渋滞の波を同じ時刻で見比べる。 | [レビュー](traffic-pulse/2026-12-08-polish-codex.md) · [REPORT](../../works/traffic-pulse/REPORT.md) |
| つながらない輪 | 辺を反転し、欠陥の移動を最短手数と見比べる。 | [レビュー](parity-ring/2026-12-08-third-review.md) · [REPORT](../../works/parity-ring/REPORT.md) |
| 逆算する運動 | 位置と速度を実操作で再評価。公開一覧からの除外候補を維持し、現行版の掲載を継続。 | [レビュー](motion-functions/2026-12-08-polish3.md) · [REPORT](../../works/motion-functions/REPORT.md) |

## 次回に生かす設計

- 背景や全体像を落ち着かせ、原因と結果を示す印のために強い色を残す。砂山では粒の移動を一か所に絞り、水路では成分・水の到達・貫通経路を別の記号にした。
- 同じ対象の異なる見方に同じ目印を置く。分光器では同一座標、ロボットでは部屋と配置空間、トーラスでは貼り合わせ境界を対応付けた。
- 操作と比較を段階に分ける。運搬屋では配達を終えると再生・比較へ進める。砂山では足し合わせた高さを見てから崩壊が始まる。

## 評価の範囲

個別のレビューに検証した条件と既知の制約を記した。操作試験は計算結果、表示と入力の整合、停止やリセット時の状態を確認する。作品の初見体験と美的評価は、著者・利用者による鑑賞を待つ。タッチはブラウザでのエミュレーションで、実機やスクリーンリーダーは未検証。
