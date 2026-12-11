// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildServiceWorkerSource, type PrecacheFile } from '../vite-plugin-sw';

describe('buildServiceWorkerSource', () => {
  const f = (path: string, content: string | Uint8Array = ''): PrecacheFile => ({ path, content });
  const build = (files: PrecacheFile[]) => buildServiceWorkerSource(files, 'my-app-');
  const cacheName = (src: string) => src.match(/CACHE_PREFIX \+ '(\w+)'/)?.[1];

  it('ルートと渡したファイルを相対パスで事前キャッシュする', () => {
    const src = build([f('index.html'), f('assets/index-abc.js'), f('assets/index-abc.css')]);
    expect(src).toContain('"./"');
    expect(src).toContain('"assets/index-abc.js"');
    expect(src).toContain('"assets/index-abc.css"');
    expect(src).not.toMatch(/"\/assets/);
    // index.html は "./" と同じ内容なので二重に取得しない
    expect(src).not.toContain('"index.html"');
  });

  it('ファイル構成が変わるとキャッシュ名が変わる', () => {
    expect(cacheName(build([f('a.js')]))).not.toBe(cacheName(build([f('b.js')])));
  });

  it('ファイル名が同じでも内容が変わるとキャッシュ名が変わる', () => {
    const a = build([f('index.html', '<p>old</p>')]);
    const b = build([f('index.html', '<p>new</p>')]);
    expect(cacheName(a)).toBeTruthy();
    expect(cacheName(a)).not.toBe(cacheName(b));
  });

  it('バイナリの内容変更も検知する', () => {
    const a = build([f('icon.png', new Uint8Array([1, 2, 3]))]);
    const b = build([f('icon.png', new Uint8Array([1, 2, 4]))]);
    expect(cacheName(a)).not.toBe(cacheName(b));
  });

  it('ファイルの並び順に依存しない', () => {
    expect(build([f('a.js'), f('b.js')])).toBe(build([f('b.js'), f('a.js')]));
  });

  it('自アプリの古い版のキャッシュだけを削除し、他アプリのキャッシュは残す', async () => {
    const src = build([f('a.js')]);
    const current = `my-app-${cacheName(src)}`;
    // 生成した Service Worker を、activate だけ動かして確かめる
    type Handler = (event: { waitUntil: (p: Promise<unknown>) => void }) => void;
    const handlers = new Map<string, Handler>();
    const deleted: string[] = [];
    const keys = [
      current,
      'my-app-0123abcd', // 自分の古い版 → 消す
      'my-app-admin-89abcdef', // 接頭辞が包含関係にある別アプリ → 残す
      'my-app-runtime', // 版の形でない → 残す
      'other-0123abcd', // 別アプリ → 残す
    ];
    const self = {
      addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
      clients: { claim: async () => undefined },
      location: { origin: 'https://example.test' },
    };
    const caches = { keys: async () => keys, delete: async (key: string) => deleted.push(key) };
    new Function('self', 'caches', src)(self, caches);
    let done: Promise<unknown> = Promise.resolve();
    handlers.get('activate')?.({ waitUntil: (p) => (done = p) });
    await done;
    expect(deleted).toEqual(['my-app-0123abcd']);
  });

  it('Vary とクエリを無視してキャッシュを引く', () => {
    const src = build([f('a.js')]);
    expect(src).toContain('const MATCH = { ignoreSearch: true, ignoreVary: true };');
    expect(src).toContain('cache.match(request, MATCH)');
    expect(src).toContain("cache.match('./', MATCH)");
  });

  it('不正な接頭辞は拒否する', () => {
    expect(() => buildServiceWorkerSource([f('a.js')], "x'; alert(1); '")).toThrow();
    expect(() => buildServiceWorkerSource([f('a.js')], 'no-trailing-hyphen')).toThrow();
  });

  it('生成物が構文として正しい', () => {
    expect(() => new Function(build([f('a.js')]))).not.toThrow();
  });
});
