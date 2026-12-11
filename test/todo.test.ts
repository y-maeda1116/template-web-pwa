import { describe, expect, it } from 'vitest';
import { addTodo, isTodoList, MAX_TEXT_LENGTH, removeTodo, toggleTodo } from '../src/todo';

describe('todo', () => {
  const base = [{ id: 'a', text: '牛乳', done: false }];

  it('前後の空白を除いて追加する', () => {
    expect(addTodo(base, '  パン ', 'b')).toEqual([...base, { id: 'b', text: 'パン', done: false }]);
  });

  it('空・長すぎる入力は追加しない', () => {
    expect(addTodo(base, '   ', 'b')).toBe(base);
    expect(addTodo(base, 'あ'.repeat(MAX_TEXT_LENGTH + 1), 'b')).toBe(base);
  });

  it('完了を切り替える', () => {
    expect(toggleTodo(base, 'a')[0]?.done).toBe(true);
    expect(toggleTodo(base, 'missing')).toEqual(base);
  });

  it('削除する', () => {
    expect(removeTodo(base, 'a')).toEqual([]);
  });

  it('保存データの形を検証する', () => {
    expect(isTodoList(base)).toBe(true);
    expect(isTodoList([])).toBe(true);
    expect(isTodoList([{ id: 'a', text: 1, done: false }])).toBe(false);
    expect(isTodoList({ id: 'a' })).toBe(false);
    expect(isTodoList(null)).toBe(false);
  });
});
