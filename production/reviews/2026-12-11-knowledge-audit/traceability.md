# 要求トレーサビリティと再発原因

ソースの優先は、現行の実行設定・現行規約、対象版で採用された個別仕様、当時のレビュー・提案。著者指示と記載されたPRや翻訳文は、取得できた記録として扱った。生の会話は未提供。回帰欄は現行のファイルまたは対象版の報告との照合であり、今回のブラウザ再実行結果とは区別する。

| ID・過去要求と出典 | 記載先・制作時の取得 | 実装への反映と回帰防止 | 嗜好の扱い |
| --- | --- | --- | --- |
| T01 数学対象を直接触り外部UIを絞る。著者指示のGPTによる翻訳 [18作品改修](../2026-12-08-author-overhaul.md) | あり。AGENTS → DESIGN_GUIDELINES／運動 §§2–4、QUALITY | ハノイ等の作品内ビューと操作シナリオが代表例。ボタン数や初見の自然さに一律のテストはない | 共通原則化済み。対象版の造形評価を嗜好として保持 |
| T02 通常操作中に説明・外枠を安定させる。著者のスライドパズル報告、[安定性監査](../2026-12-09-visual-stability-audit.md)、[PR #49](https://github.com/KyosukeHigashida/quivarium/pull/49) | あり。AGENTS → 運動 §10 → QUALITY | スライドパズル等でレイアウトとスクロールの回帰、再生UIの表示・寸法監視。後続のずれはT03/T04 | 必須条件 |
| T03 中点の織機の再生状態で外枠と解題がずれないこと。[PR #141](https://github.com/KyosukeHigashida/quivarium/pull/141) | 共通 §10 の既存要求。個別の二行分の寸法は修正CSSとPR | fbc8987 で二行分の高さを確保、作品シナリオで状態欄・図を観測。報告では Firefox 1360px で14.4px変動 | 回帰防止の実装判断 |
| T04 確率の運搬屋の凡例と作品範囲が輸送時に伸縮しないこと。[PR #142](https://github.com/KyosukeHigashida/quivarium/pull/142) | 共通 §10。凡例に固有の条件はPR・シナリオ | 664b756 で凡例を独立行とし、位置・寸法を作品シナリオに追加。報告では Firefox／Chromium 全体検証で17px変動 | 回帰防止の実装判断 |
| T05 外周の背景連続を全作品に保証。[PR #59](https://github.com/KyosukeHigashida/quivarium/pull/59)・[実装 #60](https://github.com/KyosukeHigashida/quivarium/pull/60) | あり。AGENTS → 運動 §11 | 589580a で共通および固有の白面を除去。tests/work-background と共通ランナーにCSS・SVG・Canvasの負例、作品操作は個別シナリオ | 背景の必須条件。盤面の塗りは役割に依存 |
| T06 交通流で車と渋滞後端を追い分け、発生・伝播・消失を観察。[仕様 #65](https://github.com/KyosukeHigashida/quivarium/pull/65)・[実装 #66](https://github.com/KyosukeHigashida/quivarium/pull/66) | あり。交通流 work.json と索引 → MECHANISM_SPEC、REPORT | 同時更新の Rule 184/NaSch、車ID、履歴、選択車と後端が model/view/media にある。モデル試験、途中・狭幅・入力のシナリオあり | 青／橙は個別の造形。一般化の承認は未確認 |
| T07 交通流の12・15台を同条件で初見から再現できる導線。[批評試行](../traffic-pulse/2026-12-10-math-critique-pilot.md) §評価 | 比較条件は MECHANISM_SPEC と REPORT。短い導線の追記は批評案 | プリセットと台数変更は別操作で結果も異なる。既存の操作・数理試験と、初見が迷わず導線を見つけることは別。後者の受入および改善採用は未確認 | 個別UX観察。著者指示・承認は未確認 |
| T08 鏡の素地を標準とし柄の比較、距離100を可能に。[PR #67](https://github.com/KyosukeHigashida/quivarium/pull/67) | あり。affine-weyl-a2 の SPEC 追加指示、REPORT、知識索引から照合 | 6柄と距離18/60/100、モデルの独立BFS照合、操作シナリオと描画計測の記録。実機性能は未確認 | 素地は版付き個別嗜好の候補。距離は作品受入 |
| T09 数学的に関連しても論理各作品は実装上独立。[合意の明文化 #68](https://github.com/KyosukeHigashida/quivarium/pull/68) | あり。AGENTS、ARCHITECTURE、命題論理 SPEC | 作品別のモデル・シナリオ配置で確認。すべての作品間 import を拒む専用回帰は今回確認できず | 設計合意 |
| T10 証明の工房の型付き接続、仮定、自由制作。[PR #74](https://github.com/KyosukeHigashida/quivarium/pull/74) と [#81](https://github.com/KyosukeHigashida/quivarium/pull/81) | あり。SPEC → TYPED_BLOCKS / MINIMAL_CONNECTIONS / STRING_DIAGRAM。数学体系と11題を維持し操作は後継あり | 作品内の独立検証器、型不一致・境界漏れ・循環等の試験。組み木の造形を現行要求とすると誤り | 数学要件と当時の造形を分けて記録 |
| T11 連続した配線、実寸連動、専用ボタンなしの直接タップと切断。[PR #102](https://github.com/KyosukeHigashida/quivarium/pull/102)・[#103](https://github.com/KyosukeHigashida/quivarium/pull/103)・[#105](https://github.com/KyosukeHigashida/quivarium/pull/105)・[#112](https://github.com/KyosukeHigashida/quivarium/pull/112) | あり。STRING_DIAGRAM_REVISION §§10–11 → unified のレビューとSHA | 5197c7d、作品内試験と Chromium 1360/390/320で端子・タップ・線・寸法を検証した記録。密配置全域・物理端末は未確認 | 鑑賞を妨げる可視IDや背景の指摘は版付き嗜好の候補。タップ契約は個別受入 |
| T12 Fourier 四作品間の独立、指数函数と縫い目の可逆比較。[展示 #120](https://github.com/KyosukeHigashida/quivarium/pull/120)・[作品 #121](https://github.com/KyosukeHigashida/quivarium/pull/121) | あり。日付付き Fourier SPEC → 展示／作品 slug と対応PR | 展示導線、各作品内のモデルと操作検証。#121 では一点照合・指数函数・モーフィングの記録 | 特定展示で採用した数学と造形 |
| T13 13作品の AI 検証と著者鑑賞を区別、Schur の途中を観測。[総合 #140](https://github.com/KyosukeHigashida/quivarium/pull/140) | AGENTS の制作情報、crystals-of-chance/PROGRESS と関連レビュー | work.json の検証記録、生成器の別表示、Schur シナリオを操作前からブラウザ内記録に変更。著者評価の真偽は自動判定外 | 評価の来歴に関する契約 |

## 再発の分類と根拠

| 問題 | 分類 | 観測と判定限界 |
| --- | --- | --- |
| ちらつき・再生中の外枠変動（T02–T04） | **4 実装時の反映漏れ、5 レビュー・テストでの検出漏れ** | 既存の §10 と 30作品監査が存在。#49 は余白を予約しても停止ボタンが途中で出現・消失する実装を特定。#141/#142 は長い状態文・凡例で必要高さを確保しなかった。全体回帰が検出したので検証全体は機能。従来の局所観測がその要素・条件を十分カバーした証拠はなく、当時のエージェントが仕様を読んだかは不明 |
| 背景不連続（T05） | **1 仕様の欠落、5 検出漏れ**（明文化前） | #59 の必須化と #60 の負例検査導入が順に追える。CSSだけでなく描画面も原因。現在の標本から継続再発は確認していない |
| 交通の台数比較の再現性（T06–T07） | **5 検出漏れの可能性** | 既存試験と仕様は初期条件を区別。独立批評が別経路を試した結果、初見の混同を観察。比較導線に関する必須条件の欠落と判断するには、著者採否と初見追試が必要 |
| 証明の工房で繰り返した接続・造形・操作の改修（T10–T11） | **1 と4の候補を項目別に保留** | #74/#105 は新たに具体化した入力契約。#103 は狭幅のハンドル遮蔽と配線の記号横断を独立レビューで検出して修正。規約の読み落としや既承認設計への違反が各回の原因だった証拠はない |
| 関連資料の取りこぼし（今回の理解度試行） | **2 取得の失敗**（取得が期待された資料） | 複素ベクトル案は既存作品メタデータまで取得し、Fourier企画を取得しなかった。歴史上の実装不具合への因果は未確認 |
| 公開手順の複数解釈（静的 S01） | **3 仕様の誤解につながる条件** | 現行CIとの矛盾を試行Cが解消。誤解による再公開の実例は未確認 |

改善案は観測した原因に対応付けた。原因を特定できない項目は、候補と追試条件のまま扱う。
