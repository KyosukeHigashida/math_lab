# 公開版操作レビューへの対応

比較元の main は `841e5d948f4dc3d2dab111d3697a906851e8103d`。実装指示は [production/2026-12-08-ux-implementation-brief.md](https://github.com/KyosukeHigashida/quivarium/blob/docs/ux-review-2026-12-08/production/2026-12-08-ux-implementation-brief.md)。

## 改修前

一マスまたは二マスのタイルから始めて盤を埋め、最初のタイルを外せた。手置きの盤では満杯と残りの範囲を強調していなかった。

## 改修後

満杯時は先頭に実線、外した後は残りの範囲に破線を出す。一マス始まり・二マス始まりの双方で確認した。

Chromium 1360・390・320pxのローカルHTTPで、説明を閉じた状態から操作を再現。操作中と操作後を採取した。既存シナリオでキー操作・反復・リセットを確認した。実機タッチ、Safari、スクリーンリーダー、初見の第三者観察は未実施。[操作画像](ux-operation.jpg)
