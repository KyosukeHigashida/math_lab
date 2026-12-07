# math_lab — 数学実験室

図を動かしながら数学の構造を眺める、独立した作品ギャラリーです。初期作品は、ハノイの塔の配置、ロボットの配置空間、運動を元にした集合です。

## ローカルプレビュー

Node.js 22以降とPython 3で起動できます。

```sh
npm run build
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

[http://localhost:3000/](http://localhost:3000/) を開いて作品を選びます。ビルドと通常の閲覧にはnpmでの依存インストールが不要です。

## 作品を追加する

[AGENTS.md](AGENTS.md) を読み、`works/<slug>/` に作品を置いてビルドします。分野と作品一覧は自動で更新されます。現行の設定ではbootstrapブランチへのpushで検証のみを実行し、Pages公開はmainでの明示的な手動操作です。 [作品追加と検証の詳細](docs/ARCHITECTURE.md)
