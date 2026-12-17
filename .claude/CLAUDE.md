# template-web-pwa — プロジェクトルール

GitHub Pages で公開する静的サイト・PWA のテンプレート（Vite + TypeScript、フレームワークなし）。

## 構成の決まり

- データの操作は画面に依存しない純粋な関数にして `src/` に置き、単体テストを付ける
- localStorage は必ず `src/storage.ts` の `load` / `save` を通す。直接 `localStorage` を呼ばない
  - `load` には検証関数を渡す。保存データは壊れている前提で扱う
  - `save` の戻り値（失敗）を無視しない
- 画面に文字を入れるときは `textContent` を使う。`innerHTML` は使わない
- パスは相対で書く（`./sw.js` など）。`base: './'` を前提に、どのパスで公開しても動くようにする

## Service Worker

- `sw.js` はビルド時に `vite-plugin-sw.ts` が生成する。手で書いた `sw.js` をコミットしない
- キャッシュ名のバージョンを手で管理しない（内容のハッシュで自動的に変わる）
- キャッシュを消すときは、必ず自分の接頭辞で絞る。`caches.keys()` の全件を消さない
- インラインの `<script>` / `style=""` を足さない（本番の CSP で止まる）。外部の取得先を足すときは `vite.config.ts` の `CSP` を更新する

## 変更したら実行する

```bash
npm run typecheck && npm run lint && npm test && npm run build && npm run e2e
```

## GitHub Actions

- `uses:` はコミット SHA でピン留めする（CI の Workflow Lint が検査する）
- 共通ワークフロー（`reusable-*.yml`）は security-base のものをタグの SHA で固定して呼ぶ。新しい版が出ると Dependabot が PR を出す
- `configs/eslint.config.base.mjs`・`scripts/apply-security.sh`・`CODEOWNERS` は security-base から同期される。直すときは security-base 側を直す

## コミット規約

Conventional Commits（`feat:` / `fix:` / `refactor:` / `test:` / `docs:` / `chore:` / `ci:`）。
