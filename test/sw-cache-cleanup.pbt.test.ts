// @vitest-environment node
// プロパティベーステスト: Service Worker の activate が消すキャッシュ。
// 別途の検証で確かめた性質を、生成した sw.js そのものに対して確かめる。
//  1. 自分の古い版（接頭辞 + 8 桁の 16 進数）のキャッシュは消す
//  2. 同じオリジンの他アプリのキャッシュは消さない（接頭辞が包含関係にあっても）
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildServiceWorkerSource } from '../vite-plugin-sw';

const NUM_RUNS = 500;

// 生成した sw.js の activate を動かし、消されたキャッシュ名を返す
async function runActivate(prefix: string, keys: string[]): Promise<{ current: string; deleted: string[] }> {
  const src = buildServiceWorkerSource([{ path: 'a.js', content: 'x' }], prefix);
  const current = prefix + (src.match(/CACHE_PREFIX \+ '(\w+)'/)?.[1] ?? '');
  type Handler = (event: { waitUntil: (p: Promise<unknown>) => void }) => void;
  const handlers = new Map<string, Handler>();
  const deleted: string[] = [];
  const self = {
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    clients: { claim: async () => undefined },
    location: { origin: 'https://example.test' },
  };
  const caches = {
    keys: async () => [current, ...keys],
    delete: async (key: string) => deleted.push(key),
  };
  new Function('self', 'caches', src)(self, caches);
  let done: Promise<unknown> = Promise.resolve();
  handlers.get('activate')?.({ waitUntil: (p) => (done = p) });
  await done;
  return { current, deleted };
}

// モデル: 接頭辞で始まり、残りが 8 桁の 16 進数で、いまの版でないものを消す
const isHex = (c: string) => /[0-9a-f]/.test(c);
const isVersion = (h: string) => h.length === 8 && [...h].every(isHex);
const model = (p: string, current: string, k: string) =>
  k.startsWith(p) && isVersion(k.slice(p.length)) && k !== current;

const prefixChar = fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789-'.split(''));
const randomPrefix = fc
  .string({ unit: prefixChar, minLength: 1, maxLength: 12 })
  .map((s) => s + '-');
const hex8 = fc.string({ unit: fc.constantFrom(...'0123456789abcdef'.split('')), minLength: 8, maxLength: 8 });
// 版の形に近い、形が違うもの（桁数違い・大文字・16 進数でない文字）
const nearVersion = fc.oneof(
  fc.string({ unit: fc.constantFrom(...'0123456789abcdef'.split('')), minLength: 0, maxLength: 7 }),
  fc.string({ unit: fc.constantFrom(...'0123456789abcdef'.split('')), minLength: 9, maxLength: 12 }),
  hex8.map((h) => h.toUpperCase() + 'A'),
  hex8.map((h) => 'g' + h.slice(1)),
  hex8.map((h) => h + '-' + h),
  fc.constantFrom('', 'runtime', 'admin-89abcdef'),
);
// 接頭辞のペア。包含関係（habit- と habit-tracker-）を多めに混ぜる
const prefixPair = fc.oneof(
  fc.tuple(randomPrefix, randomPrefix),
  fc.tuple(randomPrefix, randomPrefix).map(([a, b]) => [a, a + b] as [string, string]),
  fc.tuple(randomPrefix, randomPrefix).map(([a, b]) => [a + b, a] as [string, string]),
  fc.tuple(randomPrefix, hex8).map(([a, h]) => [a, `${a}${h}-`] as [string, string]),
  fc.constant<[string, string]>(['habit-', 'habit-tracker-']),
  fc.constant<[string, string]>(['habit-tracker-', 'habit-']),
);

describe('activate が消すキャッシュ（プロパティ）', () => {
  it('他アプリの正しい形のキャッシュは消さない（接頭辞が包含関係でも）', async () => {
    await fc.assert(
      fc.asyncProperty(prefixPair, hex8, async ([p, other], h) => {
        fc.pre(p !== other);
        const { deleted } = await runActivate(p, [other + h]);
        expect(deleted).not.toContain(other + h);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('自分の古い版のキャッシュは消し、いまの版は消さない', async () => {
    await fc.assert(
      fc.asyncProperty(randomPrefix, fc.uniqueArray(hex8, { maxLength: 5 }), async (p, olds) => {
        const { current, deleted } = await runActivate(p, olds.map((h) => p + h));
        const expected = olds.map((h) => p + h).filter((k) => k !== current);
        expect([...deleted].sort()).toEqual([...new Set(expected)].sort());
        expect(deleted).not.toContain(current);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it('モデルとの差分テスト: 任意のキャッシュ名の並びで消す集合が一致する', async () => {
    const key = (p: string, other: string) =>
      fc.oneof(
        hex8.map((h) => p + h),
        hex8.map((h) => other + h),
        nearVersion.map((v) => p + v),
        nearVersion.map((v) => other + v),
        fc.string({ unit: prefixChar, maxLength: 20 }),
      );
    await fc.assert(
      fc.asyncProperty(
        prefixPair.chain(([p, other]) => fc.tuple(fc.constant(p), fc.array(key(p, other), { maxLength: 12 }))),
        async ([p, keys]) => {
          const { current, deleted } = await runActivate(p, keys);
          const all = [current, ...keys];
          expect([...deleted].sort()).toEqual(all.filter((k) => model(p, current, k)).sort());
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
