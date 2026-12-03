# QR技術選定（SET 1）
## 候補比較
生成：qrcode-generator 1.4.4（MIT、純JS・依存なし、byte modeの変換を明示、既成ブラウザJS）を暫定採用。qrcode 1.5.4（MIT、Uint8Array/Bufferのbyte segment、便利な描画API、推移依存あり）を代替候補とする。前者は最小の構成で単一HTML化しやすい。速度/容量の優位性は未測定。
認識：jsQR 1.4.0（Apache-2.0、純JS、binaryData、単一検出）を左右ROIで2回実行する。代替は @zxing/library（Apache-2.0、バイナリ取り出しの確認・複数検出APIの検討が必要）と Chromium BarcodeDetector（ネイティブ、複数検出可能だが対象OS/ブラウザでの提供状況に依存しrawValue中心）。候補の非採用ライブラリはインストールしない。速度比較は採用構成の実測のみ、他候補の優劣は断定しない。
出典：https://www.npmjs.com/package/qrcode-generator 、https://www.npmjs.com/package/qrcode 、https://www.npmjs.com/package/jsqr 、https://www.npmjs.com/package/@zxing/library 。
## 試作条件
白地黒、余白4モジュール、整数ピクセル、誤り訂正M、固定versionではなく自動。256バイトの決定的なバイナリ（0–255を含む）、左右別内容、複数フレームで切替、両側・左のみ・右のみ・左右反転・空白を検証。ROIは画像中心で分割（物理位置でありA/Bではない）。QRが境界を跨ぐ場合は認識失敗し得るため、本体ではカメラガイド・位置不明処理を設計する。
性能は生成時間・2ROI認識時間・ライブラリ/HTMLバイト数を記録。仮想画像の処理速度は光学転送の実効速度ではない。仮に片側256バイト×2×毎秒Nペアなら100MBに100,000,000/(512*N)秒（メタデータ・重複・欠落・再送を無視した理論下限）。実測1/5/10/100MBはSET 3。
## 判定
実際のCI結果・依存監査・ライセンス確認が揃うまで暫定。仮想画像の両側継続認識が失敗する場合はROIや代替ライブラリを見直す。Windows 11物理カメラ・file://権限はSET 3。仮想カメラはCIで明示操作・停止・拒否経路を検証する。
