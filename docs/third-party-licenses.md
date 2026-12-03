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

## 取得済みの補足原文
qrcode-generator 1.4.4 のnpm tarballにはLICENSEがない（CI run 47130740864で検出）。上流の [1.4.4 package.json](https://github.com/kazuhikoarase/qrcode-generator/blob/5dbec88f2fb70a14282c9c3643524aa71478f4d0/js/package.json) と [同一コミットのLICENSE](https://github.com/kazuhikoarase/qrcode-generator/blob/5dbec88f2fb70a14282c9c3643524aa71478f4d0/LICENSE) を確認し、原文を [licenses/qrcode-generator-1.4.4.txt](../licenses/qrcode-generator-1.4.4.txt) に保存。Copyright (c) 2009 Kazuhiko Arase。npm版の固定版だけに対応する例外とし、他の版では再確認する。
ロックファイルには直接4パッケージのみ、追加推移依存なし。npm auditは初回0件（47129302334、47130740864）。

最終技術試作のビルド済みHTMLを取得して検査した結果、自作MIT、qrcode-generatorのMIT（著作権表示を含む）、jsQRのApache-2.0本文が利用者向けライセンス欄に含まれることを確認した（run 47133404559以前の同一ビルド内容）。日本語グリフ確認のためCIのOS側にNoto Sans CJK JPを導入するが、HTMLに同梱しない。CI用のパッケージは利用者の実行時依存ではない。正式配布前にはSET 3で再監査する。

第三者レビューではqrcode-generator 1.4.4のnpm版JS・保管MIT原文が上流コミットと完全一致したとの報告を受けた（レビュー対象533b753、レビュー者による独立確認）。jsQRの上流は https://github.com/cozmo/jsQR 。npm配布のApache-2.0原文をそのまま保持し、著作権表示・NOTICEの有無は正式配布前に再確認する。QRコードは株式会社デンソーウェーブの登録商標（qrcode-generatorの原著作権コメントに記載）。
