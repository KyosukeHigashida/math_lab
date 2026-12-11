# 偶然が彫る結晶 — Crystals of Chance

2026-12-11 JST。出典は著者の制作指示「サブギャラリー『偶然が彫る結晶』全13作品」。着手時の main は 8e14d12。添付された別ファイルを確認できる範囲では、指示本文を企画の一次資料とする。本書はその要件の保存と、実装可能な有限模型・検証例への具体化。採用した有限模型と極限定理は作品ごとに区別する。

作品別の現行入口として、下表の該当 slug と共有数理仕様を使う。[実装版と検証記録](PROGRESS.md) および作品内 REPORT.md は、有限模型・採用した条件・残件を照合するための記録。

## 展示と制作順

展示ID crystals-of-chance。作品04を代表にし、一覧内は01〜13を番号順に並べる。Phase 0 は数学仕様・検証例・登録。Phase 1 は01・03・04で造形、触覚、描画負荷を確認。Phase 2 は02・05・06、Phase 3 は07・08、Phase 4 は09・10、Phase 5 は11・12・13。Phase 6 は個別のレビューを照合してサブギャラリー全体を実ブラウザで往復する。独立したブランチ・worktree・PRで進め、[進捗記録](PROGRESS.md) と各作品の REPORT.md に確かめた版と残件を保存する。

## 共有する数理仕様

箱内の平面分割は積半順序の順序イデアル。列高は各軸の正方向に弱減少する整数で、面・経路・断面に安定IDを付ける。縦・横・奥行きの各座標軸に平行な直線と境界面との交点を一つずつ取り、完全な段差面を射影する。箱の空側と壁上の面も合わせると菱形数は方向別に ab・ac・bc。固定六角形で向き別総数から自由度を推定せず、局所密度・許容傾斜を扱う。体積重みは q^|π|、乱数種と観測時点を記録する。作品間で実装・状態を共有せず、記法と検証例を共有する。

検証例。1×1×1 箱は2状態・1辺。2×2×2 箱は20状態。空・満杯を含む全ての完全段差面の方向別面数は不変。全有限状態の遷移で重み付きフローが往復一致すること。落ち着いた見た目はサンプラーの収束の証明に使わない。平均、経験分布、有限近似、証明済み不変量を表示で区別する。

## 作品別の実装仕様と受入例

| 作品 | 操作と発見 | モデル・独立検証 |
| --- | --- | --- |
| 01 箱の山、平面の模様 · plane-partition-projection | 箱の角を選んで一箱増減し、立体から軸方向の射影へ移る。同じ面を色・IDで追う。 | 列高と合法な増減、平行射影した全面、空・満杯で被覆と方向別面数を検査。 |
| 02 ありうる結晶のすべて · plane-partition-state-space | 実物の小さな箱を変え、現在の山が状態空間のどの節点へ移ったかを追う。 | 小箱の全イデアルを列挙、合法な一箱差だけを辺にする。MacMahonの積との一致、階層は体積、逆向き辺の照合。 |
| 03 呼吸する結晶 · plane-partition-gibbs | 一反転を遅く観察し、連続運動で体積分布を比較。操作途中の新旧状態を示す。 | 全サイト一様＋対称提案のMetropolis、または列の正しい条件付きheat bath。候補から選ぶ方式なら提案比必須。小箱で詳細釣り合い。 |
| 04 誰も描かなかった円 · lozenge-arctic-curve | 多数の菱形を一枚の絵として見て、局所的に色方向が固定される領域を観察する。 | 本物の箱付きタイリングをサンプル。円による分類・描画を行わない。均一極限は正六角形の条件下で述べ、有限・過渡・平衡にラベルを付ける。方向数と端の幾何を検査。 |
| 05 自由度が形を決める · lozenge-entropy-surface | 許容傾斜の三角形で点を直接動かし、自由度の消失と等方点を見比べる。局所の選好と固定境界での形をつなぐ。 | 方向密度の単体とLobachevsky関数によるエントロピー。固定境界の許容高さを評価する変分模型、または小さい箱の許容面を全列挙して有限比較。有限・極限の差を明記。単体の頂点、辺、重心を検査。 |
| 06 結晶の中を流れる線 · lozenge-nonintersecting-paths | 菱形の帯をなぞって経路へ切り替え、経路から箱へ戻る。 | 逆順の行の高さを北東ステップへ符号化。行 i の原点 (i,−i)、各東ステップの高さは列高−i。高さの単調性と頂点非交差が同値。逆写像とLGV行列式の小箱例を検査。 |
| 07 成長する分割、縮む分割 · plane-partition-schur-process | 斜め断面を送り、Young図形と粒子位置の変化を同じセルで追う。 | 対角線 t=j−i の分割列。中央まで水平帯で増え、その後減る。一変数Schur因子は交錯時に変数のサイズ差乗、非交錯は0。追加時刻 s と除去時刻 e の因子を q^(1/2−s), q^(e−1/2) とするとセル1個の重みは q^(e−s)。有限箱で列挙した実際の確率を照合。 |
| 08 互いを追い越せない粒子 · nonintersecting-random-matrices | 時間を動かし固有値の帯と密度を見る。粒子数を変え、経験密度を半円と見比べる。 | 実対称または複素Hermite行列の定常Gaussian OUを正しい分散で更新し、各時刻に固有値を計算。Dysonのβと時間規約を記載。半円は適切なWigner規格化での大N極限。固有値和・二乗和を検査。 |
| 09 結晶に残る揺らぎ · crystal-gaussian-free-field | 点を選び、離れた場所に伝わる条件付き平均・共分散を眺める。 | 有界格子のゼロDirichlet GFF。精度行列はDirichlet Laplacian、共分散は逆行列。Cholesky等で実サンプル、または正確な条件付き分布を計算。独立雑音による代用禁止。高さ揺らぎへの極限は別途成立条件を記載。 |
| 10 凍る境界を拡大する · arctic-edge-airy | 非交差粒子群の上端を選び、通常目盛から端の目盛に拡大する。 | 定常GUEの時間発展の最大固有値など、Airy₂に収束する実際の有限模型。sqrt(N)または1/N分散の正規化と N^(−2/3) の端サイズ、対応する時間規格化を明記。有限スナップショットを極限過程の実現と呼ばない。 |
| 11 相図を描く代数曲線 · dimer-spectral-amoeba | 対数平面を探り、同じ点の係数で三辺が閉じるか調べる。 | ハニカムP=a+bz+cw。ログ絶対値におけるアメーバは三角不等式を満たす領域。補集合は各項が支配する三領域。零点残差と補集合の分類を検査。このモデルに気体相を設定しない。 |
| 12 曲線が骨格になるとき · tropical-amoeba-degeneration | 温度を変え、有限パラメータの帯がどの骨格に近づくか重ねて見る。 | 例えばP=1+z+w+e^(k/T)zw。w=−(1+z)/(1+e^(k/T)z) から位相に対する対数絶対値の範囲を求める。別に max(0,x,y,k+x+y) の最大値が同点となるグラフを計算。有限アメーバ・そのspine・トロピカル極限の用語を区別。 |
| 13 模様を変えても残るもの · dimer-cluster-mutation | 重み付き四角形の局所置換を行い、境界の被覆条件ごとの重みを突合する。 | Urban renewalの前後で外部の辺を含む同じ境界状態を列挙。正の重み、ac+bd等の規格化、対応する重み変換を明示し、全ての境界シグネチャを検査。規格化した局所測度と全体分配関数の因子を区別。 |

## 造形、文章、検証

鉱物標本、建築模型、抽象幾何絵画の構図。Mineral #B56A47 / #365F65 / #E3C999 / #282E30 / #F1EDE4、Obsidian #CF492D / #243C4C / #D2CDBE / #161B20 / #F2EFE7、Botanical #A8AD79 / #414E3C / #C58D99 / #343630 / #F1EDDF。パレットを変えるときは数理状態・seed・時刻・視点を保つ。図中の対象への直接操作、キー代替、低速の対応追跡と高速の鑑賞、動き軽減を備える。細かい盤でも長い格子線を大量表示しない。図外の透過、操作列の固定寸法、手の届くヒット領域を検証する。導入・実験本体・解題・初期閉の専門背景を備える。

各作品に model.test.mjs、browser.scenario.mjs、REPORT.md。作品単位チェックは `npm run check:work -- <slug>`。実HTTPで初期・主要操作・途中・完了・反復・狭幅・キー・リセット・背景確認。確率計算と描画を分離し、状態数、時間、フレーム条件を明記。独立実操作批評と作り直しの記録を残す。通常の制作としてCIに従い、PRを経由し、公開対象SHAのデプロイを照合する。著者評価は別扱い。

## 数学の主要参照

- MacMahon, *Combinatory Analysis*, vol. 2。平面分割の積公式。
- Lindström (1973), *On the vector representations of induced matroids*、Gessel–Viennot (1985), [Binomial determinants, paths, and hook length formulae](https://doi.org/10.1016/0001-8708(85)90021-3)。非交差経路の計数。
- [Propp–Wilson, Exact sampling with coupled Markov chains](https://doi.org/10.1002/(SICI)1098-2418(199608)9:1/2%3C223::AID-RSA14%3E3.0.CO;2-O)。単調CFTP。
- [Cohn–Larsen–Propp, The shape of a typical boxed plane partition](https://arxiv.org/abs/math/9801059)、[Cohn–Kenyon–Propp, A variational principle for domino tilings](https://arxiv.org/abs/math/0008220)。有限計数と極限形状。
- [Okounkov–Reshetikhin, Correlation function of Schur process](https://arxiv.org/abs/math/0107056)。交錯列と局所統計。
- [Dyson, A Brownian-motion model for the eigenvalues of a random matrix](https://doi.org/10.1063/1.1703862)、[Johansson, Discrete polynuclear growth and determinantal processes](https://arxiv.org/abs/math/0206208)。非交差粒子と端のスケール。
- [Sheffield, Gaussian free fields for mathematicians](https://arxiv.org/abs/math/0312099)。Dirichlet GFF。
- [Kenyon–Okounkov–Sheffield, Dimers and amoebae](https://arxiv.org/abs/math-ph/0311005)、[Kenyon, Lectures on dimers](https://arxiv.org/abs/0910.3129)。相図・Ronkin関数・局所置換。
- [Passare–Rullgård, Amoebas, Monge-Ampère measures, and triangulations](https://doi.org/10.1215/S0012-7094-04-12132-1)。有限アメーバのspine。
