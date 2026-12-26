# 移植資産の出典

参照コミットは `913fb6273b2bc99c1eaddcfd46b8b647cf54ece4`。 [math_platform の参照リビジョン](https://github.com/KyosukeHigashida/math_platform/tree/913fb6273b2bc99c1eaddcfd46b8b647cf54ece4)

| 資産 | 出典と変更 |
| --- | --- |
| ハノイの塔の配置 | `assets/examples/hanoi/` のモデル・ビュー・CSSをそのまま移植。点を選ぶ観察モードと最短手数の説明を保持 |
| ロボットの配置空間 | `assets/examples/robot-space/` のモデル・ビュー・CSSをそのまま移植。接触を含む禁止領域の意味とスライダーを保持 |
| 運動を元にした集合 | `assets/examples/motion-functions/` のモデル・ビュー・CSSをそのまま移植。四つの関数と同期した時刻スライダーを保持 |
| 数式 | `assets/math.js` と `assets/vendor/mathjax-3.2.2/` を移植。TeXグリフは同梱のSVGバンドルに含まれる。ライセンス・取得元・ハッシュは同梱READMEを参照 |
| 外枠と画像 | 共通の個別ページとギャラリーはquivariumで生成。落ち着いた配色・余白・操作時のフォーカスは既存の原則を採用。プレビューは移植後に実際の図を撮影 |
| 検証 | `tests/examples-model.mjs` の3作品に対応する式と不変条件を再利用。ブラウザ検証は独立マウント・キーボード・狭幅・数式の成功を確認する方法を採用 |

作品の元のディレクトリと参照コミットは変更していません。quivariumの配信に外部リポジトリ接続は不要です。

## Quivarium

採用ロゴ F（試作 e284058087f6aa18005503d3e9c7fe5b96c871bf、logo.png SHA-256 0febcc0ad17c9a4470ae75bba3703b416c4c395a9ff0e521345809e171a3adc1）。原本を保持し、丸いシンボルと文字の領域を透過素材として抽出。中央の折線は原版の SVG パス。入口は motion.js の固定端振動と減衰を移植し、自動比較と調整用 UI を省き、静止時は描画を休止する。共通ヘッダーは同じ SVG の静止形をホームリンクに使用する。
