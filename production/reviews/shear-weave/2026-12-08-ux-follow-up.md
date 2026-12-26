# 公開版操作レビューへの対応

比較元の main は `841e5d948f4dc3d2dab111d3697a906851e8103d`。実装指示は [production/2026-12-08-ux-implementation-brief.md](https://github.com/KyosukeHigashida/quivarium/blob/docs/ux-review-2026-12-08/production/2026-12-08-ux-implementation-brief.md)。

## 改修前

比較を有効にして再生。既存の白い参照模様と金のマスが動いた。再生が手順カードの下にあるため、布を見ながら押しにくかった。

## 改修後

再生と比較を布の上に移し、カードを短くした。比較の同じ一マスの頂点を、現在は丸、基準は点線の四角で示す。一手目と二手目で同じ頂点を追えた。

Chromium 1360・390・320pxのローカルHTTPで、説明を閉じた状態から操作を再現。操作中と操作後を採取した。既存シナリオでキー操作・反復・リセットを確認した。実機タッチ、Safari、スクリーンリーダー、初見の第三者観察は未実施。[操作画像](ux-operation.jpg)
