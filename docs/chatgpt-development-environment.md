# ChatGPT 開発環境リファレンス

初回検証日：2026-12-03（JST）  
追試・更新：2026-12-04（JST、SET 1・SET 2・CI運用整理・共通マニュアル参照化）  
検証対象：[rmatsuoka-jpn/offline-qr-transfer](https://github.com/rmatsuoka-jpn/offline-qr-transfer)（公開リポジトリ）

## 共通マニュアルとの役割分担
共通参照元：[only-CGTP-manual](https://github.com/rmatsuoka-jpn/only-CGTP-manual)（2026-12-04参照、commit `44cc2722ca6672a22be0cdeb9a7370050770ba24`）。共通方針は[環境調査](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/environment-discovery.md)、[開発ガイド](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/development-guide.md)、[CI・費用管理](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/github-actions.md)、[トラブルシューティング](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/troubleshooting.md)を必要に応じ参照。本書はoffline-qr-transferの採用設定・固有制約・実測の一次証跡。第2〜5・9節には共通マニュアルの実測記録が参照する具体的な手順と履歴を残す。一般論は共通側に集約し、ここでは再掲しない。個別要件とAGENTS.mdが優先。

## 1. 結論

ChatGPTのコード実行環境からGitHubやnpmへ直接接続できない場合でも、GitHubプラグインでソースを読み書きし、GitHub Actionsをビルド・検証環境として使える。今回の環境では、リポジトリ取得、依存インストール、QR生成、ブラウザ起動、オフラインのローカルHTML表示、仮想カメラ映像取得まで個別に確認した。

開発は原則ChatGPTが担当する。実施不能な作業だけ、理由と完了条件を明確にしてCodexへ切り分ける。物理PC・カメラが必要な確認は人が行う。これは2026-12-03〜04時点の実測記録であり、別チャット・別リポジトリ・将来の環境でも同じ結果になる保証ではない。

SET 1の実開発では、プラグインで複数ファイルのコミットを作成し、CIで依存固定・型検査・単体試験・単一HTMLビルド・動的仮想カメラ試験・画面検証を実行した。生成物をプラグインで取得し、ChatGPT側でHTMLとPNGを確認して修正・再検証まで完結できた。詳細は第9節。Codexへの切り分けは不要だった。

## 2. 環境別の検証結果（初回）

| 項目 | ChatGPTコード実行環境 | GitHubプラグイン / Actions |
| --- | --- | --- |
| GitHubの読み取り | 直接Git接続不可（DNS） | プラグインで成功 |
| ブランチ・ファイル作成/更新/削除、コミット | ローカルGitは利用可、直接push不可 | プラグインで成功 |
| PR作成・クローズ | 直接アクセス不可 | プラグインで成功（#15） |
| Actionsの設定・起動・ログ取得 | 直接アクセス不可 | プラグインで成功 |
| npm接続 | DNSエラー | Actionsで ping / view / install 成功 |
| Node.js・SHA-256計算 | 成功 | ActionsでNode実行成功 |
| QR画像生成・横2個の認識 | Python qrcode / OpenCVで成功 | Actionsでnpmのqrcodeによる生成成功 |
| Chromium起動 | 成功 | ActionsでChrome起動成功 |
| ローカルHTML表示 | 管理ポリシーによる拒否 | Actionsでオフライン file:// 表示成功 |
| 仮想カメラの映像取得 | ローカルページ制限のため未実施 | Actionsで成功（640px幅） |
| 物理カメラ・業務用PCの制約 | 未検証 | 実機で確認する |

ローカル実行環境の確認値（同日再確認）：Git 2.47.3、Node.js 22.16.0、npm 10.9.2、Python 3.13.5、Chromium 144.0.7559.96、Python版Playwright・OpenCV・qrcode・Pillowあり。Actionsの2回目のrunner-networkではNode.js 24.22.3、npm 11.19.1、ブラウザ試験ではChrome 158.0.8127.88。これらのバージョンは固定された製品要件ではない。

ローカルの確認コマンド例：
```sh
git --version
node --version
npm --version
python --version
git ls-remote https://github.com/rmatsuoka-jpn/offline-qr-transfer.git HEAD
npm ping --fetch-retries=0 --fetch-timeout=5000
```

観測されたエラー：
```text
Could not resolve host: github.com
getaddrinfo EAI_AGAIN registry.npmjs.org
Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR
```

直接接続やブラウザの管理ポリシーを回避しようとせず、許可されたプラグイン・CIを利用する。認証情報をログやソースに記載しない。

## 3. GitHub Actionsでのチェックアウト問題と解決

このリポジトリの検証時はGitオブジェクトIDが64桁のSHA-256形式だった。標準のactions/checkout@v4による取得では以下のエラーが発生した。

```text
fatal: couldn't find remote ref <commit>
fatal: mismatched algorithms: client sha1; server sha256
```

これは転送データのSHA-256や配布チェックサムとは別のGit内部のオブジェクト形式の問題である。アクセス権限不足と即断しない。

公開リポジトリのpushイベントでは、次の手順で取得・HEAD照合・依存インストール・QR生成が成功した（[run 47127583854](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127583854)）。

```yaml
permissions:
  contents: read
jobs:
  smoke:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout matching SHA-256 Git format
        shell: bash
        run: |
          set -euo pipefail
          git init --object-format=sha256 .
          git remote add origin "https://github.com/${GITHUB_REPOSITORY}.git"
          GIT_TERMINAL_PROMPT=0 git fetch --depth=1 origin "${GITHUB_REF}"
          git checkout --detach FETCH_HEAD
          test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
          git rev-parse --show-object-format
      - name: Dependency smoke test
        run: |
          npm install --no-audit --no-fund --ignore-scripts --no-save qrcode@1.5.4
          node -e "require('qrcode').toDataURL('environment smoke test').then(s=>{if(!s.startsWith('data:image/png;base64,'))process.exit(1);console.log('QR generation passed')}).catch(e=>{console.error(e);process.exit(1)})"
```

別リポジトリでは先にGitオブジェクト形式を確認する。通常のSHA-1リポジトリで標準checkoutが成功するなら、そのまま利用してよい。上の例は公開リポジトリのpushイベントで検証したものであり、非公開リポジトリ、PRイベント、fork、マージキュー等への適用は別途確認が必要。HEAD不一致の場合は失敗させ、異なるコミットのテスト結果を成功扱いにしない。本番CIでは依存を固定しロックファイルを管理する（上のnpmコマンドは接続確認用）。

## 4. ブラウザ・仮想カメラ試験

[run 47127724855](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127724855) で、Actions上のChrome、Playwright Core、オフラインのfile:// HTML、仮想カメラからの映像取得を確認した。試験用HTMLにはボタンとvideo要素を置き、ボタンの明示操作からgetUserMedia({video:true})を呼び出した。

再現の要点：
```js
const { chromium } = require('playwright-core');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

async function probe() {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_BIN,
    headless: true,
    args: ['--no-sandbox', '--use-fake-device-for-media-stream',
           '--use-fake-ui-for-media-stream']
  });
  try {
    const page = await browser.newPage({ offline: true });
    await page.goto(pathToFileURL(path.resolve('probe.html')).href);
    await page.click('#start');
    await page.waitForFunction(() => window.result !== undefined);
    const result = await page.evaluate(() => window.result);
    if (!result.ok) throw new Error(result.error);
    await page.waitForFunction(() => document.querySelector('video').videoWidth > 0);
    console.log('Virtual camera frame received:',
      await page.evaluate(() => document.querySelector('video').videoWidth));
  } finally {
    await browser.close();
  }
}
probe().catch(e => { console.error(e); process.exitCode = 1; });
```

この抜粋は、事前にBROWSER_BINをChrome/Chromiumの実行ファイルに設定し、probe.htmlに #start ボタン、video、getUserMediaの成否をwindow.result={ok:true/false,error:...}として記録する処理がある前提。フラグはCI専用の仮想カメラ試験に限り、配布製品や利用者の管理ポリシーを変更しない。初回はQRを含む動画の試験は未実施だったが、SET 1で合成Y4M動画を用いた動的QR認識を確認した（第9節）。物理光学転送は未実施。ブラウザの映像取得成功とQR転送成功は区別する。

## 5. 検証記録（一次証跡）

| 記録 | 結果 |
| --- | --- |
| [run 47127012282](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127012282) | checkout失敗、後続スキップ |
| [run 47127274531](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127274531) | npm接続成功、明示branch checkoutはSHA形式不一致で失敗 |
| [run 47127583854](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127583854) | SHA-256 Git取得、npm install、QR生成成功 |
| [run 47127724855](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127724855) | オフラインfile://表示、仮想カメラ映像取得成功 |
| [PR #15](https://github.com/rmatsuoka-jpn/offline-qr-transfer/pull/15) | 作成・クローズ成功、未マージ |

検証ブランチ chore/chatgpt-environment-check-20261203 の一時ファイルは削除済み。ブランチとコミット・実行履歴は残している。検証時にはmainを変更していない。Actionsログは保存期限やアクセス条件により将来閲覧できなくなる可能性があるため、要点と再現手順を本書に残す。

## 6. 本リポジトリでの開発手順

共通の手順は[環境調査](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/environment-discovery.md)・[開発ガイド](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/development-guide.md)を参照。本リポジトリではGitHubプラグインを使い、SHA-256 Git形式の公開push用checkout（第3節）、固定依存・CIによる単一HTMLビルド・仮想カメラ・PNG確認（第9節）、最終HEADとmainの全検証（第10節）を維持する。実機確認はSET 3 #14。セッション変更時は既存の結果を参考に必要な機能だけ確認する。

## 7. 未確認事項（SET 1後の履歴。SET 2で更新された点は第10節）

- 最終製品の実効性能、長時間の動的QR認識、実際の100MB転送。合成動画による短時間の動的認識は確認済み。
- 本体の単一HTMLビルド、正式リリース、Windows 11 Edge/Chromeの実機動作。試作HTMLのビルドとCI成果物のアップロード・ダウンロードは確認済み。
- 実機でのカメラ制限、表示倍率、明滅の安全性、転送速度・反射・ピント。
- 非公開リポジトリや異なる権限・CI設定で同じ手順が使えるか。

## 8. 新しい開発チャットへの引継ぎ文（コピー用）

> 共通開発環境マニュアル https://github.com/rmatsuoka-jpn/only-CGTP-manual と、本リポジトリの AGENTS.md・docs/chatgpt-development-environment.md を参照してください。GitHub操作はプラグイン、開発・検証は原則ChatGPTとCI、実施不能な範囲だけCodexまたは実機へ切り分けます。既存の検証結果と対象Issue/PR・HEADを確認し、環境が変化した場合だけ差分調査してください。共通マニュアルは参照専用です。

## 9. SET 1実開発で得た再利用可能なノウハウ（2026-12-04 JST）

### 9.1 複数ファイルを1コミットにまとめる（GitHubプラグイン）

直接のgit pushが使えなくても、GitデータAPIに対応するプラグイン操作で、複数ファイルをまとめた機能単位のコミットを作成できた。単一ファイルずつ更新する必要はない。手順：

1. ブランチの現在HEADとそのコミットのtree SHAを取得する。
2. create_treeにbase_tree_shaと変更ファイルのpath、mode（通常100644）、type（blob）、UTF-8 contentを渡す。既存treeを基準にして未変更ファイルを保持する。
3. create_commitに新tree SHAと現在HEADをparent_shaとして渡す。
4. update_refに開発ブランチ、新コミットSHA、expected_sha（取得したHEAD）を指定する。強制更新は不要。競合時はHEADを再取得して差分を確認する。
5. ブランチとファイルを再取得し、CIの対象HEADを照合する。

通信切断（RemoteProtocolError: Server disconnected without sending a response）も実開発中に1回発生した。書き込みの成否が不明な場合は、再送前にブランチHEADやファイルを確認する。今回の事例ではHEADが変わっていないことを確認して再実行し成功した。プラグインの操作名・引数・権限は環境により異なるため利用時に確認する。

### 9.2 npm接続がローカルでできない場合のロックファイル生成

CIでnpmに接続できるなら、固定バージョンを指定したpackage.jsonをコミットし、初回だけ以下の手順でnpm自身にlockfileを生成させる。今回のCIではログを通じて正確なJSONを回収できた。

```sh
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
node -e 'console.log("SET1_LOCK_JSON="+JSON.stringify(require("./package-lock.json")))'
npm ci --ignore-scripts --no-audit --no-fund
npm ls --all
npm audit --audit-level=high
```

プラグインでジョブログを取得し、SET1_LOCK_JSON行の実際のJSONを解析してpackage-lock.jsonとしてコミットする。integrityやresolvedを推測・手書きしない。以後は初回生成処理を削除し、lockfile必須のnpm ciにする。秘密情報を含むレジストリ設定・URL・認証情報をログへ出力しない。ログが切り詰められる大規模依存では生成したlockfileをartifactにする方法を検討する（この代替手法は今回未実施）。

--ignore-scriptsで依存のインストール時スクリプトを止めた構成で成功したが、すべての依存で利用できるわけではない。必要な処理は個別に監査する。npm audit 0件は実行時点の既知情報であり、安全性の保証ではない。

### 9.3 単体試験とブラウザ試験の分離・ブラウザ実行ファイル

node --test を対象指定なしで実行したところ、scripts/browser-test.cjsまで自動探索され、BROWSER_BIN未指定のためPlaywrightが未インストールの専用Chromiumを探して失敗した（run 47130488828）。Playwrightのインストール失敗やGitHub権限の問題ではなかった。

対処：単体試験の対象を明示する（今回のnpm scriptは node --test test/*.test.cjs）。型検査・単体試験・ビルド・ブラウザ試験の順に実行する。runnerにインストール済みのChrome/Chromiumを明示指定し、Playwright Coreで起動する。

```sh
npm run typecheck
npm test
npm run build
BROWSER_BIN="$(command -v google-chrome || command -v chromium)" npm run browser
```

今回の試験ではBROWSER_BINが空なら明示的に失敗させ、browser.version()を記録した。Ubuntu runnerのChrome 158.0.8127.88で成功。ブラウザの種類・版はrunnerイメージの更新に伴って変化する。単体試験の誤探索、必要ファイル未配置、依存取得失敗をログで区別する。

### 9.4 実カメラなしで変化する映像を試験する（合成Y4M）

ChromiumのCI用仮想カメラには、静止の模擬映像だけでなく生成したYUV4MPEG2（Y4M）動画を入力できた。外部動画や物理カメラは不要。実装は [scripts/browser-test.cjs](../scripts/browser-test.cjs) のmakeFrameを参照。

- Node.jsのBufferで960×480のY（輝度）面を作り、白235・黒16でQRを描画。U/V面はそれぞれ幅・高さ半分の128で埋める。
- ヘッダは `YUV4MPEG2 W960 H480 F10:1 Ip A1:1 C420jpeg\n`。各フレームは `FRAME\n` の後にY・U・Vの順で連結する。異なる2組を各15フレーム用意した。
- Chrome起動引数に `--use-fake-device-for-media-stream`、`--use-fake-ui-for-media-stream`、`--use-file-for-fake-video-capture=<絶対パス>` を指定。file://のHTMLをoffline:trueで起動し、明示操作からgetUserMediaを実行。
- videoをcanvasに描画し、実際のデコーダーに渡す。異なる2組を期限付きで待ち、左右の全バイト一致をassert。停止後はsrcObjectだけでなく全trackのreadyStateがendedであることを確認。権限拒否はgetUserMediaをrejectするテストで模擬した。

run 47133404559で両組の認識成功。これは動画生成→ブラウザのMediaStream→canvas→デコーダーの結合試験。画像直接注入だけの試験より範囲が広いが、物理カメラ、実際の許可ダイアログ、反射・ぼけ・長時間転送、実効速度、明滅安全性を検証したものではない。フラグやテスト用の入力は配布製品に含めない。

### 9.5 Linux CIで日本語UIを正しく表示し、画面を目視確認する

最初のCIは寸法・クリック試験に成功したが、取得したPNGでは日本語が四角形（豆腐）になっていた。DOM上に文字列が存在してもグリフ表示が正しいとは限らない。Ubuntu runnerに日本語フォントを追加し解決した。

```sh
sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends fonts-noto-cjk
fc-match 'Noto Sans CJK JP'
fc-list :lang=ja | grep -m1 'Noto Sans CJK'
```

CSSのフォールバックにNoto Sans CJK JPを指定し、page.evaluate(() => document.fonts.ready)を待ってから撮影する。これはCIのOS側の依存で、利用者向けHTMLにはフォントを同梱・遠隔取得しない。環境によりapt利用可否は異なる。Windows標準フォントや表示倍率との差は実機で確認する。

画面検証はビューポートを明示し、document.documentElement.scrollWidth/scrollHeightを比較して横・縦の溢れをassertする。要件に応じて拡大時の縦スクロール等の許容条件を定義。パネル下端をログに出すと原因の切り分けが容易。今回は1366×768、1920×1080、1280×640、911×512を検証。PNGの目視、キーボード、フォーカス復元、Fullscreen API拒否の代替経路、コントラスト計算・操作領域寸法も併用した。数値合格だけでは視覚上の不具合やアクセシビリティ全般を保証できない。

### 9.6 CI成果物をChatGPTへ取得してレビュー・配布候補を検査する

CIで actions/upload-artifact を固定コミットSHAで使用し、dist/のHTML、artifacts/のPNG・JSON、デザインHTMLをアップロードした。if: always()で失敗時も生成済み証跡を回収できる（未生成のファイルは回収不能）。

プラグインで対象コミットのworkflow run一覧→job一覧→ジョブログを取得し、conclusionと実行HEADを照合する。そのrunのartifact一覧からIDを特定し、download_workflow_artifactでZIPを取得する。返されたファイル参照を使い、実行環境への配置を確認して展開する。実際のPNGを目視、HTMLの内容・同梱ライセンスを確認し、ユーザーには取得できたファイルを直接提供できた。今回の成果物は [run 47133404559 / artifact 15738751443](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47133404559/artifacts/15738751443)。別セッションでは同じファイルパスが使えると仮定しない。

CIのartifact ZIPは開発・レビュー用で、利用者向け正式配布の形式とは別。成果物に認証情報・個人データ・不要なテストデータを含めない。ログ・artifactには保存期限があるため主要な数値と判断をリポジトリに記録する。今回のupload-artifact actionにはNode.jsランタイムの非推奨警告が残ったが実行は成功。将来のCI更新時に互換性を確認する。

### 9.7 npm配布物のライセンス欠落への対応

qrcode-generator 1.4.4のnpm tarballにLICENSEファイルがなく、意図的にビルドを失敗させた（run 47130740864）。package.jsonのlicenseフィールドだけで再配布条件を満たしたとは判断しない。

プラグインで上流の該当版package.jsonと同じコミットのLICENSEを取得し、原文を保存してビルドで同梱することで解決した。今回の実例は [第三者ライセンス管理](third-party-licenses.md)。版・出典・著作権・NOTICE等を確認し、既存依存のバージョン変更時には再監査する。配布用HTMLに自作と第三者の原文を内包し、開発専用依存を配布用に混ぜない。上流版が特定できない場合は採用を保留する。

### 9.8 CI通知と開発運用

pushごとにCIが起動するため、開発途中の失敗通知メールが複数回届いた。ユーザーは [GitHub個人通知設定](https://github.com/settings/notifications) のActionsメール通知を調整し、開発を再開した。CI自体は停止していない。この設定は他リポジトリの通知にも影響し得るため、利用者自身が選択する。個人通知設定の変更は当時のGitHubプラグイン操作では対応していない。CIを成功に見せるためにテストを無効化したり失敗を握りつぶしたりしない。

当時の改善案は第10節で実装・検証結果を更新。

### 9.9 追加検証の一次証跡

| 記録 | 結果・学び |
| --- | --- |
| [47129302334](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47129302334) | npm生成lockfileをログで回収、後続は実装途中のファイル不足で失敗 |
| [47130488828](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47130488828) | node --testのブラウザ試験誤探索を発見 |
| [47130740864](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47130740864) | 単体3件成功、LICENSE欠落によりビルド停止 |
| [47131049262](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47131049262) | 試作HTML・左右QR・仮想カメラ・artifact成功 |
| [47132624416](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47132624416)、[47132787051](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47132787051) | 動的仮想カメラ成功、強化した画面寸法assertで失敗 |
| [47132956007](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47132956007) | 寸法・操作・コントラスト成功。ただしPNG目視で日本語グリフ欠落を発見 |
| [47133404559](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47133404559) | 日本語フォント導入後の全CI成功、artifact取得・目視確認 |
| [47134036029](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47134036029) | SET 1検証記録追記後の全CI成功 |
| [PR #17](https://github.com/rmatsuoka-jpn/offline-qr-transfer/pull/17) | 機能単位コミット、ドラフトPRからレビュー可能への変更成功。ユーザー承認前は未マージ |

製品固有の実測値・受入条件・未解決事項は [SET 1検証記録](set1-verification.md) に分離する。別プロジェクトで再利用する場合は、これらの証跡を参考にしつつ、対象リポジトリの権限・runner・ネットワーク・ブラウザを再確認する。

## 10. SET 2実績とCI運用改善（2026-12-04 JST、#20）

### 10.1 SET 2で確認できた範囲
- PR #18をユーザー承認後にmainへマージ。検証済みHEAD fb7a957311b822ea9f5e8a5c8784536363074de07acbac72fb248e0e070fd3c4、[最終CI 47219695627](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47219695627)成功。[マージ後main CI 47221241608](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47221241608)も成功。
- GitHubプラグインで機能単位の複数ファイル変更、回帰修正、PR更新・マージ、Issue整理、CIログ・artifact取得まで完結。Codexへの委譲なし。単一HTML、実QRデコーダー、仮想カメラの欠落・重複・切断/再接続・保存、100MB論理復元、UI確認をCIで実施。第三者レビュー指摘を最小限の回帰試験で修正。製品固有の詳細は [SET 2検証記録](set2-verification.md) とPR #18。
- SET 2の最終成果物 [artifact 15781081585](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47219695627/artifacts/15781081585) を取得し、PNGとHTMLを確認。Windows物理カメラ・明滅・100MB光学転送・実機クリップボード等は未確認、SET 3へ。
- 2026-12-04 07:49 JST頃、Actions一覧は環境検証・SET 1・SET 2を含む36実行（mainの1件は当時実行中）。複数の開発pushが重なった。これはAPI上の実行件数で課金時間ではない。最終SET 2 runの作成から完了までは約72秒。改善前後の節約額・時間の実測ではない。

### 10.2 本リポジトリの設定と採否
一般的な費用・効率化の施策と参考記事は[共通CIガイド](https://github.com/rmatsuoka-jpn/only-CGTP-manual/blob/main/docs/github-actions.md)を参照。本リポジトリは公開標準runnerを使用し、課金削減よりも重複実行・待ち時間・証跡管理を改善する。

| 項目 | 採用設定・理由 |
| --- | --- |
| 起動条件 | set*/**・mainのpush、手動。PRイベントは重複追加しない。公開SHA-256 checkout実績を維持 |
| timeout・runner | 15分、ubuntu-latest、1ジョブ。Chrome・仮想カメラ・日本語フォント環境を維持 |
| concurrency | 同一開発ブランチのpushを最新に集約、main/手動は独立 |
| paths / Draft | 不採用。docs/design-system.html等も検証対象で開発途中のCIが必要 |
| cache / slim / ARM / 並列化 | 現状の依存規模・実行時間と環境互換性を考え見送り |
| artifact | 開発ブランチ自動7日、main/手動90日（成功・失敗共通）。共通ガイド14日の候補値から個別調整 |

### 10.3 コミットとCIの実行単位
複数ファイルを機能単位で1コミットにする第9.1節の手順に加え、次の機能のtreeは直前に作ったtree、parentは直前に作ったcommitを指定し、最終commitまで連結してから最初のHEADをexpected_shaとしてupdate_refを1回行う。途中のcommitをブランチにpushする必要はない。これで履歴と検証頻度を独立させる。失敗時は現HEADを再取得し、未反映のcommitを含めて差分を確認。初回環境検証・依存ロック取得・中間結果が必要な場合は個別pushが適切。最終HEADの全CIは省略しない。

現行workflowでは開発branchのpushだけを同じconcurrency groupにまとめる。mainとworkflow_dispatchはrun_idで分離するため、互いにキャンセルしない。キャンセルは成功ではなく、最終HEADとCI結論を照合する。checkoutは従来の公開SHA-256 Git形式の手順とHEAD照合を維持する。高速にpushすると古いrefの取得がHEAD不一致になる場合があり、最新HEADで再検証する。意図的に中間証跡を残したい場合は完了を待って次のpushを行う。

### 10.4 本リポジトリの証跡管理
既存の if: always() を維持し、失敗時も生成済みartifactをアップロードする。キャンセルされた実行の成果物は保証しない。開発ブランチ自動実行は7日、main/手動は90日（成功・失敗共通）。従来のartifactに90日保持の実績があるが、設定上限そのものは未確認。長期保持したい候補は手動全検証または期限前に取得。正式版はReleases、判断根拠はMarkdown。非公開リポジトリの費用・予算・権限・runner選択は共通CIガイドを参照。本リポジトリの匿名fetchを非公開にそのまま適用できるとはみなさない。

### 10.5 設定検証での注意
初回設定（runs 47222274405、47222280613）とその切り分け・修正（47222444596、47222527292、47222671340）はジョブ開始前に失敗し、ジョブ一覧が空で詳細なエラーを取得できなかった。原因は断定しない。既存の if: always() に戻し、concurrency groupとretention-daysの式を簡潔にした構成に修正。旧run 47222592124は後続pushによりcancelledとなったことをAPIで確認した。main/手動の長期保存・独立実行は設定上の判断で、今回実行せず。失敗時だけ7日に短縮する案、キャンセル時のupload条件変更、上限の動的計算は現環境での実行に失敗したため採用しない。設定確認時のHEAD 5d2fe0b51bcff8409ba4f18b22493c64fa4f6ea43b52ad7706ee94aaa489c07c の[CI 47222882045](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47222882045)は全工程成功。[artifact 15781454325](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47222882045/artifacts/15781454325)のAPI上の作成時刻2026-12-03T23:00:22Z・期限2026-12-10T23:00:20Zから7日保持を確認。共通参照化後の最終HEADのCIはPR #21に記録する。
