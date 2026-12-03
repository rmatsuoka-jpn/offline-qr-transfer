# ChatGPT 開発環境リファレンス

検証日：2026-12-03（JST）  
検証対象：[rmatsuoka-jpn/offline-qr-transfer](https://github.com/rmatsuoka-jpn/offline-qr-transfer)（公開リポジトリ）

## 1. 結論

ChatGPTのコード実行環境からGitHubやnpmへ直接接続できない場合でも、GitHubプラグインでソースを読み書きし、GitHub Actionsをビルド・検証環境として使える。今回の環境では、リポジトリ取得、依存インストール、QR生成、ブラウザ起動、オフラインのローカルHTML表示、仮想カメラ映像取得まで個別に確認した。

開発は原則ChatGPTが担当する。実施不能な作業だけ、理由と完了条件を明確にしてCodexへ切り分ける。物理PC・カメラが必要な確認は人が行う。これは2026-12-03時点の実測記録であり、別チャット・別リポジトリ・将来の環境でも同じ結果になる保証ではない。

## 2. 環境別の検証結果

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

この抜粋は、事前にBROWSER_BINをChrome/Chromiumの実行ファイルに設定し、probe.htmlに #start ボタン、video、getUserMediaの成否をwindow.result={ok:true/false,error:...}として記録する処理がある前提。フラグはCI専用の仮想カメラ試験に限り、配布製品や利用者の管理ポリシーを変更しない。QR画像を映した録画動画での光学転送試験は未実施。ブラウザの映像取得成功とQR転送成功は区別する。

## 5. 検証記録（一次証跡）

| 記録 | 結果 |
| --- | --- |
| [run 47127012282](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127012282) | checkout失敗、後続スキップ |
| [run 47127274531](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127274531) | npm接続成功、明示branch checkoutはSHA形式不一致で失敗 |
| [run 47127583854](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127583854) | SHA-256 Git取得、npm install、QR生成成功 |
| [run 47127724855](https://github.com/rmatsuoka-jpn/offline-qr-transfer/actions/runs/47127724855) | オフラインfile://表示、仮想カメラ映像取得成功 |
| [PR #15](https://github.com/rmatsuoka-jpn/offline-qr-transfer/pull/15) | 作成・クローズ成功、未マージ |

検証ブランチ chore/chatgpt-environment-check-20261203 の一時ファイルは削除済み。ブランチとコミット・実行履歴は残している。検証時にはmainを変更していない。Actionsログは保存期限やアクセス条件により将来閲覧できなくなる可能性があるため、要点と再現手順を本書に残す。

## 6. 別リポジトリでの開発手順

1. GitHubプラグインで対象リポジトリ・権限・既定ブランチ・ファイル取得を確認。
2. ローカルで実行できるコマンドを確認。Gitやnpmの直接接続が失敗しても、プラグイン経由の読み書き可能性を確認する。
3. 必要なら一時ブランチでファイル書き込み・再取得・Actions起動を検証する。mainへの不要な変更は避ける。
4. Gitのオブジェクト形式を調べ、標準checkoutが失敗した場合のみ対応する取得方式を試す。
5. ソース・テストをChatGPTで作成し、プラグインでコミット。ローカル単体テストとActionsの依存取得・ビルド・ブラウザ検証を使い分ける。
6. CIの結果とログを確認し、失敗箇所を修正。未実施のテストを成功扱いにしない。
7. ChatGPTとCIの双方で実施不能な作業だけをCodexへ切り分ける。物理PC・カメラはユーザーによる実機試験へ。

## 7. 未確認事項

- 最終製品で採用するJavaScript QR認識ライブラリの性能、横2個の動的QR認識、実際の100MB転送。
- 本体の単一HTMLビルド、成果物アップロード・ダウンロード・正式リリース、Windows 11 Edge/Chromeの実機動作。
- 実機でのカメラ制限、表示倍率、明滅の安全性、転送速度・反射・ピント。
- 非公開リポジトリや異なる権限・CI設定で同じ手順が使えるか。

## 8. 新しい開発チャットへの引継ぎ文（コピー用）

> 開発・検証は原則ChatGPTで実施してください。GitHub操作はGitHubプラグインを利用し、ローカル実行環境でGitHubやnpmへの直接接続が失敗しても、GitHubプラグインとGitHub Actionsで代替できるか確認してください。2026-12-03に検証した環境リファレンスを参照してください：https://github.com/rmatsuoka-jpn/offline-qr-transfer/blob/main/docs/chatgpt-development-environment.md 。対象リポジトリのGitオブジェクト形式・権限・CIを再確認し、実施できない部分だけを具体的な理由と作業範囲を添えてCodexへ切り分けてください。物理環境が必要な検証は別途実機で行い、未検証を明記してください。
