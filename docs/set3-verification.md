# SET 3 検証・受入記録
## 開始時点 2026-12-04
- base main d620af0eca7b70df1bf948e49a5f22caf673b3856fdc3cd42f413b6bebdc4e5d。[CI 47236637253](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47236637253) success、checkout HEAD照合、npm ci、audit 0、typecheck、9/9、build、browser、artifact成功。
- [artifact 15789641488](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47236637253/artifacts/15789641488) 取得し製品HTML 372097B、CSP script hash一致、connect-src none、MIT/Apache表示、未展開placeholderなしを確認。期限2027-03-04（API情報）。正式ライセンス監査未完了。
- 100MB論理復元5766ms、104167ブロック、SHA一致。光学実機試験ではない。
- 本体・依存・CI変更なし。実機手順補足、試験専用PSスクリプト追加。Windows PowerShell実行・物理試験未実施。Codex委譲なし。
## 実機受入（未実施）
| ID | 判定 | 証跡・環境・実測 |
|---|---|---|
| A1 | 未確認 | — |
| A2 | 未確認 | — |
| A3 | 未確認 | — |
| A4 | 未確認 | — |
| A5 | 未確認 | — |
| A6 | 未確認 | — |
| A7 | 未確認 | — |
| A8 | 未確認 | — |
| A9 | 未確認 | — |
| A10 | 未確認 | — |
## 性能記録
| 容量・モード | 壁時計秒 | B/s | SHA | CPU/メモリ | 診断・再送 |
|---|---:|---:|---|---|---|
| 1MB 通常 | — | — | 未確認 | — | — |
| 1MB 全画面 | — | — | 未確認 | — | — |
| 5MB | — | — | 未確認 | — | — |
| 10MB | — | — | 未確認 | — | — |
| 100MB | — | — | 未確認 | — | — |
## レビュー・判定
第1巡（要件・機能・境界）、第2巡（安全性・ライセンス・アクセシビリティ・保守性）は最終HEAD/実機結果で記録。初期計画ではA1–A10ゲート維持、試験補助のみ、製品の速度制限・ライセンス不変。正式版判定保留。ユーザー承認なしにマージ/リリースしない。


## 標準モード候補
初期準備HEAD 25f1ba81914a5219212e0e990002d3854ae30d1b6517f318fe1a1c8d3a93f761 のCI 47248330225 成功。標準500ms候補、実行時評価ゲート、速度切替時の待機制御、診断表示、候補専用headless回帰を追加。依存・CI設定変更なし。標準の明滅安全性・Windows実機性能は未評価で、配布用HTMLでは無効維持。追加後HEADのCIはPRで記録。


## 速度目標改定
前回HEAD 7b4420698ee0bb6079b7ccd5232baab0bf4f3dff2a76510054595a5161d785d9 CI 47249927803 failure（optionのisDisabled検査失敗）。DOM disabled属性の検査へ修正。ユーザー指定で5/15fps候補へ変更し、1fps暫定・独立安全ゲートを維持。受信は映像フレーム同期方式へ変更。候補はCI内一時HTMLでのみ有効化。新HEADの検証結果はPRに記録。実機・明滅未評価。
