import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { serviceWorkerPlugin } from './vite-plugin-sw.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  name: string;
};

// 本番ビルドの HTML にだけ CSP を入れる（開発サーバーは HMR がインラインの style を使うため）。
// 外部の API や画像を使うときは connect-src / img-src に足す。
const CSP = [
  "default-src 'self'",
  "img-src 'self' data:",
  "style-src 'self'",
  "script-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

// base: './' で相対パスにし、ユーザー Pages (user.github.io)・リポジトリ Pages
// (user.github.io/repo)・独自ドメインのどれでも動くようにする。
export default defineConfig({
  base: './',
  plugins: [cspPlugin(), serviceWorkerPlugin({ cachePrefix: `${pkg.name}-` })],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
  },
});
