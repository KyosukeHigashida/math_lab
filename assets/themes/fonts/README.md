# 展示用フォント

Zen Kaku Gothic New Regular 400 と Cormorant Garamond のラテン文字をローカルで配信する。上流は Google Fonts リポジトリの ofl/zenkakugothicnew と ofl/cormorantgaramond。各フォントの SIL Open Font License 1.1 を同梱する。

静的配布の容量を抑えるため、Zen Kaku Gothic New は現行の作品題名・案内等に含まれる字、仮名、ASCIIを抽出した。新作や未収録の字はシステムの日本語ゴシックにフォールバックする。Cormorant Garamond は U+0020–00FF の可変ウェイトに絞った。加工には fonttools の pyftsubset を使い、WOFF に圧縮した。
