/** Just enough of a page for a panel: elements in elements, with their text and whether they show. */
import { vi } from 'vitest';

export class Element {
  readonly nodes: Element[] = [];
  readonly style = {};
  readonly dataset = {};
  readonly classList = { toggle() {} };
  /** Of a list, whose entries nobody chooses here. */
  readonly selectedOptions: { text: string }[] = [];
  parentElement: Element | null = null;
  className = '';
  title = '';
  hidden = false;
  private own = '';
  private readonly heard = new Map<string, (e: object) => void>();

  /** Text itself has no tag. */
  constructor(readonly tag = '', text = '') {
    this.own = text;
  }

  get children(): Element[] {
    return this.nodes.filter(({ tag }) => tag);
  }
  get childElementCount(): number {
    return this.children.length;
  }
  get offsetParent(): Element | null {
    return this.hidden ? null : this;
  }
  get textContent(): string {
    return this.tag ? this.nodes.map((n) => n.textContent).join('') : this.own;
  }
  set textContent(text: string) {
    this.replaceChildren(new Element('', text));
  }
  append(...all: (Element | string)[]): void {
    for (const it of all) {
      const n = typeof it === 'string' ? new Element('', it) : it;
      n.parentElement?.nodes.splice(n.parentElement.nodes.indexOf(n), 1);
      n.parentElement = this;
      this.nodes.push(n);
    }
  }
  replaceChildren(...all: (Element | string)[]): void {
    for (const n of this.nodes.splice(0)) n.parentElement = null;
    this.append(...all);
  }
  setAttribute(): void {}
  addEventListener(what: string, fn: (e: object) => void): void {
    this.heard.set(what, fn);
  }
  /** As if somebody did that to it. */
  does(what: string, e: object = {}): void {
    this.heard.get(what)?.({ preventDefault() {}, stopPropagation() {}, ...e });
  }
  click(): void {
    this.does('click', { detail: 1 });
  }
  blur(): void {
    this.does('blur');
  }

  /** All of that class in it that show, in their order. */
  all(name: string): Element[] {
    return this.hidden ? [] : [...(this.className.split(' ').includes(name) ? [this] : []), ...this.children.flatMap((c) => c.all(name))];
  }
}

export function stubPage(): void {
  vi.stubGlobal('Node', Element);
  vi.stubGlobal('document', { createElement: (tag: string) => new Element(tag), createTextNode: (text: string) => new Element('', text), hasFocus: () => true });
}
