# 偶然が彫る結晶 — 制作進捗と検証

着手時の main は `8e14d12`。制作日 2026-12-11 JST。全13作品の仕様と検証例は [SPEC.md](SPEC.md)。この仕様は今回受け取った制作指示本文をもとに保存した。外部の企画書の添付は提供されていない。[展示登録と仕様のPR #126](https://github.com/KyosukeHigashida/math_lab/pull/126)

## 作品ごとの実装と検証

各作品は独立したブランチ・作業ツリー・PRで制作。全作品で数学試験、作品固有のブラウザシナリオ、実装担当とは別の担当による Chromium 1360px・390px の実操作を行った。表のSHAは作品PRの先端。13件すべての作品PRで、作品単位のChromium・Firefox（1360px・390px）とカタログのCIが成功し、main に統合した。2作品のFirefox検証では、スクロール時の小数丸めを0.25 CSS px未満の比較に変更して再検証した。

| 番号・作品 | PR、対象版 | 独立操作で確かめた場面 | 実測の例 |
| --- | --- | --- | --- |
| 01 [箱の山、平面の模様](../../../works/plane-partition-projection/REPORT.md) | [#129](https://github.com/KyosukeHigashida/math_lab/pull/129) `e9ce27d` | 箱を積む、同じ面を途中と終点まで追う。操作印と菱形の継ぎ目を改善 | フレーム間隔中央値 16.7 ms |
| 02 [ありうる結晶のすべて](../../../works/plane-partition-state-space/REPORT.md) | [#130](https://github.com/KyosukeHigashida/math_lab/pull/130) `628ea80` | 20標本・32被覆辺の地図で一手を追い、互いに含まれない二状態を比較 | 入力から描画更新の中央値 0.4 ms |
| 03 [呼吸する結晶](../../../works/plane-partition-gibbs/REPORT.md) | [#128](https://github.com/KyosukeHigashida/math_lab/pull/128) `7eacf98` | 採否を待つ間と三面の反転、再生、停止、リセット。速度と履歴表示を改善 | 300面の高速再生 55.6〜59.0 fps |
| 04 [誰も描かなかった円](../../../works/lozenge-arctic-curve/REPORT.md) | [#127](https://github.com/KyosukeHigashida/math_lab/pull/127) `6685cd2` | 中央と端の窓、別サイズの再標本化、リセット。標本と観察窓の表示を改善 | 3072枚のCanvas描画 52.5 ms。5808枚のWorker計算 14.64秒の例 |
| 05 [自由度が形を決める](../../../works/lozenge-entropy-surface/REPORT.md) | [#132](https://github.com/KyosukeHigashida/math_lab/pull/132) `016dbfd` | 単体の頂点から固定境界全体へ切替。選んだ傾きと実測傾きを別表示に改善 | 入力→DOM反映 p95 0.7〜1.5 ms |
| 06 [結晶の中を流れる線](../../../works/lozenge-nonintersecting-paths/REPORT.md) | [#131](https://github.com/KyosukeHigashida/math_lab/pull/131) `bff17ae` | 菱形を選ぶ、帯と経路を重ねる、経路で一手変えて菱形に戻る | フレーム間隔中央値 16.7 ms |
| 07 [成長する分割、縮む分割](../../../works/plane-partition-schur-process/REPORT.md) | [#134](https://github.com/KyosukeHigashida/math_lab/pull/134) `87e9056` | 途中の切り口と同じセルを照合、重み付きの条件抽選、リセット | 980状態の列挙と索引 11.10 ms |
| 08 [互いを追い越せない粒子](../../../works/nonintersecting-random-matrices/REPORT.md) | [#133](https://github.com/KyosukeHigashida/math_lab/pull/133) `1afcaf3` | 粒子の追跡、再生・停止。履歴つまみは計算済み時刻を動くように改善 | 24粒子のフレーム間隔中央値 16.7 ms |
| 09 [結晶に残る揺らぎ](../../../works/crystal-gaussian-free-field/REPORT.md) | [#136](https://github.com/KyosukeHigashida/math_lab/pull/136) `e019fe7` | 場の点を選び同じ試料の高さを指定、条件応答と新標本を比較 | 連続入力の処理 p95 4.2〜5.4 ms |
| 10 [凍る境界を拡大する](../../../works/arctic-edge-airy/REPORT.md) | [#135](https://github.com/KyosukeHigashida/math_lab/pull/135) `a4c501e` | 時刻と最上端を固定したまま拡大、再生と停止、リセット | 32粒子×97点のWorker計算 447.8 ms |
| 11 [相図を描く代数曲線](../../../works/dimer-spectral-amoeba/REPORT.md) | [#139](https://github.com/KyosukeHigashida/math_lab/pull/139) `341f9e9` | 三辺が閉じる領域からすき間が生じる領域へ。すき間を示す細線を追加 | 入力→DOM反映 p95 0.8〜0.9 ms |
| 12 [曲線が骨格になるとき](../../../works/tropical-amoeba-degeneration/REPORT.md) | [#138](https://github.com/KyosukeHigashida/math_lab/pull/138) `cfb747e` | 断面と偏角を保って途中まで冷却、二つの特異断面と極限の5枝を比較 | フレーム間隔中央値 16.7 ms |
| 13 [模様を変えても残るもの](../../../works/dimer-cluster-mutation/REPORT.md) | [#137](https://github.com/KyosukeHigashida/math_lab/pull/137) `138ee0e` | 両図で境界条件を変更。置換中に元の重みと向かい側の内辺の対応を示した | 全16条件の計算中央値 0.031〜0.033 ms |

各実測の対象、定義、回数、負荷、ブラウザは制作レポートを参照。計算時間、入力応答、フレーム間隔には異なる測定区間を使った。

## 展示全体

統合したプレビューで、61作品のビルドと関連リンクの検査が成功。Chromium 1360px・390pxでトップの代表画像が04、展示の作品が01〜13の順であることを確認。全13画像の読み込み、全13ページの初期化、12本の関連リンクと展示へ戻る導線、数学的背景の初期閉、横スクロールと実行エラーがないことを検査した。独立レビューではトップへ戻り「アメーバ」検索と「代数幾何」フィルターも操作した。総合レビューを受けて4件のカード画像を調整し、AI検証欄に各作品のCIを反映して著者評価と区別した。ブラウザで両欄を照合した。統合した13作品の数学試験53件と作品シナリオ26実行（13作品×2幅）を再検証した。[1360px](evidence/gallery-1360.jpg)・[390px](evidence/gallery-390.jpg)

再利用可能な知見は、形が変わっても同じ対象を追える基準にまとめた。[制作知識](../../knowledge/entries/leave-a-reference-during-view-changes.md)

## 残る制約

有限箱・有限行列・離散格子の標本を表示する。極限則と平衡の条件は作品の解題または専門背景に記載した。最大サイズの正確な標本生成は計算時間が個体や負荷で変わる。実機タッチと著者の鑑賞・承認は未確認。数学文献の参照先は仕様と個別記録に保存した。クラウドから一部の外部文献全文は取得できず、式と成立条件をモデル・検証例で照合した。

公開は [展示URL](https://kyosukehigashida.github.io/math_lab/exhibitions/crystals-of-chance/) および [対象SHAのPagesワークフロー](https://github.com/KyosukeHigashida/math_lab/actions/workflows/pages.yml?query=branch%3Amain) で確認する。
