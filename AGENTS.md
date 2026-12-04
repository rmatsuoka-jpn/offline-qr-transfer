# 開発ルール
- Issue本文・コメントの最新要件を正とする。#12（SET 1）、#13（SET 2）、#14（SET 3）ごとにブランチ・原則1 PR。機能単位でコミットし、ユーザー承認前のマージ・次SET開始は禁止。
- 必読：[要件](docs/requirements.md)、[UI設計](docs/ui-design.md)、[デザイン見本](docs/design-system.html)、[依存選定](docs/qr-selection.md)、[ライセンス](docs/third-party-licenses.md)、[環境リファレンス](docs/chatgpt-development-environment.md)。
- MIT独立実装。Decimen/旧AGPLのソース・資産・HTML/CSS・WASM・プロトコル・テスト・履歴を参照・流用しない。由来不明のコードも導入しない。互換性は不要。
- 依存追加前に出典・固定版・推移依存・ライセンス・脆弱性・配布条件を確認。GPL/AGPL等は採用禁止。不明なものは保留。ロックファイルを更新し npm ci で再現する。自作MITと第三者著作権を区別しHTML内部に全文を保持。
- ChatGPTが開発・検証を担当。GitHub操作はプラグイン。直接アクセス不可ならCIを使用し、SHA-256 Git形式では環境リファレンスの手順でHEADを照合。ChatGPT/CIで実施不能な作業のみ、理由・対象ファイル・コマンド・完了条件を明記してCodexへ。物理試験はSET 3。
- 変更後は npm ci --ignore-scripts、npm run typecheck、npm test、npm run build、npm run browser（BROWSER_BIN指定）、npm audit を実行。未実行・失敗・実機未確認を区別し、CIのコミットと実測を記録。必要に応じてテスト追加。
- 2巡レビュー：要件・機能・境界、次に安全性・ライセンス・アクセシビリティ・保守性。PRに変更、関連Issue、証跡、残課題、設計判断を記載。
- 実行時ネットワーク・CDN禁止。受信データを信用しない。テスト専用入力は製品に含めない。明滅安全性が確認できない高速設定は提供しない。

## 共通開発環境マニュアル
- [only-CGTP-manual](https://github.com/rmatsuoka-jpn/only-CGTP-manual) のREADME・AGENTSを共通方針として参照し、必要な関連資料だけ読む。本リポジトリの固有要件・試験条件・権限は本書と[個別環境リファレンス](docs/chatgpt-development-environment.md)を優先。環境変更時のみ必要範囲を差分調査する。共通側の更新は管理者の明示指示に限る。

## 本リポジトリのCI運用（#20）
- 機能単位のコミットは維持しつつ、検証可能な変更をまとめてブランチHEADを更新する。中間結果が必要ならCI完了後に次のpush。同一開発ブランチの古い自動CIはキャンセルし、main・手動実行は独立して維持する。
- 最終HEADとマージ後mainは全検証必須。キャンセル・未実施を成功扱いしない。文書配下にもデザイン試験・ビルド対象があるため本リポジトリではpaths除外なし。
- 15分timeout、標準Ubuntu、現行の試験を維持。main・手動の検証成果物は90日、開発ブランチの自動実行は7日（成功・失敗共通）。最終候補を長期保持したい場合は手動全検証または期限前に取得し、主要な根拠をMarkdownに残す。正式配布はReleases。キャンセル済み実行の成果物は保証しない。
- 本リポジトリのCI設定・採否の理由・実測証跡は個別環境リファレンス第10節。汎用的な費用管理・runner選定・キャッシュ等は共通マニュアルのGitHub Actions資料を参照。
