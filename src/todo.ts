/** サンプルのデータ構造と操作。画面や保存先に依存しない純粋な関数にしてテストしやすくする */

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export const MAX_TEXT_LENGTH = 100;

export function isTodoList(value: unknown): value is Todo[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Todo).id === 'string' &&
        typeof (item as Todo).text === 'string' &&
        typeof (item as Todo).done === 'boolean',
    )
  );
}

/** 前後の空白を除いて追加する。空・長すぎるときは追加せず元のリストを返す */
export function addTodo(todos: readonly Todo[], text: string, id: string): readonly Todo[] {
  const trimmed = text.trim();
  if (trimmed === '' || trimmed.length > MAX_TEXT_LENGTH) return todos;
  return [...todos, { id, text: trimmed, done: false }];
}

export function toggleTodo(todos: readonly Todo[], id: string): readonly Todo[] {
  return todos.map((todo) => (todo.id === id ? { ...todo, done: !todo.done } : todo));
}

export function removeTodo(todos: readonly Todo[], id: string): readonly Todo[] {
  return todos.filter((todo) => todo.id !== id);
}
