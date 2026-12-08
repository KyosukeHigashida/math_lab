# ハノイの塔の配置・小三角と橋の再検証

対象は基準95200d4と本改修の作業ツリー。旧版で円盤をドラッグし、合法・違法手と最短経路の再生を確認した。旧版は軌跡を残すが、各小三角が盤の何に対応するのか、境界の一手がなぜ特別なのかは説明欄を読むまで分かりにくかった。

改修では同じ棒の色を盤とグラフで使い、選択した円盤の合法手をグラフにも表示した。大円盤が左、二枚の小円盤が中央にある配置から開始し、小三角の中を見る。大円盤を選ぶと元の階層が開き、右の三角への橋が一本だけ強調される。円盤と点の移動を同時に見てから右側の小三角へ入る。小円盤を別の棒へ分けると大円盤の橋を使えなくなるため、橋の条件を盤上から再実験できる。

- [旧1360px](refinement-evidence/before-1360.png) / [旧390px](refinement-evidence/before-390.png)
- [改修後1360px](refinement-evidence/after-1360.png) / [改修後390px](refinement-evidence/after-390.png) / [320px](refinement-evidence/after-320.png)
- [小三角を拡大](refinement-evidence/after-focus.png) / [橋を予告](refinement-evidence/after-reveal.png) / [橋を通過](refinement-evidence/after-crossing.png)
- [操作動画](refinement-evidence/bridge.webm)

Chromiumで画像と録画の画面を確認した。5枚の全体図は全点を収めるため、320pxでは点が詰まる。段階的な拡大は現在の配置を含む小三角に追随する。任意の遠い小三角へ視点だけを移動する操作は今回提供していない。初見の参加者が橋の成立条件に自力で気づくか、実機のタッチ、Firefox、著者の鑑賞は個別作業ツリーでは未確認。
