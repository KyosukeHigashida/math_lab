# 二つの数から始める 第2期改修記録

[個別指示](2026-12-08-gpt-series-depth.md) · [作品レポート](../../../works/fibonacci-recurrence/REPORT.md)

## 鑑賞して分かったこと

改修前の Chromium では、棒の移動と次の組への持ち越しは目で追えた。初期値は毎回 1 と 1 で、別の配列が同じ操作から生まれるかを試す手段がなかった。後半は小さな片が密になり、それぞれを数えることが難しくなった。

## 体験の設計

最初の二本の棒の端を引き、それぞれの長さを1〜5の整数に調整できる。端の縫い目とは別の領域をつかむと、従来どおり下の枠へ棒を運べる。二本の色を残したまま合わせ、合計が次の右の棒に、手前の右の棒が左に移る。長い棒は細い目盛りを5片ずつまとめ、正確な長さを表示する。

一度作った列を残して、別の初期値から始め直せる。列そのものは変わるが、足して組を移す規則は変わらない。複数回試すと、同じ関係をタイル集合の分割で見つける作品と、正方形を接続して長辺を更新する作品に進める。隣接項比は別の探究に残した。

## 検証と制約

- 既定の列 1, 1, 2, 3, 5, 8, 13, 21 と、初期値 (2, 3)、(5, 1) の列を検証した。範囲外、小数、非数値の初期値を拒む。左から右へ追加順と加法を確認した。
- Chromium 1360・390・320px で初期値編集、棒の合成、色の由来、3・5への持ち越し、比較を残したリセットと解除、停止と再開、終段、MathJax、reduced motionを確認した。マウスとキーボード、390pxでタッチエミュレーションを使った。画像と操作動画のフレームを目視した。
- 表示は8項、比較は一列。狭幅で長い棒の単位片は拡大せず、数値とまとまりで確認する。実機のタッチ、スクリーンリーダー、第三者の初見鑑賞は未検証。著者評価は未記録。

## 比較資料

- 1360px [改修前](series-depth-evidence/before-1360.jpg) · [改修後](series-depth-evidence/after-1360.jpg) · [合成](series-depth-evidence/composing-1360.jpg) · [別の初期値との比較](series-depth-evidence/comparison-1360.jpg) · [操作動画](series-depth-evidence/operation.webm)
- 390px [改修前](series-depth-evidence/before-390.jpg) · [改修後](series-depth-evidence/after-390.jpg) · [合成](series-depth-evidence/composing-390.jpg)
- 320px [改修前](series-depth-evidence/before-320.jpg) · [改修後](series-depth-evidence/after-320.jpg) · [合成](series-depth-evidence/composing-320.jpg)
