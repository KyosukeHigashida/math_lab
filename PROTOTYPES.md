# Quivarium 制作中の試作

共同作業用の保存先は `work/quivarium-prototypes`。このブランチは試作の受け渡し用です。一般展示への採用・著者承認は別途判断します。ブランチ全体を main にマージしないでください。

## 作品を探す

各リンクから `dist/index.html` を開くと、その作品の入口を読めます。Sites の保存版番号と元コミットの先頭12桁を記載しました。GitHub での変更履歴は各ディレクトリの History で確認できます。

| 作品・ソース | ディレクトリ名 | 保存版 | 元コミット |
| --- | --- | --- | --- |
| [世論の潮目](production/ideas/opinion-tides/prototype/) | `opinion-tides` | v2 | `cafcbdf40f46` |
| [論理機巧](production/ideas/logic-automata/prototype/) | `logic-automata` | v8 | `6a16cbe0985d` |
| [論理機巧 — 水の記憶](production/ideas/water-memory/prototype/) | `water-memory` | v2 | `448f269f13b0` |
| [かたちの通り道](production/ideas/linkage-atlas/prototype/) | `linkage-atlas` | v12 | `da0da2a617c4` |
| [ふたつの輪　九つの変奏](production/ideas/wheel-variations/prototype/) | `wheel-variations` | v7 | `7b968d3e75cc` |
| [かたちの余韻](production/ideas/ten-studies/prototype/) | `ten-studies` | v6 | `037368b4ef12` |
| [影の原郷 — 音の版](production/ideas/shadow-sound/prototype/) | `shadow-sound` | v9 | `7f64ba331cda` |
| [四次元に触れる](production/ideas/dimensions/prototype/) | `dimensions` | v5 | `5c3e62352b0c` |
| [輪の織りなす宇宙](production/ideas/hopf-threads/prototype/) | `hopf-threads` | v3 | `b37f8a9e9e87` |
| [選ぶのは誰？ 量化のゲーム十景](production/ideas/ten-moves/prototype/) | `ten-moves` | v5 | `0ac330f0c66d` |
| [触れる数学・十の小品](production/ideas/minimal-studies/prototype/) | `minimal-studies` | v3 | `d5d335ff002a` |

「論理機巧」は複数の物理機構と加算器、「水の記憶」は自己保持などを扱う独立した派生作です。後者の `dist/original.html` は参照用です。「四次元に触れる」のブラウザ版リンクは、共有用に同梱の `./index.html` を指定しています。ホスティングの設定ファイルは含めていません。

## 手元で開く

既存クローンのルートから、現在の作業ツリーを維持したまま別のディレクトリに展開できます。

```sh
git fetch origin refs/heads/work/quivarium-prototypes:refs/remotes/origin/work/quivarium-prototypes
git worktree add --detach ../quivarium-prototypes origin/work/quivarium-prototypes
cd ../quivarium-prototypes
python3 -m http.server 8000 --bind 127.0.0.1 --directory production/ideas
```

ブラウザで [世論の潮目](http://127.0.0.1:8000/opinion-tides/prototype/dist/)、[論理機巧](http://127.0.0.1:8000/logic-automata/prototype/dist/)、[水の記憶](http://127.0.0.1:8000/water-memory/prototype/dist/) を開けます。ほかの作品は同じ URL の作品名部分を表のディレクトリ名に置き換えます。

## 同梱テスト

リポジトリのルートで実行します。初回の共有時に Node.js 24 で確認しました。

```sh
(cd production/ideas/opinion-tides/prototype && node model.test.cjs && node flow.test.cjs)
(cd production/ideas/logic-automata/prototype && node tests/logic.test.cjs)
(cd production/ideas/water-memory/prototype && node tests/model-test.cjs)
(cd production/ideas/linkage-atlas/prototype && node test.mjs && node dual-test.mjs && node fold-test.mjs && node torus-test.mjs)
(cd production/ideas/hopf-threads/prototype && node model.test.mjs)
```

## 更新を共有する

- 着手前にリモートの最新コミットと対象作品の差分を確認します。並行作業では上記の作業ツリーで `git switch -c <作業ブランチ名>` を実行し、担当作品の変更を分けます。
- 初回の動作版、機能や見た目の変更の節目、作業を終える前に、変更があった作品だけを共有します。参照試作は `production/ideas/<slug>/prototype/` に置き、起動に必要な素材、テスト、版情報をそろえます。
- 公開リポジトリです。個人用データ、認証情報、限定共有用の設定・URL、再配布できない素材は含めません。
- 保存直前に他者の更新を照合し、強制 push を避けます。競合があれば作業ブランチを分け、両方の変更を保持します。GitHub 上で更新したパスとコミットを照合してください。

## 水の記憶・自己保持の比較（2026-12-25）

[比較 v1.1](production/ideas/water-memory/prototype/comparison/) は v2 の dist/memory.js から自己保持回路を抽出。原版ファイルは変更しません。water-memory/prototype で `node comparison/build.cjs` を実行し、comparison/index.html を開きます。同一の回路で A と B を切り替えられます。

比較の検証は同じディレクトリで `node tests/model-test.cjs && node comparison/build.cjs && node comparison/model.cjs`。Playwright と Chromium のある環境では `node comparison/browser.cjs http://127.0.0.1:8000/water-memory/prototype/comparison/`（上記サーバー使用時）。

## 水の記憶・指を離す瞬間（2026-12-26）

[自己保持 v1.2.1](production/ideas/water-memory/prototype/release/) は押下時間を直接変える独立試作。比較 v1.1 と原版は維持。上記サーバーの `/water-memory/prototype/release/` で起動。単体検証は `node production/ideas/water-memory/prototype/release/model.test.cjs`。圧力と伝播を10ms刻みで理想化し、1.54・1.55・1.56秒の分岐を再生できる。

ブラウザ検証は release/ の index.html・model.js・view.js を一時サーバーのルートへコピーし、`node production/ideas/water-memory/prototype/release/test.cjs <一時ルート>` を実行。`/check.html?375x812xtest` などで合成入力、取消、周期・定常状態、描画間隔、位置ずれを確認。検証ページは配布対象外。

## レジの列：横長LED比較 v1.0（2026-12-26）

[独立試作](production/ideas/checkout-queue-led/prototype/dist/index.html)。無音・16:1・15秒。A/Bは一人分のカゴの輪郭だけが異なる。既存の展示に変更なし。上の一時サーバーで `/checkout-queue-led/prototype/dist/` を開く。`?screen=1&cut=A`（またはB）は鑑賞のみ。`node production/ideas/checkout-queue-led/prototype/dist/model.test.cjs` で同時更新、逆走なし、両版の差分を検証。

## 円の余りと不足（2026-12-26）

[三つの実験 v6](production/ideas/paper-angle/prototype/dist/index.html) 。片側を固定した扇形の押し込み、展開、移動できるコンパス、球面・鞍形と針を連動させた円周の比較。上記のサーバーで `/paper-angle/prototype/dist/` を開く。単体試験は `node production/ideas/paper-angle/prototype/model.test.cjs`。

## 偶然のかたち（2026-12-26）

[釘とコイン v1.1](production/ideas/galton-silk/prototype/dist/index.html)。上記のサーバーで `/galton-silk/prototype/dist/` を開く。予想描画・10段の実験・経路の数え上げ・標準化・正規分布の直接操作。タップと予想描画を分離し、集計後の経路表示と狭幅配置を修正。試験手順は同梱 README.md、単体試験は prototype で node model.test.cjs。
