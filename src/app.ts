import { load, save } from './storage';
import { addTodo, isTodoList, MAX_TEXT_LENGTH, removeTodo, toggleTodo, type Todo } from './todo';

const STORAGE_KEY = 'todos';

/** 要素を作る。文字は textContent で入れる（入力値を HTML として解釈させない） */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  children: readonly Node[] = [],
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

export function mountApp(root: HTMLElement): void {
  let todos: readonly Todo[] = load<Todo[]>(STORAGE_KEY, isTodoList, []);

  const list = el('ul', { className: 'todos' });
  const notice = el('p', { className: 'notice' });
  notice.setAttribute('role', 'status');
  const input = el('input', { name: 'text', maxLength: MAX_TEXT_LENGTH, autocomplete: 'off' });
  input.setAttribute('aria-label', 'やること');
  const form = el('form', {}, [input, el('button', { type: 'submit', textContent: '追加' })]);

  const update = (next: readonly Todo[]) => {
    todos = next;
    notice.textContent = save(STORAGE_KEY, todos)
      ? ''
      : '保存できませんでした。ブラウザの保存領域を確認してください。';
    render();
  };

  const render = () => {
    list.replaceChildren(
      ...todos.map((todo) => {
        const checkbox = el('input', { type: 'checkbox', checked: todo.done });
        checkbox.addEventListener('change', () => update(toggleTodo(todos, todo.id)));
        const remove = el('button', { type: 'button', textContent: '削除' });
        remove.setAttribute('aria-label', `${todo.text} を削除`);
        remove.addEventListener('click', () => update(removeTodo(todos, todo.id)));
        return el('li', { className: todo.done ? 'done' : '' }, [
          el('label', {}, [checkbox, el('span', { textContent: todo.text })]),
          remove,
        ]);
      }),
    );
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const next = addTodo(todos, input.value, crypto.randomUUID());
    if (next === todos) return;
    input.value = '';
    update(next);
  });

  root.replaceChildren(
    el('main', {}, [el('h1', { textContent: 'My PWA' }), form, notice, list]),
  );
  render();
}
