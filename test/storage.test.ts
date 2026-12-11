import { beforeEach, describe, expect, it, vi } from 'vitest';
import { load, save, STORAGE_PREFIX } from '../src/storage';

const isNumber = (value: unknown): value is number => typeof value === 'number';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('保存した値を読める', () => {
    expect(save('count', 3)).toBe(true);
    expect(load('count', isNumber, 0)).toBe(3);
    expect(localStorage.getItem(`${STORAGE_PREFIX}count`)).toBe('3');
  });

  it('データが無ければ既定値を返す', () => {
    expect(load('count', isNumber, 7)).toBe(7);
  });

  it('JSON が壊れていても例外を出さず既定値を返す', () => {
    localStorage.setItem(`${STORAGE_PREFIX}count`, '{broken');
    expect(load('count', isNumber, 0)).toBe(0);
  });

  it('形が違うデータは既定値に戻す', () => {
    localStorage.setItem(`${STORAGE_PREFIX}count`, '"text"');
    expect(load('count', isNumber, 0)).toBe(0);
  });

  it('保存に失敗したら false を返す', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError');
    });
    expect(save('count', 1)).toBe(false);
  });

  it('ストレージが読めなくても既定値を返す', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(load('count', isNumber, 5)).toBe(5);
  });
});
