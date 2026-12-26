# SHIFT-B 再構築の検証

見本は [PR #184](https://github.com/KyosukeHigashida/quivarium/pull/184) の [SHIFT-B.html](../../../../production/ideas/2026-12-11-fourier-gallery/SHIFT-B.html)。制作着手前に Chromium の 1360×900 と 390×844 で開き、点数、周波数、面、シフト、その場での回転を操作した。各比較画像の左が見本、右が展示ページ内の作品。画面の寸法を揃えて撮影し、1360px の画像のみ保存時に半分に縮小した。

| 状態 | 1360×900 | 390×844 |
| --- | --- | --- |
| 初期 | [画像](chromium-1360-initial.png) | [画像](chromium-390-initial.png) |
| 面なし | [画像](chromium-1360-no-face.png) | [画像](chromium-390-no-face.png) |
| シフト途中 | [画像](chromium-1360-shift-mid.png) | [画像](chromium-390-shift-mid.png) |
| シフト着地 | [画像](chromium-1360-shift-end.png) | [画像](chromium-390-shift-end.png) |
| 回転途中 | [画像](chromium-1360-rotate-mid.png) | [画像](chromium-390-rotate-mid.png) |
| 回転着地 | [画像](chromium-1360-rotate-end.png) | [画像](chromium-390-rotate-end.png) |
| 同じ操作の連続撮影 | [動画](chromium-1360-motion.mp4) | [動画](chromium-390-motion.mp4) |

- 図、上下の数式欄、操作と周波数列の位置を見本に揃えた。最下段の2pxの差を修正して再撮影した。フォントによる文字組みの高さの差を吸収し、図の表示寸法が変わるたびに描画解像度を揃えるようにした。用紙の粒状表現を外し、展示の背景を透過している。数式の表示には展示共通の SiteMath を使用した。
- モデル試験は点数2〜64で、両方向における二つの軌道の終点一致と周期を確認する。作品固有のブラウザ試験は同寸法の見本と初期・面なしの描画を照合し、二つの運動の途中描画と着地、操作部の位置、再生停止、逆手、周期、周波数と点数の端、背景の透過を確認する。ローカルの Firefox は配布先が HTTP 403 を返したため、Firefox の作品固有試験は PR の CI で確認する。
- 独立批評ではスマートフォンで図を縦に触るとページがスクロールできない問題を発見した。縦方向のスクロールを許可し、実タッチ入力で縦スクロール、周波数を変える横ドラッグ、その直後の一手進むタップまで再検証した。初期の朱領域は390pxで輪郭の外接枠が一致し、面積の画素比較（IoU）は0.9997だった。
- 本記録はAIによる実操作と独立批評の記録。著者による鑑賞・評価は別途行う。
