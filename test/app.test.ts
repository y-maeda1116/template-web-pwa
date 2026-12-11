import { beforeEach, describe, expect, it } from 'vitest';
import { mountApp } from '../src/app';
import { STORAGE_PREFIX } from '../src/storage';

function mount(): HTMLElement {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  mountApp(root);
  return root;
}

function add(root: HTMLElement, text: string): void {
  const input = root.querySelector<HTMLInputElement>('input[name="text"]');
  if (!input) throw new Error('input not found');
  input.value = text;
  root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
}

describe('mountApp', () => {
  beforeEach(() => localStorage.clear());

  it('追加した項目を表示し、保存する', () => {
    const root = mount();
    add(root, '牛乳');
    expect(root.querySelectorAll('.todos li')).toHaveLength(1);
    expect(root.querySelector('.todos span')?.textContent).toBe('牛乳');
    expect(localStorage.getItem(`${STORAGE_PREFIX}todos`)).toContain('牛乳');
  });

  it('入力値を HTML として解釈しない', () => {
    const root = mount();
    add(root, '<img src=x onerror=alert(1)>');
    expect(root.querySelector('.todos img')).toBeNull();
    expect(root.querySelector('.todos span')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('保存データが壊れていても起動する', () => {
    localStorage.setItem(`${STORAGE_PREFIX}todos`, '{broken');
    const root = mount();
    expect(root.querySelector('h1')).not.toBeNull();
    expect(root.querySelectorAll('.todos li')).toHaveLength(0);
  });

  it('再読み込みしても項目が残る', () => {
    add(mount(), '牛乳');
    expect(mount().querySelectorAll('.todos li')).toHaveLength(1);
  });
});
