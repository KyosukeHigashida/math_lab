# 公開版操作レビューへの対応

比較元の main は `841e5d948f4dc3d2dab111d3697a906851e8103d`。実装指示は [production/2026-12-08-ux-implementation-brief.md](https://github.com/KyosukeHigashida/quivarium/blob/docs/ux-review-2026-12-08/production/2026-12-08-ux-implementation-brief.md)。

## 改修前

最小円盤を中央へ運び、次に地図の隣接点を押すと、既存の合法手表示と盤面・地図の同期が働いた。

## 改修後

合法な棒と点に丸・三角・四角を共通表示。盤から中央へ移動し、次に地図から右へ移して、どちらの手でも両図の「元」「先」を確認した。

Chromium 1360・390・320pxのローカルHTTPで、説明を閉じた状態から操作を再現。操作中と操作後を採取した。既存シナリオでキー操作・反復・リセットを確認した。実機タッチ、Safari、スクリーンリーダー、初見の第三者観察は未実施。[操作画像](ux-operation.jpg)
