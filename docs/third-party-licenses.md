# 第三者ライセンス管理
自作部分はルートMIT LICENSE。第三者の固有ライセンスを置換しない。
| パッケージ | 固定版 | ライセンス（採用前確認対象） | 用途 |
| --- | --- | --- | --- |
| qrcode-generator | 1.4.4 | MIT | QR生成、配布試作に内包 |
| jsqr | 1.4.0 | Apache-2.0 | QR認識、配布試作に内包 |
| playwright-core | 1.56.1 | Apache-2.0 | 開発・テスト専用 |
| typescript | 5.9.3 | Apache-2.0 | 開発・型検査専用 |
出典は npm package/lock の resolved と upstream metadata。推移依存は package-lock.json と npm ls --all を正とする。
ビルドで配布依存の実際の LICENSE（および NOTICE があれば全文）を読み込み、著作権を含む原文をHTMLの利用者向けライセンス欄に表示。欠落した場合はビルドを失敗させ、上流の該当版の原文を確認して保管する。JSの原著作権コメントも保持。開発依存はHTMLに含めない。
DADS（#9記載の参照版β v2.18.3）公式ガイドを参照し独自HTML/CSSを作成する。公式コード・アイコン・フォント・ロゴは今回コピーしない。公式製品ではない。出典：https://design.digital.go.jp/dads/ 、https://design.digital.go.jp/dads/introduction/notices/ 。
追加時は出典・版・ライセンス全文・著作権・推移依存・既知脆弱性・配布条件をレビュー。不明/非寛容ライセンスは採用保留。CI監査結果をPRに記録し、SET 3で最終監査。
