# 視点を変えるときに同じ対象の印を残す

- IDは `leave-a-reference-during-view-changes`。分類は再利用可能な表現技法。
- 出典は2026-12-11 JST の「偶然が彫る結晶」独立 Chromium 実操作。一次制作記録は [射影 01](https://github.com/KyosukeHigashida/quivarium/blob/e9ce27dac28cd8cced578effe06e2a811d07cabb/works/plane-partition-projection/REPORT.md)、[経路 06](https://github.com/KyosukeHigashida/quivarium/blob/bff17ae2621724f064a6c9e9edc82aef44e06e96/works/lozenge-nonintersecting-paths/REPORT.md)、[端の拡大 10](https://github.com/KyosukeHigashida/quivarium/blob/a4c501e614e48ced46f8a22fa80567fd963ebf3b/works/arctic-edge-airy/REPORT.md)。
- 観察した事実。1360pxと390pxで、射影の途中に同じ面の白い輪郭を追えた。菱形から経路へ切り替える作品では重ね合わせを任意の長さで保ち、選んだ帯を確認した。固有値の端の拡大では、切替途中も同じ時刻と最上端の粒子が残った。いずれも同一モデルで表示の幾何だけが変わる場面。
- 適用範囲。二つの表現の間で対象の一意な対応が定義できる場合は、対応する数学的IDを両側で使い、図の中に絞って印を残す。操作前後の形の差が大きい場合やモデルも同時に変える操作では、どの対応が保証できるかを先に定める。図形の変形自体が比較の軸なので、パレット変更やシードの更新は同時に行わない。
- 検証は実測済み。個別の中間画像と作品単位ブラウザシナリオに、同じ面、帯、時刻が保存された状態がある。複数対象を同時に強調し、視線誘導に与える影響を比較する試験は未実施。
- 関係。既存の [接近する二点を共通目盛と差の拡大で読む](magnify-near-equality.md) は量の差と符号に焦点を当てる。この記録では対象の同一性を作品間で照合した。[運動の現行規約](../../../docs/INTERACTION_MOTION.md) にある対象追跡の事例として参照する。
- 更新日 2026-12-11 JST。著者の承認と一般の鑑賞者での追跡しやすさは未確認。
