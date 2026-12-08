# 全18作品の改修と確認記録

基準版は `9054391`。[著者の改修指示](2026-12-08-author-overhaul.md) に沿って、作品ごとの作業ツリーで改修した。重点4作品で直接操作の対象、動きが示す因果、動きを減らす場合の同等の情報を確認し、ほかの作品にも各作品の構造に合わせて適用した。

| 作品 | 試す操作 | 前後の実画面と動画 |
| --- | --- | --- |
| [ハノイの塔の配置](../../works/hanoi/REPORT.md) | 円盤を持ち上げて移し、着地と状態グラフの一辺を対応させる。 | [前](hanoi/evidence/before-390.png) / [後](hanoi/evidence/after-390.png) / [動画](hanoi/evidence/operation.webm) |
| [ロボットの配置空間](../../works/robot-space/REPORT.md) | ロボットと障害物を動かし、配置空間の探索と実際の経路を同期させる。 | [前](robot-space/evidence/before-390.png) / [後](robot-space/evidence/after-390.png) / [動画](robot-space/evidence/operation.webm) |
| [逆算する運動](../../works/motion-functions/REPORT.md) | 位置の折れ点と速度の帯を編集し、後続の道のりがずれる理由を追う。 | [前](motion-functions/evidence/before-390.png) / [後](motion-functions/evidence/after-390.png) / [動画](motion-functions/evidence/operation.webm) |
| [隣へ寄せる織り目](../../works/midpoint-loom/REPORT.md) | 頂点を動かし、平均位置を中心に世代ごとの収束を眺める。 | [前](midpoint-loom/evidence/before-390.png) / [後](midpoint-loom/evidence/after-390.png) / [動画](midpoint-loom/evidence/operation.webm) |
| [つながらない輪](../../works/parity-ring/REPORT.md) | 輪の点をなぞり、橙の違反を隣の接続へ運ぶ。 | [前](parity-ring/evidence/before-390.png) / [後](parity-ring/evidence/after-390.png) / [動画](parity-ring/evidence/operation.webm) |
| [足し算が彫る三角形](../../works/pascal-light/REPORT.md) | 256段の模様からマスを選び、値を作った上の段の親をたどる。 | [前](pascal-light/evidence/before-390.png) / [後](pascal-light/evidence/after-390.png) / [動画](pascal-light/evidence/operation.mp4) |
| [水路がつながる瞬間](../../works/rain-connect/REPORT.md) | 固定された96×96地形を開き、入口からの連結探索が下端へ届く過程を追う。 | [前](rain-connect/evidence/before-390.png) / [後](rain-connect/evidence/after-spans-390.png) / [動画](rain-connect/evidence/opening.webm) |
| [砂の余韻](../../works/sand-echo/REPORT.md) | 41×41の格子に直接砂を落とし、雪崩の波をたどる。 | [前](sand-echo/evidence/before-390.png) / [後](sand-echo/evidence/after-390.png) / [動画](sand-echo/evidence/operation.mp4) |
| [ずれる織り目](../../works/shear-weave/REPORT.md) | 図形をつかんでせん断し、異なる順序が作る織り目を重ねて比べる。 | [前](shear-weave/evidence/before-390.png) / [後](shear-weave/evidence/after-390.png) / [動画](shear-weave/evidence/operation.webm) |
| [温度と、そろいたい隣人](../../works/spin-domains/REPORT.md) | 112×112の二盤に同じ模様を描き、温度によって境目がどう動くかを見る。 | [前](spin-domains/evidence/before-390.png) / [後](spin-domains/evidence/after-390.png) / [動画](spin-domains/evidence/operation.webm) |
| [対称性の種](../../works/symmetry-seed/REPORT.md) | 種を描き、対称操作で生まれる複製と重なりを見る。 | [前](symmetry-seed/evidence/before-390.png) / [後](symmetry-seed/evidence/after-390.png) / [動画](symmetry-seed/evidence/operation.webm) |
| [トーラスの糸](../../works/torus-threads/REPORT.md) | 展開図の糸を引き、巻き数とトーラス上の閉路を対応させる。 | [前](torus-threads/evidence/before-390.png) / [後](torus-threads/evidence/after-390.png) / [動画](torus-threads/evidence/operation.mp4) |
| [渋滞は後ろへ歩く](../../works/traffic-pulse/REPORT.md) | 道路に車を置く、移す、走らせる。時空図の渋滞波と比較する。 | [前](traffic-pulse/evidence/before-390.png) / [後](traffic-pulse/evidence/after-390.png) / [動画](traffic-pulse/evidence/operation.mp4) |
| [局所世界の縫い目](../../works/local-gluing/REPORT.md) | 領域・重なり・閉路を直接選び、局所データが一周でどう変わるか調べる。 | [前](local-gluing/evidence/before-390.png) / [後](local-gluing/evidence/after-result-390.png) / [動画](local-gluing/evidence/trace.webm) |
| [関係式の彫刻](../../works/relator-sculpture/REPORT.md) | 辺をたどり、関係式を適用したときの頂点の合流を追う。 | [前](../../works/relator-sculpture/overhaul-evidence/before-390.png) / [後](../../works/relator-sculpture/overhaul-evidence/after-390.png) / [動画](../../works/relator-sculpture/overhaul-evidence/traversal-and-quotient.webm) |
| [対称性の分光器](../../works/symmetry-spectrometer/REPORT.md) | 原画や成分を直接なぞり、一筆が対称性に従って離れた点にも現れる様子を見る。 | [前](symmetry-spectrometer/evidence/before-390.png) / [後](symmetry-spectrometer/evidence/after-390.png) / [動画](symmetry-spectrometer/evidence/operation.mp4) |
| [平行移動の記憶](../../works/holonomy-memory/REPORT.md) | 球面の閉路に沿って矢印を運び、出発方向との差を比べる。 | [前](holonomy-memory/evidence/before-390.png) / [後](holonomy-memory/evidence/after-result-390.png) / [動画](holonomy-memory/evidence/loop.webm) |
| [確率の運搬屋](../../works/probability-carrier/REPORT.md) | 荷物、輸送線、双対の高さを操作し、輸送費と制約の関係を見る。 | [前](../../works/probability-carrier/overhaul-evidence/before-390.png) / [後](../../works/probability-carrier/overhaul-evidence/after-390.png) / [動画](../../works/probability-carrier/overhaul-evidence/delivery-and-height.webm) |

前後の画面は実ブラウザで撮影。画像には操作後の状態を含む。GIFや動画上の再生時間は作品の数理モデル上の時間と区別する。

## 検証と残る確認

各作品のレポートに主要操作、数学的な検査、ブラウザの確認結果と制約を記録した。タッチ確認で使ったのはブラウザのエミュレーションで、実機の操作感、スクリーンリーダーでの鑑賞、初見の観察者による発見、美的な評価は今後の確認項目。著者評価の値は今回の検証によって更新しない。

狭い画面では、イジングの二盤を横に並べるためセル単位の選択が細かく、矢印キーによる編集が補助になる。関係式の彫刻も狭幅では生成元の小さいラベルが読みにくくなる。点の運動は区間一定速度の模型として再企画した。有限の盤、表示域、モデルの適用条件は各レポートを参照。
