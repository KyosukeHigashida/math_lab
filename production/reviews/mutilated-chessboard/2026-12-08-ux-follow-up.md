# 公開版操作レビューへの対応

比較元の main は `841e5d948f4dc3d2dab111d3697a906851e8103d`。実装指示は [production/2026-12-08-ux-implementation-brief.md](https://github.com/KyosukeHigashida/quivarium/blob/docs/ux-review-2026-12-08/production/2026-12-08-ux-implementation-brief.md)。

## 改修前

角を抜いた盤で残数を開いて5と6に一枚置いた。数と粒の移動は既存版で動作した。

## 改修後

残数を開くと空きマスに白黒各色の粒が出る。埋まった二マスには破線の大きな輪が現れ、白黒が一つずつ減る場所を盤で確認した。

Chromium 1360・390・320pxのローカルHTTPで、説明を閉じた状態から操作を再現。操作中と操作後を採取した。既存シナリオでキー操作・反復・リセットを確認した。実機タッチ、Safari、スクリーンリーダー、初見の第三者観察は未実施。[操作画像](ux-operation.jpg)
