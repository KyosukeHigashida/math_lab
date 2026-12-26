# 公開版操作レビューへの対応

比較元の main は `841e5d948f4dc3d2dab111d3697a906851e8103d`。実装指示は [production/2026-12-08-ux-implementation-brief.md](https://github.com/KyosukeHigashida/quivarium/blob/docs/ux-review-2026-12-08/production/2026-12-08-ux-implementation-brief.md)。

## 改修前

段階ボタンを順に押した。旧版は記録の下までスクロールすると運動図が画面外に出た。

## 改修後

3つの運動と波形の間に段階を置き、中心・振幅・周期・位相の対応部位を順に強調する。各操作の直後に3図と波形が同じ900pxの視野に収まった。

Chromium 1360・390・320pxのローカルHTTPで、説明を閉じた状態から操作を再現。操作中と操作後を採取した。既存シナリオでキー操作・反復・リセットを確認した。実機タッチ、Safari、スクリーンリーダー、初見の第三者観察は未実施。[操作画像](ux-operation.jpg)
