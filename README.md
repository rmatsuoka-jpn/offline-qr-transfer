# Offline QR Transfer
QRコードを使った完全オフラインのファイル・テキスト転送ツール（独立実装、MIT）。
SET 2の実機検証用プレビューです。正式版ではありません。

## 対象と制約
Windows 11のデスクトップ版Edge/Chrome。送受信共通の単一HTMLを file:// で開き、インストール・サーバー・実行時通信なし。横2個QR、最大100,000,000バイト、最大20区画の手動再送、内部SHA-256検証を実装。スマートフォン、他OS、旧製品互換、永続保存・再開は初版対象外。QRは暗号化ではありません。組織の情報管理・持出しルールに従い、受信ファイルの安全性は別途確認してください。

## 開発・確認
Node.js 22以上、npm、Chrome/Chromiumを開発時のみ使用。
```sh
npm ci --ignore-scripts
npm run typecheck
npm test
npm run build
BROWSER_BIN=/path/to/chrome npm run browser
```
Linuxでローカル実行する場合は `LANG=C.UTF-8` を設定（日本語ファイル名のブラウザ試験用）。
Windows PowerShellでは $env:BROWSER_BIN にブラウザ実行ファイルのパスを設定し npm run browser。
docs/design-system.html はそのままブラウザで開けるダミー画面。dist/qr-probe.html は技術試作で、製品ではない。dist/offline-qr-transfer.html は実機検証用プレビュー。CIの transfer-review artifact は検証用ZIPであり、正式配布はHTML単体とする。

## 資料
- [開発ルール](AGENTS.md)
- [要件・受入条件](docs/requirements.md)
- [UI設計](docs/ui-design.md) / [デザイン見本](docs/design-system.html)
- [QR技術選定](docs/qr-selection.md) / [第三者ライセンス](docs/third-party-licenses.md)
- [ChatGPT開発環境の検証記録と再現手順](docs/chatgpt-development-environment.md)
- [MIT LICENSE](LICENSE)

- [SET 1検証・レビュー記録](docs/set1-verification.md) — 実測結果、スクリーンショット、未検証事項。

- [容量・速度見積もり](docs/capacity-budget.md) / [第三者レビュー対応方針](docs/set1-review-response.md)

## プレビューの使い方
1. 送受信それぞれのWindows 11 Edge/Chromeで同一のHTMLを開く。送信側でファイルまたはテキストをラジオで選び、「ファイル選択」または「テキスト入力」から適用して送信開始。
2. 受信側でカメラを選び開始。中央ガイドをQR間に合わせ、左右QR全体を各半面に入れる。片側だけなら自動反転を利用。
3. 不足区画は番号を送信側で選択し「再送開始」。完了後はSHA-256照合成功を確認して保存／コピーを明示操作。
4. 実機性能・明滅安全性は未確認。安定1ペア/秒のみ提供、標準/高速は無効。100MBは論理上限であり、所要時間や実機完遂を保証しない。違和感があれば停止する。
- [独自プロトコル](docs/protocol.md)
- [SET 2検証記録](docs/set2-verification.md)
- [実機受入試験手順](docs/acceptance-test.md)
