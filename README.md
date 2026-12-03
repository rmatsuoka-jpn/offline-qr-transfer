# Offline QR Transfer
QRコードを使った完全オフラインのファイル・テキスト転送ツール（独立実装、MIT）。
現在はSET 1の設計・技術試作段階で、実用版ではありません。

## 対象と制約
Windows 11のデスクトップ版Edge/Chrome。送受信共通の単一HTMLを file:// で開き、インストール・サーバー・実行時通信なし。横2個QR、最大100,000,000バイト、最大20区画の手動再送、内部SHA-256検証を予定。スマートフォン、他OS、旧製品互換、永続保存・再開は初版対象外。QRは暗号化ではありません。組織の情報管理・持出しルールに従い、受信ファイルの安全性は別途確認してください。

## 開発・確認
Node.js 22以上、npm、Chrome/Chromiumを開発時のみ使用。
```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
BROWSER_BIN=/path/to/chrome npm run browser
```
Windows PowerShellでは $env:BROWSER_BIN にブラウザ実行ファイルのパスを設定し npm run browser。
docs/design-system.html はそのままブラウザで開けるダミー画面。dist/qr-probe.html は技術試作で、製品ではない。CIの set1-review artifact はレビュー用であり、正式配布のZIPではありません。

## 資料
- [開発ルール](AGENTS.md)
- [要件・受入条件](docs/requirements.md)
- [UI設計](docs/ui-design.md) / [デザイン見本](docs/design-system.html)
- [QR技術選定](docs/qr-selection.md) / [第三者ライセンス](docs/third-party-licenses.md)
- [ChatGPT開発環境の検証記録と再現手順](docs/chatgpt-development-environment.md)
- [MIT LICENSE](LICENSE)

- [SET 1検証・レビュー記録](docs/set1-verification.md) — 実測結果、スクリーンショット、未検証事項。

- [容量・速度見積もり](docs/capacity-budget.md) / [第三者レビュー対応方針](docs/set1-review-response.md)
