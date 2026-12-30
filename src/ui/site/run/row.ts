/** A row for a thing, a person or a robot. It is kept while they are there, and only what has changed is touched. */
import type { Called } from '../../../core/site/products/words';
import type { Say, State } from '../../../core/site/run/behaviour';
import type { Lately } from '../../../core/site/run/counts/past';
import { PART, counted } from '../../../core/site/run/counts/units';
import { h } from '../../dom/h';
import { dotOf } from '../says';

/** How the last ten minutes went, from left to right. */
export const SHARES: readonly { state: State; look: string; label: string }[] = [
  { state: 'works', look: '', label: 'Working' }, { state: 'waits', look: 'wait', label: 'Waiting' }, { state: 'blocked', look: 'room', label: 'Held up' }, { state: 'off', look: 'off', label: 'Off' },
];
/** Less than this doesn't show in a bar. */
export const SHOWN = 0.005;

export const say = (el: HTMLElement, text: string): void => {
  if (el.textContent !== text) el.textContent = text;
};
export const hide = (el: HTMLElement, on: boolean): void => {
  if (el.hidden !== on) el.hidden = on;
};

/** "Working 64%, waiting 22%, held up 14%". */
export function sharesOf(of: Lately): string {
  const all = SHARES.filter(({ state }) => of[state] >= SHOWN).map(({ state, label }) => `${label.toLowerCase()} ${Math.round(100 * of[state])}%`).join(', ');
  return all && all[0].toUpperCase() + all.slice(1);
}

function shareBar(): { el: HTMLElement; show(of: Lately): void } {
  const bits = SHARES.map(({ look }) => h('i', { class: look, hidden: true })), el = h('span.site-share', { role: 'img' });
  let was = '';
  el.append(...bits);
  return {
    el,
    show(of) {
      const wide = SHARES.map(({ state }) => (of[state] < SHOWN ? '' : of[state].toFixed(3))), now = wide.join();
      if (now === was) return;
      was = now;
      bits.forEach((bit, i) => {
        hide(bit, !wide[i]);
        bit.style.flexGrow = wide[i];
      });
      el.title = sharesOf(of);
      el.setAttribute('aria-label', el.title);
    },
  };
}

export interface Row {
  el: HTMLElement;
  show(name: string, said: Say, of?: Lately, unit?: Called): void;
}

/** `flow` is something parts go through, `end` where they only arrive, and `who` a person or a robot. */
export function row(shape: 'flow' | 'end' | 'who', pick: () => void): Row {
  const name = h('b'), parts = h('i'), dot = h('i.site-dot'), text = h('span'), bar = shape === 'flow' ? shareBar() : null;
  const el = h('button.site-flow', { class: shape === 'who' ? 'who' : '', title: 'Select it on the stage', onclick: pick }, h('span', {}, name, shape === 'who' ? null : parts), h('span.site-state', {}, dot, text), bar?.el);
  return {
    el,
    show(called, said, of, unit = PART) {
      const look = dotOf(said.state);
      say(name, called);
      say(text, said.text);
      if (dot.className !== look) dot.className = look;
      if (!of) return;
      say(parts, counted(of.parts, unit));
      bar?.show(of);
    },
  };
}
