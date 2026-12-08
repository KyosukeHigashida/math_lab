# 関係式の彫刻・局所展開と商写像の再検証

レビュー対象は main 95200d4 の前回改修と、今回の局所窓・融合演出を入れた作業ツリー。まず旧画面をChromiumの1360pxと390pxで操作した。初期語 ab から a を足した aba に達すると、画面の半径3の外に進む辺が消え、続けて a を足せないことを再現した。

改修後は、同じ語を四手目以降まで歩ける。画面の窓が移っても、下の帯に出発点と全履歴が並ぶ。過去の文字を押すと対応する辺が太くなり、進んだ向きを矢印で見られる。今回の試用では、十手以上進んでから二歩目の b に戻り、再度先端へ移って逆元を入力できた。道の語は観察操作では変わらなかった。

同一視では、点の例を糸で結び、続いて同じ生成元をもつ辺の例を二色で示してから、点と辺が合流する。最初の試作は全クラスの糸を同時に表示し、画面中央に線が集中した。画像を確認し、先端に近い点を最大三組、辺を生成元ごとに一組に絞った。全クラスの写像は融合時に適用する。実ブラウザの一時停止・再開、途中での reduced motion 切替、手動での段階送りを確認した。

- [旧390px](../../../works/relator-sculpture/refinement-evidence/before-390.png) / [改修後390px](../../../works/relator-sculpture/refinement-evidence/after-390.png)
- [歩行履歴](../../../works/relator-sculpture/refinement-evidence/after-path.png) / [辺の対応](../../../works/relator-sculpture/refinement-evidence/after-edges.png) / [合流途中](../../../works/relator-sculpture/refinement-evidence/after-merge.png)
- [操作動画](../../../works/relator-sculpture/refinement-evidence/walk-and-fold.webm)

一度に見る地図は近傍に限られ、遠く離れた二つの先端は同じ地図には収まらない。もう一方の語を選んで移る。語を24文字までに制限する。新たな関係式を入力する機能や一般の語問題は提供しない。実機タッチ、初見の参加者による発見、著者の鑑賞は今回の作業ツリーで未検証。
