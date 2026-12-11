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

  it('自アプリ接頭辞のキャッシュだけを削除し、他アプリのキャッシュは残す', () => {
    const src = build([f('a.js')]);
    expect(src).toContain("const CACHE_PREFIX = 'my-app-';");
    expect(src).toContain('k.startsWith(CACHE_PREFIX) && k !== CACHE');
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
