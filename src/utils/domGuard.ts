/**
 * Защита React от чужих правок текста на странице.
 *
 * AdSense Ad intents вставляет перед текстовым узлом его копию со ссылкой (a.google-anno), а сам узел убирает.
 * React об этом не знает: удаление или вставка рядом с таким узлом — NotFoundError и пустая страница,
 * обновление — старый текст на экране. Так же ломает страницу перевод в Chrome.
 *
 * Здесь запоминаем, какими узлами Google заменил текст, и возвращаем исходный узел, когда React его трогает.
 * Ссылки в тексте, который не меняется, остаются на месте. Если узел убрал кто-то другой — просто не падаем.
 *
 * Проверка: tools/anno-dist.mjs — тот же обход кнопок со ссылками и без них, тексты сверяются на каждом шаге.
 */
const pieces = new WeakMap<Node, Node[]>(); // исходный текст → чем его заменили
const owner = new WeakMap<Node, Node>(); // вставленный узел → исходный текст

const isAnno = (n: Node) => n instanceof Element && (n.matches('.google-anno') || n.querySelector('.google-anno') !== null);

function remember(records: MutationRecord[]) {
  const before = new Map<Node, Node[]>(); // что вставили перед узлом в этой же пачке
  for (const r of records) {
    const added = Array.from(r.addedNodes);
    if (added.length && r.nextSibling) before.set(r.nextSibling, [...(before.get(r.nextSibling) ?? []), ...added]);
    r.removedNodes.forEach((gone) => {
      const instead = [...(before.get(gone) ?? []), ...added];
      const source = owner.get(gone);
      if (source) { // заменили уже вставленный кусок
        const list = pieces.get(source);
        const at = list ? list.indexOf(gone) : -1;
        if (!list || at < 0 || !instead.length) return;
        list.splice(at, 1, ...instead);
        instead.forEach((n) => owner.set(n, source));
      } else if (gone.nodeType === Node.TEXT_NODE && !gone.parentNode && instead.some(isAnno)) {
        pieces.set(gone, instead);
        instead.forEach((n) => owner.set(n, gone));
      }
    });
  }
}

let installed = false;

export function protectDom(): void {
  if (installed || typeof MutationObserver === 'undefined') return;
  const value = Object.getOwnPropertyDescriptor(Node.prototype, 'nodeValue');
  if (!value?.set || !value.get) return;
  installed = true;

  const { removeChild, insertBefore, appendChild } = Node.prototype;
  const observer = new MutationObserver(remember);
  observer.observe(document.documentElement, { childList: true, subtree: true });

  /** Замены исходного узла, которые ещё стоят на странице */
  const standing = (text: Node) => {
    const waiting = observer.takeRecords();
    if (waiting.length) remember(waiting);
    return (pieces.get(text) ?? []).filter((n) => n.parentNode);
  };
  const forget = (text: Node) => {
    pieces.get(text)?.forEach((n) => owner.delete(n));
    pieces.delete(text);
  };
  /** Вернуть исходный узел на место замен */
  const restore = (text: Node) => {
    const now = standing(text);
    const parent = now[0]?.parentNode;
    if (parent && !text.parentNode) {
      insertBefore.call(parent, text, now[0]);
      now.forEach((n) => n.parentNode && removeChild.call(n.parentNode, n));
    }
    forget(text);
  };
  /** Узел переносят в другое место: замены на старом больше не нужны */
  const discard = (text: Node) => {
    standing(text).forEach((n) => n.parentNode && removeChild.call(n.parentNode, n));
    forget(text);
  };
  const lost = (n: Node) => n.nodeType === Node.TEXT_NODE && !n.parentNode;

  Object.defineProperty(Node.prototype, 'nodeValue', {
    ...value,
    set(this: Node, text: string | null) {
      if (lost(this)) restore(this);
      value.set!.call(this, text);
    },
  });
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child && child.parentNode !== this) {
      if (lost(child)) restore(child);
      if (child.parentNode !== this) return child;
    }
    return removeChild.call(this, child) as T;
  };
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, next: Node | null): T {
    if (node && pieces.has(node) && lost(node)) discard(node);
    const place = next && next.parentNode !== this ? standing(next).find((n) => n.parentNode === this) ?? null : next;
    return insertBefore.call(this, node, place) as T;
  };
  Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
    if (node && pieces.has(node) && lost(node)) discard(node);
    return appendChild.call(this, node) as T;
  };
}
