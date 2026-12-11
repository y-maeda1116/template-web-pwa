# Web / PWA Template

GitHub Pages で公開する静的サイト・PWA のテンプレートです。Vite + TypeScript（フレームワークなし）で、オフラインでも動きます。

セキュリティ検査は [security-base](https://github.com/y-maeda1116/security-base) の再利用ワークフローを使います。

## このテンプレートが防ぐ事故

これまでの PWA で実際に起きた不具合を、最初から避ける作りにしています。

| 事故 | 対策 |
|---|---|
| 公開したのに、利用者の端末に更新が届かない | Service Worker のキャッシュ名に全ファイルの内容のハッシュを入れ、ビルドのたびに自動で作り直します（`vite-plugin-sw.ts`）。手作業でバージョンを上げる必要はありません |
| 同じドメインの別アプリのオフライン用データを消してしまう | 削除するのは、自分の接頭辞（`package.json` の `name`）で始まるキャッシュだけです |
| 保存データが壊れていて、画面が真っ白になる | localStorage は読むたびに検証し、壊れていれば既定値に戻します（`src/storage.ts`） |
| 保存に失敗したことに気づかない | 保存の成否を返し、失敗したら画面に表示します |
| 入力値が HTML として実行される | 文字は `textContent` で入れます。本番ビルドには CSP も入ります |
| 依存の自動更新をマージしても公開されない | デプロイを週 1 回の定期実行でも行います（`deploy.yml`） |
| 新しい脆弱性で検査が落ちても気づかない | セキュリティ検査を週 1 回の定期実行でも行います |

## 構成

```
.
├── index.html
├── public/                   # そのまま公開するファイル (manifest・アイコン)
├── src/
│   ├── main.ts               # 入口。アプリの起動と Service Worker の登録
│   ├── app.ts                # 画面 (サンプル: やることリスト)
│   ├── todo.ts               # データの操作 (画面に依存しない純粋な関数)
│   ├── storage.ts            # localStorage の安全な読み書き
│   └── sw-register.ts        # Service Worker の登録と更新の通知
├── test/                     # 単体テスト (Vitest + jsdom)
├── e2e/                      # ブラウザでのテスト (Playwright。オフライン動作を含む)
├── vite-plugin-sw.ts         # ビルド時に sw.js を生成するプラグイン
├── vite.config.ts            # base・CSP・Service Worker の設定
└── .github/workflows/
    ├── ci.yml                # 型チェック / lint / テスト / ビルド / E2E + ワークフロー検査
    ├── deploy.yml            # GitHub Pages へ公開
    ├── security.yml          # → security-base (npm audit, ESLint, Trivy, Gitleaks)。週次でも実行
    ├── codeql.yml
    └── scorecard.yml
```

## 使い方

Node.js 24 以上が必要です。

```bash
npm ci
npm run dev          # 開発サーバー (Service Worker は登録しません)

npm run typecheck
npm run lint
npm test             # 単体テスト
npm run build        # dist/ に出力
npm run preview      # dist/ を配信して確認 (Service Worker が動きます)

npx playwright install chromium   # 初回だけ
npm run e2e          # ブラウザでのテスト (先に npm run build が必要)
```

## このテンプレートから作ったら

1. **名前を置き換える**
   - `package.json` の `name`（Service Worker のキャッシュ名の接頭辞になります。公開後に変えると、古いキャッシュが利用者の端末に残ります）
   - `src/storage.ts` の `STORAGE_PREFIX`（公開後に変えると、保存済みのデータを読めなくなります）
   - `index.html` の `<title>`・説明、`public/manifest.webmanifest` の名前と色
2. **アイコンを差し替える:** `public/` の 4 つの PNG
3. **GitHub Pages を有効にする:** Settings → Pages → Source を「GitHub Actions」にする
4. **`SECURITY.md`** の報告フォームの URL をリポジトリ名に合わせる
5. サンプル（`src/app.ts`・`src/todo.ts` とそのテスト）を自分のアプリに置き換える

## 公開先のパス

`base: './'` の相対パスでビルドするので、次のどれでもそのまま動きます。

- ユーザー Pages（`https://<user>.github.io/`）
- リポジトリ Pages（`https://<user>.github.io/<repo>/`）
- 独自ドメイン（`public/CNAME` を置く）

## 外部の API や画像を使うとき

本番ビルドの CSP は、同じオリジンだけを許可しています。外部と通信するときは、`vite.config.ts` の `CSP` に取得先を足してください（例: `connect-src 'self' https://api.example.com`）。Service Worker は同じオリジンの GET だけをキャッシュし、外部へのリクエストには手を出しません。

## ライセンス

MIT
