/** One thing or robot in the list: its drawing, its name, and how it is doing. */
import type { State } from '../../../core/site/run/behaviour';
import { h } from '../../dom/h';
import { MODE_ICON } from '../../shell/icons';
import { drawn, itemArt } from '../icons';
import type { Told } from './says';

export interface Row {
  el: HTMLElement;
  call(name: string): void;
  tell(now: Told): void;
}

const DOT: Record<State, string> = { works: 'go', waits: '', blocked: 'wait', off: 'off' };

/** One drawing of every kind, which the rows get copies of: reading the markup is what takes long. */
const drawings = new Map<string, Element>();

/** Of a kind of thing; without one, of a robot. */
function artOf(kind = ''): Node {
  const art = drawings.get(kind) ?? (kind ? itemArt(kind) : drawn(MODE_ICON.pose));
  if (!kind) art.classList.add('item-art');
  drawings.set(kind, art);
  return art.cloneNode(true);
}

export function rowOf(id: string, kind?: string): Row {
  const name = h('b'), dot = h('i.site-dot', { hidden: true }), text = h('span'), small = h('small', {}, dot, text);
  const el = h('div.site-item', { role: 'option', tabIndex: -1, dataset: { id } }, artOf(kind), name, small);
  let called = '', said = '', state: State | undefined;
  return {
    el,
    call(now) {
      if (now === called) return;
      name.textContent = called = now;
      name.title = kind ? `${now}. Double-click to give it another name.` : now;
    },
    tell(now) {
      if (now.text !== said) text.textContent = small.title = said = now.text;
      if (now.state === state) return;
      state = now.state;
      dot.hidden = !state;
      dot.className = `site-dot ${state ? DOT[state] : ''}`;
    },
  };
}
