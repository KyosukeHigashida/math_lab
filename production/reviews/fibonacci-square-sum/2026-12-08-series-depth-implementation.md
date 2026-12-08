# 正方形で育つ長方形 第2期改修記録

[個別指示](2026-12-08-gpt-series-depth.md) · [作品レポート](../../../works/fibonacci-square-sum/REPORT.md)

## 鑑賞して分かったこと

改修前の Chromium では、最初の盤の隣に答えの枠と一枚だけのピースが出ていた。そのまま点線を押すと一周決まった向きに育つので、別の辺や辺長を試す機会がなかった。

## 体験の設計

正方形を一枚選んで長方形の辺に当て、次に長くなる方向を予想する。一辺1の最初の盤では四辺すべてに置ける。以降は対向する二つの長辺を選べる。大きさが違うと、候補の点線の輪郭と辺がずれて見え、配置は進まない。任意のヒントで候補と長辺を確かめられる。

置いた一枚の移動、外枠の変化、縮尺変更を順に見せる。各片の色を保ち、面積の和と同じ外枠の積を図の下辺で比較できる。最後に置いた片を直接押して剥がし、異なる向きから成長させられる。縮尺変更は図の座標にだけ適用する。長辺に対応する正方形を剥がす逆操作は、共通辺を保ったままもう一方の辺から同じ長さを引く操作として読める。

## 検証と制約

- 全8段に至る256通りを、整数の単位格子の被覆、重複、辺長と面積で検証した。両側への合法手、正方形からの四辺、誤サイズと短辺の拒否を検証した。8枚ではどの履歴でも面積は 714 = 34 × 21。
- Chromium の1360・390・320pxで初期状態、誤サイズ、左右と上下への配置、剥がし、数学表示、アニメーション中のリセットを確認した。マウスとキーボード、390pxでタッチエミュレーションを使った。画像と操作動画のフレームを目視した。
- 最大8枚では最初の単位片が小さくなる。境界線と色を保つ。9枚目以降の探索、実機のタッチ、スクリーンリーダー、第三者の初見鑑賞は未検証。著者評価は未記録。

## 比較資料

- 1360px [改修前](series-depth-evidence/before-1360.jpg) · [改修後](series-depth-evidence/after-1360.jpg) · [合わない候補](series-depth-evidence/misfit-1360.jpg) · [別方向に育てた形](series-depth-evidence/different-sides-1360.jpg) · [操作動画](series-depth-evidence/operation.webm)
- 390px [改修前](series-depth-evidence/before-390.jpg) · [改修後](series-depth-evidence/after-390.jpg) · [別方向に育てた形](series-depth-evidence/different-sides-390.jpg)
- 320px [改修前](series-depth-evidence/before-320.jpg) · [改修後](series-depth-evidence/after-320.jpg) · [別方向に育てた形](series-depth-evidence/different-sides-320.jpg)
