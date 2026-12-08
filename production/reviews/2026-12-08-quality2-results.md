# 第2次品質改善の記録

[第2次改修指示書](2026-12-08-gpt-post-overhaul.md)を基に、改修前の主ブランチ 95200d4 と比較した。作品ごとに実ブラウザで現行操作を確かめ、改修画面と操作動画を見直した。実例と検証条件は下表の個別レビューから辿れる。

## 重点A

| 作品 | 操作から確かめられること | 記録 |
| --- | --- | --- |
| 水路がつながる瞬間 | 水準を調整して成分の合流を探し、拡大図でセルを調べる。 | [レビュー](rain-connect/2026-12-08-second-review.md) · [REPORT](../../works/rain-connect/REPORT.md) |
| 温度と、そろいたい隣人 | 盤全体と拡大図を往復し、近傍と受理判定を確認してから二温度を比べる。 | [レビュー](spin-domains/2026-12-08-second-pass-codex.md) · [REPORT](../../works/spin-domains/REPORT.md) |
| 砂の余韻 | 大盤の波と局所を見比べ、異なる合法順序、燃焼判定、再帰配置の合成へ進む。 | [レビュー](sand-echo/2026-12-08-post-overhaul-codex.md) · [REPORT](../../works/sand-echo/REPORT.md) |
| 対称性の分光器 | 絵と成分を同時に見て、成分を重ねたり濃度を変えたりして再合成する。 | [レビュー](symmetry-spectrometer/2026-12-08-second-review.md) · [REPORT](../../works/symmetry-spectrometer/REPORT.md) |
| 関係式の彫刻 | 歩行先で近傍を開き、語と辺の対応を追い、頂点と辺が合流する段階を見る。 | [レビュー](relator-sculpture/2026-12-08-local-walk.md) · [REPORT](../../works/relator-sculpture/REPORT.md) |

## 優先B

| 作品 | 操作から確かめられること | 記録 |
| --- | --- | --- |
| 確率の運搬屋 | 完成した割当と最小費用計画・保存計画の途中の分布を同時刻に比較する。 | [レビュー](probability-carrier/2026-12-08-quality2.md) · [REPORT](../../works/probability-carrier/REPORT.md) |
| トーラスの糸 | 基本領域の境界を渡る位置をトーラスの糸上の同じ位置と照合する。 | [レビュー](torus-threads/2026-12-08-quality2.md) · [REPORT](../../works/torus-threads/REPORT.md) |
| 平行移動の記憶 | 接平面で見た矢印の向きと閉路の面積や帰還角を比べる。 | [レビュー](holonomy-memory/2026-12-08-quality2.md) · [REPORT](../../works/holonomy-memory/REPORT.md) |
| 局所世界の縫い目 | 領域同士が重なる場所から閉路をたどり、大域的な整合性を調べる。 | [レビュー](local-gluing/2026-12-08-second-review.md) · [REPORT](../../works/local-gluing/REPORT.md) |
| ロボットの配置空間 | 部屋と配置空間の両方から操作し、接触の境界と経路を照合する。 | [レビュー](robot-space/2026-12-08-quality2.md) · [REPORT](../../works/robot-space/REPORT.md) |

## 優先C

| 作品 | 操作から確かめられること | 記録 |
| --- | --- | --- |
| 隣へ寄せる織り目 | 初期多角形を動かし、フーリエ成分ごとの縮み方を見比べる。 | [レビュー](midpoint-loom/2026-12-08-fourier-review.md) · [REPORT](../../works/midpoint-loom/REPORT.md) |
| 対称性の種 | 有限の回転・鏡映と、面を覆う反復模様の違いを基本領域から調べる。 | [レビュー](symmetry-seed/2026-12-08-second-pass-codex.md) · [REPORT](../../works/symmetry-seed/REPORT.md) |
| ずれる織り目 | せん断の列を組み替え、順序が異なる模様と面積保存を比べる。 | [レビュー](shear-weave/2026-12-08-second-pass-codex.md) · [REPORT](../../works/shear-weave/REPORT.md) |
| 足し算が彫る三角形 | 数の桁を選び、二項係数の剰余と模様のブロックを対応させる。 | [レビュー](pascal-light/2026-12-08-post-overhaul-codex.md) · [REPORT](../../works/pascal-light/REPORT.md) |

## 題材の再評価

| 作品 | 操作から確かめられること | 記録 |
| --- | --- | --- |
| ハノイの塔の配置 | 円盤の操作と配置グラフの大小の部品を照合する。 | [レビュー](hanoi/2026-12-08-recursive-bridge.md) · [REPORT](../../works/hanoi/REPORT.md) |
| 渋滞は後ろへ歩く | 個々の車の軌跡と、車とは逆へ伝わる渋滞の境界を時空図で追う。 | [レビュー](traffic-pulse/2026-12-08-post-overhaul-codex.md) · [REPORT](../../works/traffic-pulse/REPORT.md) |
| つながらない輪 | 辺を固定して違反を消す最短手数を試す。局所世界の縫い目とは別の問い。 | [レビュー](parity-ring/2026-12-08-quality2.md) · [REPORT](../../works/parity-ring/REPORT.md) |
| 逆算する運動 | 現行版を操作し、公開一覧からの除外候補とする理由を記録。現行版の掲載を継続。 | [レビュー](motion-functions/2026-12-08-quality2.md) · [REPORT](../../works/motion-functions/REPORT.md) |

## 評価の範囲

テストは数学的な不変条件とブラウザ上の操作結果を確認する。初見での発見や作品の美的評価は著者・利用者の鑑賞を通じて確かめる。画面サイズ、キーとタッチ、動きを減らす設定、有限模型の制約など、検証済みの範囲と残る点は個別レビューに記した。
