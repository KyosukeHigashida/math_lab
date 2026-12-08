# 同じ波で動く三つのもの 制作記録

依頼添付の第13節に対応する第1期の作品。制作の起点は `266eb5c7909ca111417a64d69e2d3148d6c633db`。[企画書](../../production/ideas/harmonic-oscillator-universality/SPEC.md)

## 数学と操作

ばねの変位、振り子の微小角、円の点の影を、同じ初期状態 `(q₀,v₀)` と無次元時間 `τ` で描く。`(q,v)` は円周上を等速で進み、`q²+v²` を保存する。位相は右から時計回りに測る。ばねと振り子を放したときは静止から始まり、円の点を動かすと速度も選べる。振り子の表示は最大0.20 radで、加速度の式を線形化している。

ばねの物体を端まで引き、次に円の点を中心から真上へ引いて再生すると、同じ振幅で開始位置と進行方向が変わる。円の半径を縮めれば振り子の角度とばねの変位も一緒に縮む。

## 六つの品質軸

|軸|確認した根拠|
|---|---|
|数学的正確性|解析解、エネルギー保存、時刻の合成、周期、位相、数値微分、入力上限をモデルテスト。三図とグラフの座標が同じ状態から得られることをブラウザでも照合。|
|着想|物理的な形に関係なく、ひとつの初期条件を三通りの仕方で設定する。具体的な変位から位相空間の座標へ目を移せる。|
|視覚表現の必然性|橙の目印で位置を追い、破線でも速度を区別する。円の点と横軸上の影を結び、一周期のグラフでは縦線がいまの時刻を示す。|
|操作の楽しさ|重りをつかむことと円の点をつかむことの違いを、同じ図を見ながら試せる。初見利用者の評価は未実施。|
|発見・驚き|円の真上から始めると変位ゼロでもばねと振り子がすぐ動く。半径を変えても一周期の横幅はそのまま。|
|美的完成度|PCで三図の上端とグラフをそろえ、狭幅では円の読み取りに使う面積を別行に確保した。著者による鑑賞は未実施。|

## 検証と記録

ローカルの Chromium で1360・390・320pxを検証。物体・重り・円の点の直接操作、390pxでの模擬タッチ、フォーカスと矢印キー、再生・停止、再生直後のリセット、動きの低減設定、数式、横はみ出しを確認した。狭幅で数式を開いた際に補助 MathML が画面を広げたため、数式を短く分け、図だけに寸法指定を適用し、補助 MathML が解説欄の外へはみ出さないようにした。

- 初期画面 [PC](../../production/reviews/harmonic-oscillator-universality/evidence/initial-1360.png)・[390px](../../production/reviews/harmonic-oscillator-universality/evidence/initial-390.png)・[320px](../../production/reviews/harmonic-oscillator-universality/evidence/initial-320.png)
- 位相を変えて再生し、停止した状態 [PC](../../production/reviews/harmonic-oscillator-universality/evidence/synchronized-1360.png)・[390px](../../production/reviews/harmonic-oscillator-universality/evidence/synchronized-390.png)・[320px](../../production/reviews/harmonic-oscillator-universality/evidence/synchronized-320.png)
- [操作動画](../../production/reviews/harmonic-oscillator-universality/evidence/operation-390.webm)
- [一覧画像](preview.png)は実際に位相を編集し再生した状態から撮影。

減衰、外力、大振幅の振り子は対象外。グラフは解析解の一周期を表示し、再生カーソルが左端に戻る。ブラウザテストでスクリーンリーダーの読み上げ、実機のタッチ、Firefoxは未確認。
