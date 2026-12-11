import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** キャッシュ対象ファイル。content は世代ハッシュの計算に使う */
export interface PrecacheFile {
  path: string;
  content: string | Uint8Array;
}

/** 簡易ハッシュ（FNV-1a）。キャッシュ名の世代管理にのみ使う */
function fnv1a(parts: readonly (string | Uint8Array)[]): string {
  let h = 0x811c9dc5;
  const feed = (byte: number) => {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  };
  for (const part of parts) {
    const bytes = typeof part === 'string' ? new TextEncoder().encode(part) : part;
    for (const b of bytes) feed(b);
    feed(0); // 区切り
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * ビルド成果物を事前キャッシュする Service Worker のソースを生成する。
 *
 * - キャッシュ名に全ファイルの内容のハッシュを入れる。内容が 1 バイトでも変わると
 *   キャッシュ名が変わり、古いキャッシュは activate で削除される（更新が届かない事故を防ぐ）。
 * - 削除するのは「cachePrefix + 8 桁の 16 進数」の形のキャッシュだけ。user.github.io のように
 *   同じオリジンに複数のアプリがあっても、他のアプリのキャッシュは消さない。接頭辞で始まる
 *   だけで消すと、habit- と habit-tracker- のように接頭辞が包含関係にあるとき、
 *   habit-tracker- のキャッシュまで消してしまう。
 * - キャッシュは URL だけで引く（クエリと Vary を無視する）。配信サーバーのヘッダーに
 *   左右されず、オフラインで確実に読み込めるようにする。
 * - base: './' の相対パスで動くよう、キャッシュ対象は sw.js からの相対 URL にする。
 */
export function buildServiceWorkerSource(
  files: readonly PrecacheFile[],
  cachePrefix: string,
): string {
  if (!/^[a-z0-9-]+-$/.test(cachePrefix)) {
    throw new Error(`cachePrefix は英小文字・数字・ハイフンで、末尾をハイフンにしてください: ${cachePrefix}`);
  }
  const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const version = fnv1a(sorted.flatMap((f) => [f.path, f.content]));
  const urls = ['./', ...sorted.map((f) => f.path).filter((p) => p !== 'index.html')];
  return `const CACHE_PREFIX = '${cachePrefix}';
const CACHE = CACHE_PREFIX + '${version}';
// このアプリの版のキャッシュ名。接頭辞は英小文字・数字・ハイフンだけなので、そのまま正規表現に使える
const OWN_CACHE = new RegExp('^' + CACHE_PREFIX + '[0-9a-f]{8}$');
const PRECACHE = ${JSON.stringify(urls)};
// 事前キャッシュは URL だけで引く。サーバーが Vary を返すと (例: Vary: Origin)、
// ヘッダーの違いでキャッシュに当たらず、オフラインで読み込めなくなるため無視する。
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => OWN_CACHE.test(k) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request, MATCH))
      .then((hit) => {
        if (hit) return hit;
        return fetch(request).catch(() =>
          request.mode === 'navigate'
            ? caches
                .open(CACHE)
                .then((cache) => cache.match('./', MATCH))
                .then((page) => page ?? Response.error())
            : Response.error(),
        );
      }),
  );
});
`;
}

/** public/ 配下のファイルを、sw.js からの相対パス（/ 区切り）で列挙する */
function listPublicFiles(publicDir: string): PrecacheFile[] {
  let entries;
  try {
    entries = readdirSync(publicDir, { recursive: true, withFileTypes: true });
  } catch {
    return []; // public/ が無い構成
  }
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const full = join(entry.parentPath, entry.name);
      return {
        path: relative(publicDir, full).split(sep).join('/'),
        content: readFileSync(full),
      };
    });
}

export interface ServiceWorkerPluginOptions {
  /** キャッシュ名の接頭辞。アプリごとに固有の値にする（例: 'my-app-'） */
  cachePrefix: string;
}

/** ビルド時に sw.js を生成する Vite プラグイン */
export function serviceWorkerPlugin(options: ServiceWorkerPluginOptions): Plugin {
  let publicDir = 'public';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir || join(config.root, 'public');
    },
    generateBundle(_options, bundle) {
      // public/ の静的ファイルは bundle に含まれないため、ディスクから読んで内容もハッシュに含める
      const files: PrecacheFile[] = [
        ...Object.values(bundle).map((item) => ({
          path: item.fileName,
          content: item.type === 'chunk' ? item.code : item.source,
        })),
        ...listPublicFiles(publicDir),
      ];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: buildServiceWorkerSource(files, options.cachePrefix),
      });
    },
  };
}
