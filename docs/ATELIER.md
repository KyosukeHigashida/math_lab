# math_lab Atelier

`main` は一般公開、`develop` は作者向け鑑賞。同じ `KyosukeHigashida/math_lab` を使う。**GitHubリポジトリは公開で、develop・作業ブランチ・PRのソースや制作記録も閲覧可能。** Atelier が守るのは配信先へのアクセスと、未承認作品が本番に混ざらないこと。資格情報と非公開の個人情報はソース、PR、制作記録、ログに書かない。

## 制作と同期

1. `git fetch origin main develop` を実行する。mainに新しい変更があれば `git switch -c sync/main-<日付> origin/develop` と `bash atelier/sync-develop.sh` で同期ブランチを作る。競合は対象作品担当と解消し、develop宛てPRをマージコミット方式で取り込む。同期をsquashするとmainとの祖先関係が失われる。公開済みの作品と完全に一致する場合だけ、スクリプトがそのAtelierマーカーを削除する。未公開の変更は保持する。
2. `git worktree add -b works/<slug>-<識別子> <作業パス> origin/develop` で作品ごとに分ける。作品の実装や資産は `works/<slug>/`、共通ギャラリー画像が必要な場合は `assets/gallery-previews/<slug>.jpg` に置く。複数作品は実行時に指定された並列数以内で制作する。共通変更は作者が別途レビューし、mainから同期する。
3. 独立した実操作批評と再検証を終えたコミットを版とする。後続コミットで `works/<slug>/atelier.json` に記録を追加する。版はテストしたコミットの完全なSHA。developへの作品PRはマージコミット方式を使い、検証したSHAを祖先に残す。次の例の値は実際の観察と検証結果で置き換える。

```json
{
  "kind": "revision",
  "createdAt": "2026-12-10T02:14:00+09:00",
  "revision": "0123456789abcdef0123456789abcdef01234567",
  "pr": 123,
  "review": "独立担当が実操作した条件、結果、原記録への参照",
  "improvements": "指摘への対応と再検証の結果",
  "unresolved": "保留事項や未検証条件"
}
```

4. 新作は `kind: "new"`。PR番号が決まるまでは `pr` を省略できる。既存の差分CIが通ったPRだけをdevelopにマージする。Atelier配信ジョブは検証済みSHAを使い、成功時にActionsのサマリーに実URLを返す。失敗時は失敗ステップ・SHA・原因・次の確認点を台帳へ記録する。
5. ログイン後のギャラリーの「新作・改修版」から作品を開いて操作できる。制作担当も権限が許す場合は認証済みブラウザで実URLを確認する。HTTPの配信チェックだけの場合は、実操作済みとして数えない。

## 夜間の実行と記録

例として `$math-cycle で2作品、並列2件、試行4件` と指示する。指定がなければ企画10件・完成3件・並列2件・各改善1回・4時間・試行5件。

- `node atelier/cycle-progress.mjs init production/nightly/<run>/progress.json '{"target":2,"parallel":2,"attempts":4}'` で台帳を初期化する。統括担当だけが台帳を書き込む。
- `node atelier/cycle-progress.mjs event <台帳> '{"type":"start","id":"hanoi"}'` として開始し、`checkpoint`・`fail` では `id` と `note` に成果や原因と根拠を保存する。中断時は `{"type":"interrupt","reason":"…"}` を記録する。`status <台帳>` で完成数と次の着手可否を確認できる。
- `complete` は `id`、`revision`、`url`、`record` と、実際に確認した `implemented`、`testsPassed`、`independentBrowserReview`、`reverified`、`deployed`、`liveBrowserVerified` が揃ったときに記録する。
- 候補と選択理由は `production/nightly/<run>/`、仕様は `production/ideas/<id>/`、版別の実操作・改善・作者判断は `production/reviews/<slug>/` に保存する。複数作品に適用できる仮説は既存の `production/knowledge/entries/` に出典と限界を添える。朝の報告は鑑賞URLを先に置き、未確認の利用量や原因を推測しない。

## 作者による個別公開

作者は対話で作品IDと鑑賞した版を指定する。対象版が入ったdevelopのコミットを確定し、公開用の作業を作者の認証で行う。

1. 最新のmainを取得し、`git switch -c release/<slug> origin/main`。
2. `bash atelier/promote.sh <slug> <承認した版を含むdevelopのSHA>`。対象作品と作品固有のギャラリー画像だけをステージする。Atelierマーカー、他の作品、制作記録は公開PRへ取り込まない。develop全体をmainへマージしない。
3. ステージ差分と、作品が参照する他の公開済みページを確認する。公開PRの本文に承認出典、作品、develop SHA、レビュー時点の版を記録する。作者が必須チェックの通ったPRをマージする。本番デプロイは `github-pages` の作者承認を待つ。手動公開の場合も作者が `main` で `publish=true` と完全な `approved_sha` を指定する。
4. 本番のURLと公開SHAを確認する。次のサイクルでmainをdevelopへ同期する。

## 初回の権限・認証設定

1. 作者がGitHubの Rulesets で `main` と `develop` を保護する。両方にPR経由、必須チェック `check`、強制更新・削除禁止を設定する。mainには別のルールセットで更新を制限し、作者だけがPR経由で更新できるバイパスを設定する。CIのルールセットにはそのバイパスを付けない。developの制作IDに保護のバイパスを付けない。同期のためdevelopでマージコミットを許可する。
2. `github-pages` 環境の配信ブランチはmainのみ、必須レビュー担当は作者のみ、管理者によるスキップは無効。作者がPRのマージと環境承認を兼ねる場合は自己承認禁止を有効にしない。設定を確認してからリポジトリ変数 `PRODUCTION_APPROVALS_ENABLED=true` を設定する。現行ワークフローには作者レビューが必須でないため、保護の設定を先に行う。
3. 制作専用の非管理者GitHub Appに、このリポジトリの Contents・Pull requests の書き込みと必要な読み取りのみを許可する。Workflows、Administration、Actions書き込み、Deploymentsを付与しない。現行Codex CLIの作者・管理者認証を夜間ジョブで使わない。ルールセットや環境保護を契約上強制できなければ、自動反映は無効のままにする。
4. CloudflareにAtelier専用カスタムホストを用意し、Zero Trust Accessでパスを限定しない自己ホスト型アプリを作る。Allowは作者のメール、Service Authは配信検証の専用トークンに限定する。Bypassを設定しない。Cloudflare Workers Static Assetsが静的配信を担い、Workerは全パスでトークンの署名・発行者・audience・有効期限を検証する。設定はカスタムホスト一つのみで、`workers.dev` とバージョンプレビューを無効にする。Cloudflare APIトークンはAtelierの配信に必要なゾーン・アカウント権限だけを持たせる。認証設定の変更権限は含めない。
5. GitHubの `atelier-deploy` 環境を作り、配信ブランチをmainのみに限定する。環境Secretsに `CLOUDFLARE_API_TOKEN`、`ATELIER_ACCESS_ID`、`ATELIER_ACCESS_SECRET`、Artifact暗号化の秘密鍵 `ATELIER_ARTIFACT_PRIVATE_KEY` を登録する。環境Variablesに `CLOUDFLARE_ACCOUNT_ID`、`ATELIER_HOST`、`ACCESS_TEAM`、`ATELIER_AUD` を登録する。`ATELIER_HOST` はActionsの環境URL表示のためリポジトリ変数にも登録する。
6. Artifact専用のGPG鍵（暗号化サブキーつき、CI用なのでパスフレーズなし、他用途と共用しない）を用意する。`gpg --armor --export <鍵ID>` の公開鍵をリポジトリ変数 `ATELIER_ARTIFACT_PUBLIC_KEY` に、`gpg --armor --export-secret-keys <鍵ID>` の出力は前項の環境Secretに登録する。Actionsの一般公開リポジトリに置く成果物は暗号化済みアーカイブのみ。developで検証したソースのビルドは秘密を持たないジョブで行う。配信ジョブではmainのWorkerと設定スクリプトのみ実行し、サニタイズした静的ファイルを配信する。
7. 作者が変更をmainに反映し、そこからdevelopへ同期する。保護・Access・別名無効化の設定を確認後、リポジトリ変数 `ATELIER_ENABLED=true` を設定し、検証済み作品のdevelop向けPRをマージする。配信後、未ログインのスマートフォン・PC、HTML・JS・画像の直接URL、旧ホスト・別名・プレビューURLから取得できないことと、ログイン後の実操作を確認する。Actionsの自動確認は登録ホストで実行される。

## 現行の調査結果

- 調査開始時の公開mainは `f75d022`。実装ブランチは、作業中に更新された `b233bbe` を取り込んだ。GitHub PagesのワークフローとURLは現行のまま使う。調査時点ではmainの保護と必須レビュー環境がなく、developは存在しなかった。現在のCodex CLIの認証は作者のADMIN権限で、Cloudflare配信用資格情報は提供されていない。
- [夜間制作報告](../production/nightly/2026-12-10/REPORT.md) の実行は、PR #82 の `873295203561697355df26f895e08f6603ac9a6d` からSkillを読んだ。既定と起動文が1作品で、再検証で停止し、レビュー用PRの先の反映を禁じていた。実作業は約16分で、利用枠不足の記録はない。トークン消費・請求は計測不能。Firefoxの配布先には403があり、ローカルの独立レビューはChromiumだった。
