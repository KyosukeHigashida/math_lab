# ドミノの残り色 制作・検証記録

2026-12-08。原案は著者提供の第1期制作指示 §10.1「欠けたチェス盤」。独立ブランチ `create/mutilated-chessboard` の基準 main は `685d6d0`。[企画書](../../production/ideas/mutilated-chessboard/SPEC.md)

[普通の小盤から始める改修と追加検証](../../production/reviews/mutilated-chessboard/2026-12-08-codex-series-depth.md)

## 初版の鑑賞と操作

- 最初の盤で、白から横に隣り合う黒までなぞって一枚置く。残りが白30・黒32から白29・黒31になり、黒が2マス多い状態が続く。白と黒の点は盤から残数の列へ向かって同時に飛ぶ。
- 置いたタイルは端を軸にして、直角側のマスへ向けてなぞると回る。端を二度押すか Delete で外れる。切り取りを有効にし、穴を一つ戻す操作だけが残数の差を変える。
- 「白黒同数の切り抜き」に切り替え、左上を押す。どこにも対応する金色の行き先が出ない。二色の個数が同じでも敷き詰められない例になる。

## 品質の所見

- 数学的正確性。8×8 の全順序対を照合し、正しい四近傍だけが白黒を一つずつ消費する。完全盤は横32枚で覆え、差ゼロの切り抜き例は孤立頂点によって覆えない。
- 着想。欠損を直す・広げる操作を加え、ドミノを置くときの保存と盤自体を編集したときの変化を比較できる。
- 視覚表現の必然性。盤上の白黒と残数の粒を対応させ、配置で二粒を対にして消す。覆った元の色はタイルの丸で追える。空き・切り抜き・被覆の区別は形状でも示す。
- 操作の楽しさ。マウスとタッチで配置・回転が盤に直接対応する。タップの二段階操作とキーボードを用意した。
- 発見・驚き。初期表示は二色の残数と差を示し、不可能の説明は盤面を操作してから表示する。差ゼロは可解の判定に使わない。
- 美的完成度。面積を盤に使い、色数を表す二列と中央の木色のタイルで視線を整理した。390pxの画像を見て、盤の前後で繰り返していた操作案内を一手目の問いに変えた。

## 検証

- `npm test`、`npm run build`。
- ローカルHTTP、Chromiumの1360px・390px・320px。作品シナリオでドラッグ、390pxのCDPタッチ、キー、回転、除去、占有マスの切り取り拒否、穴の復元、同数の反例、例切替、リセット、横はみ出し、MathJax、reduced-motionを確認。
- 通常モーションで白黒の飛行、連続配置、回転、切り取り、リセットを録画。
- [1360px](../../production/ideas/mutilated-chessboard/evidence/initial-1360.png) · [390px](../../production/ideas/mutilated-chessboard/evidence/initial-390.png) · [320px](../../production/ideas/mutilated-chessboard/evidence/initial-320.png) · [同数の反例](../../production/ideas/mutilated-chessboard/evidence/balanced-but-blocked.png) · [操作動画](../../production/ideas/mutilated-chessboard/evidence/operation.webm) · [実画面から採った一覧画像](preview.png)

可解性の一般判定・解答表示の実装なし。独立した初見観察、実機タッチ、スクリーンリーダー、著者評価は未確認。
