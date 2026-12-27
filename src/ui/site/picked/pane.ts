/** The settings of what is picked: what it is and how it is doing, what can be set, where it stands, and what can be done with it. */
import { h } from '../../dom/h';
import { triesRow } from '../compare/tries';
import type { Desk } from '../desk';
import { actRow } from './acts';
import type { Pointing } from './choosing';
import { fieldRows } from './fields/rows';
import { toolRow } from './fields/tool';
import { heading } from './heading';
import { type Part, pickedOn } from './picked';
import { puller } from './pull';
import { spotRow } from './spot';

export function pickedPane(desk: Desk & Pointing): HTMLElement {
  const { store, site, robots, trials } = desk;
  const el = h('section.site-picked', { hidden: true });
  const fill = () => {
    const now = pickedOn(desk);
    el.hidden = !now.ids.length;
    if (el.hidden) return;
    el.setAttribute('aria-label', `Settings of ${now.name}`);
    for (const p of parts) p.update(now);
  };
  const pull = puller(desk, fill), head = heading(desk);
  const parts: Part[] = [head, toolRow(desk), fieldRows(desk, pull), spotRow(desk, pull), triesRow(desk), actRow(desk)];
  el.append(...parts.map((p) => p.el));

  // Whatever is still being typed or stepped belongs to what was picked before.
  const leave = () => {
    pull.keep();
    const { activeElement: at } = document;
    if (at instanceof HTMLInputElement && el.contains(at)) at.blur();
  };
  store.on(['picked'], () => {
    leave();
    fill();
    el.scrollTop = 0;
  });
  store.on(['site'], fill);
  robots.onChange(fill);
  robots.onStatus(fill);
  trials.onChange(fill);
  site.watch(head.tick);
  fill();

  el.addEventListener('click', (e) => e.detail && e.target instanceof HTMLInputElement && e.target.type === 'range' && e.target.blur());
  el.addEventListener('keydown', (e) => {
    // Sliders and menus take no text, so these keys still mean the stage.
    if (e.defaultPrevented || !(e.target as Element).matches('select, input[type="range"]')) return;
    const key = e.key.toLowerCase(), command = e.metaKey || e.ctrlKey;
    if (command && (key === 'z' || (key === 'y' && e.ctrlKey))) key === 'y' || e.shiftKey ? site.redo() : site.undo();
    else if (key === 'escape') site.pick();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return el;
}
