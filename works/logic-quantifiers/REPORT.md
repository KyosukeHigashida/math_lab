# すべてと、ある — 制作記録

## Phase I 改修

基準 `85fc86a5cf14bf3db7bda92141a615f785b45c96`。企画は [PR #106 の Phase I 末尾](https://github.com/KyosukeHigashida/math_lab/blob/f6d76e46488a4bf77bbb744b38f45f4f3878341f/production/ideas/logic-worlds-and-statements/SPEC.md#phase-i-改修仕様2026-12-10著者指示に基づく) の A・D・F・G。作業は `cycle/logic-quantifiers-phase-i` に分離。

### 発見と構図

敷き詰めた色片のうち、一枚が反例を作り、別の一枚が証人になる。「この一枚を変えると全部についての答えだけが変わる」という発見を、青一枚と赤一枚の場合で反対側から確かめられる。色片の大きさと位置を全モードで保つ。朱と群青の面・交互の斜めの切り口で反復を作り、黄土を現在の確認や境界に、墨を証拠に使う。

四つの文は、通常ウェイトのことば、その真下の対応式、独立した真偽欄に組んだ。式は各文に一つ。主張や性質の語句と、対応する数式の群を選択できる。部分式は `何枚目の性質か` と範囲を別欄に示す。文全体の真偽はどの表示でも常に同じモデルから求める。

「輪郭でたどる」は左上から行順の一つの探索例を示す。全称偽と存在真は、最初の反例・証人で止まる。全称真と存在偽では対象をすべて確認する。否定された全称の青は、否定文が真である証人になる。探索中にも文の真偽は即時評価する。色・範囲・文の変更は探索を中止し、表記のみの変更では進行を保つ。動き軽減では同じ確認結果を静止表示する。

制限量化は、全24枚を台集合としたまま、対角にある二つの角を直接動かして列・行の境界に合わせる。矢印キーも同じ演算。角を一致させると範囲に一枚も入らない。任意部分集合を一枚ずつ選ぶ従来の実験も残した。

### 検証と証拠

- 旧版は作業前に HTTP で Chromium の1360・390・320 CSS pxを操作。初期は青一枚、第15片を赤にして対照にした状態を同条件で比較した。
- 初期の比較 [1360px 前](evidence/phase-i/before-initial-1360.png) ・ [1360px 後](evidence/phase-i/initial-1360.png) ／ [390px 前](evidence/phase-i/before-initial-390.png) ・ [390px 後](evidence/phase-i/initial-390.png) ／ [320px 前](evidence/phase-i/before-initial-320.png) ・ [320px 後](evidence/phase-i/initial-320.png)
- 対照の比較 [1360px 前](evidence/phase-i/before-contrast-1360.png) ・ [1360px 後](evidence/phase-i/contrast-1360.png) ／ [390px 前](evidence/phase-i/before-contrast-390.png) ・ [390px 後](evidence/phase-i/contrast-390.png) ／ [320px 前](evidence/phase-i/before-contrast-320.png) ・ [320px 後](evidence/phase-i/contrast-320.png)
- [初回クリック直後](evidence/phase-i/after-color-390.png) ・ [探索途中](evidence/phase-i/during-search-390.png) ・ [探索完了](evidence/phase-i/completed-search-390.png) ・ [境界を空にした状態](evidence/phase-i/empty-320.png) ・ [赤一枚を囲った結果](evidence/phase-i/one-red-320.png)
- 数学試験は従来の4対象の全256例に加え、すべての矩形、空・赤一枚・青一枚、証人と反例で止まる探索、否定された全称と青の存在を照合する。ブラウザ回帰は通常速度で探索中の寸法と説明更新を測り、低モーション、マウス・矢印キー・Chromium のタッチ相当操作、表記の切替、数式の収まり、背景透過を確認する。
- `BROWSER=chromium CHROMIUM_PATH=/usr/bin/chromium npm run check:work -- logic-quantifiers`。ローカルFirefoxはPlaywright配布サーバーがHTTP 403で取得できなかったためPRのCIで確認する。実機タッチ・スクリーンリーダー・著者評価は未確認。

### 初回の独立批評を受けた改善

独立批評の対象 `d611b8d775eec0db32297ad55ee3c8d03913de1a` では、320×568 の初回で15枚目が途中までしか見えず、真偽欄を見るにもスクロールが必要だった。導入を短くし、補助設定を文の後方へ移した。最終の320×568では15枚目は y373–408、上二文の真偽欄は y497–519・y538–560。変色前後をスクロールなしで確認できる。[改善前の初回](evidence/phase-i/critique-before-first-view-320.png) ・ [改善後の初回](evidence/phase-i/critique-after-first-view-320.png) ・ [一手後](evidence/phase-i/critique-after-first-tap-320.png)

盤の直前の同じ案内欄で、色替え、境界の角、個別選択の三操作を案内する。角はマウス・タッチ相当のドラッグと矢印キーに対応し、制限時の各色片名は「範囲内」「範囲外」も伝える。短い制限文と最長文に割り当てた二行分、同じ幅の補助操作枠で、各表記の中で実験を切り替えても、320幅の盤・観察欄・真偽・設定・解題の位置を保った。回帰試験で三表記それぞれについて許容 1 CSS px 以内を確認した。[反復操作後](evidence/phase-i/repeated-320.png)

### ブラウザのフォント差を受けた改善

[CI 実行 48479687117](https://github.com/KyosukeHigashida/math_lab/actions/runs/48479687117) の Chromium では、320幅の「ことば」で色替えから境界に切り替えると位置検査が落ちた。実HTTPのローカルChromiumでも等幅の和文フォントに切り替え、字間を広げると、三文目が32pxから64pxに折り返されて、後続の項目が32px下がることを再現した。狭幅では三・四文目の双方に折り返し分を確保した。見かけの位置だけでなく、幅・高さも元の許容 1 CSS pxのまま測り、広めの文字に差し替えた場合も三表記から三実験への切替を検査した。ローカルChromiumの作品単位検証は成功した。

## 旧版の制作記録

2026-12-10。基準の仕様は [「世界とことば」 Phase I](../../production/ideas/logic-worlds-and-statements/SPEC.md)、統合コミット `b233bbe`。対象作品に数学モデル・描画・操作を閉じた。

## 体験と造形

一枚の例外と、一枚の証人では、列全体に対する役割が異なる。

活字見本のような色片の反復。美しさは対になる傾き、手触りは色が切り替わる短い反応、発見は最後の例外だけが全称を切り替えること。

空集合は制限範囲だけに適用した。狭幅で外周の線を減らし、罫線を盤内に留めた。

## 受入操作と記録

青一枚を赤にして四つの文を比べる。範囲を空にした後、青い一枚だけ範囲へ戻し、全称と存在の値を読む。

- [初期のPC表示](evidence/initial-1360.png) · [初期の狭幅](evidence/initial-390.png) · [操作後の対照表示](evidence/contrast-390.png)
- 数学試験。4対象の色と部分集合の全256通り。24対象の例外と証人、空の範囲と非空の世界。
- Chromiumで1360・390pxとキーボード、初期・操作直後・反復・リセット、表示切り替え、背景透過を確認。320pxはタップ相当と動き軽減を試し、横はみ出しと数式エラーがないことを確認。主要操作で作品後の解題位置が動かないことを回帰試験に記録。
- 実機タッチ、スクリーンリーダー、著者による鑑賞・承認は未確認。検証した実装SHAとCIの結果は作品PRに記録する。

### 独立批評と再評価

- [初回批評と実測](evidence/phase-i/quant-critique-initial/REVIEW.md) は `d611b8d775eec0db32297ad55ee3c8d03913de1a` の初見操作。320×568で青い色片が途中までしか見えず、境界への案内と同じ表示方式での実験切替の配置に改善を要した。
- [再評価と証拠](evidence/phase-i/quant-critique-after/REVIEW.md) は `7d1d4d7f6fcedccee85cb9052b2b793d03eef626` の独立Chromium検証。改善は1回。実タッチイベントで青い色片全体と最初の二つの真偽を同時に見て操作し、全実験・全表示で配置、境界の操作案内、所属名を再確認した。
- 再利用した設計知識。短い画面での初手は横幅だけでなく、スクロール位置0で操作対象と最初の比較結果を同時に測る。結果欄の真偽を固定したまま、探索と証拠を別の欄で示す。[初見鑑賞の品質基準](../../production/QUALITY.md#初見鑑賞レビュー)と[視覚的安定性](../../docs/INTERACTION_MOTION.md#10-操作中の視覚的安定性必須著者追加指示-2026-12-09) を適用した記録。
- 320pxでは色片の操作領域高さが35.31 CSS px。独立担当のタッチ相当試行では押せた。Chromiumのネイティブなタップ着色で一瞬だけ切替直後の朱が読みにくい場合がある。実機・読み上げ・著者の承認は未確認。

### ブラウザ間の配置差と最終確認

- 改善2 `d06ad522abf34099d452d140786ce58107f00a19`。折り返し領域を確保。独立担当が広い字形で旧版の最大32 CSS pxの移動を再現し、修正後は27ケースの移動が0になったことを確認した。[文字幅の独立再評価](evidence/phase-i/quant-critique-font-check/REVIEW.md)
- 改善3 `2c13c397ac9bc7cba916825a84fdd04c41f41deb`。設定欄は二つの操作名の大きいほうで領域を予約し、現在使うボタンだけを操作・読み上げの対象にした。独立したChromium実測では、代替フォントと長い操作名を含む84状態・72切替で盤・設定・解題の位置を維持した。320×568での最初のタップも維持した。[設定欄の独立再評価](evidence/phase-i/quant-critique-settings-check/REVIEW.md)
- 最終実装は [作品単位CI](https://github.com/KyosukeHigashida/math_lab/actions/runs/48480785004) のChromium・Firefoxを通過した。量化は計3回の改善で、独立評価の残件は最狭幅での操作領域とChromiumの一瞬のネイティブ着色。
