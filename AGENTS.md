# 開発ルール
- Issue本文・コメントの最新要件を正とする。#12（SET 1）、#13（SET 2）、#14（SET 3）ごとにブランチ・原則1 PR。機能単位でコミットし、ユーザー承認前のマージ・次SET開始は禁止。
- 必読：[要件](docs/requirements.md)、[UI設計](docs/ui-design.md)、[デザイン見本](docs/design-system.html)、[依存選定](docs/qr-selection.md)、[ライセンス](docs/third-party-licenses.md)、[環境リファレンス](docs/chatgpt-development-environment.md)。
- MIT独立実装。Decimen/旧AGPLのソース・資産・HTML/CSS・WASM・プロトコル・テスト・履歴を参照・流用しない。由来不明のコードも導入しない。互換性は不要。
- 依存追加前に出典・固定版・推移依存・ライセンス・脆弱性・配布条件を確認。GPL/AGPL等は採用禁止。不明なものは保留。ロックファイルを更新し npm ci で再現する。自作MITと第三者著作権を区別しHTML内部に全文を保持。
- ChatGPTが開発・検証を担当。GitHub操作はプラグイン。直接アクセス不可ならCIを使用し、SHA-256 Git形式では環境リファレンスの手順でHEADを照合。ChatGPT/CIで実施不能な作業のみ、理由・対象ファイル・コマンド・完了条件を明記してCodexへ。物理試験はSET 3。
- 変更後は npm ci --ignore-scripts、npm run typecheck、npm test、npm run build、npm run browser（BROWSER_BIN指定）、npm audit を実行。未実行・失敗・実機未確認を区別し、CIのコミットと実測を記録。必要に応じてテスト追加。
- 2巡レビュー：要件・機能・境界、次に安全性・ライセンス・アクセシビリティ・保守性。PRに変更、関連Issue、証跡、残課題、設計判断を記載。
- 実行時ネットワーク・CDN禁止。受信データを信用しない。テスト専用入力は製品に含めない。明滅安全性が確認できない高速設定は提供しない。
