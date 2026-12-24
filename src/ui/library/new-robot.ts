/** "+ New robot": put together from parts, or drawn joint by joint. */
import { h } from '../dom/h';
import { MODE_ICON, icon } from '../shell/icons';

const PARTS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h13v3.5H4z"/><circle cx="7.5" cy="18.5" r="1.8"/><circle cx="13.5" cy="18.5" r="1.8"/><path d="M8 14v-3l3-5 6 1.5"/><circle cx="18" cy="8" r="1.3"/></svg>';

export interface NewRobotWays {
  fromParts(): void;
  jointByJoint(): void;
}

export function newRobotButton(ways: NewRobotWays): HTMLElement {
  const way = (pic: HTMLElement, name: string, what: string, go: () => void) =>
    h('button', { role: 'menuitem', onclick: () => (show(false), go()) }, pic, h('span', {}, h('b', {}, name), h('small', {}, what)));
  const menu = h('div.new-robot-ways', { role: 'menu', hidden: true },
    way(icon(PARTS), 'From parts', 'A base, an arm and a tool from the library', ways.fromParts),
    way(icon(MODE_ICON.pose), 'Joint by joint', 'Draw your own arm from single links', ways.jointByJoint));
  const button = h('button.tb.primary', { 'aria-haspopup': 'menu', 'aria-expanded': 'false', onclick: () => show(!!menu.hidden) }, '+ New robot');
  const el = h('div.new-robot', {}, button, menu);
  const show = (on: boolean) => {
    menu.hidden = !on;
    button.setAttribute('aria-expanded', String(on));
    if (on) menu.querySelector('button')!.focus();
  };
  addEventListener('pointerdown', (e) => !menu.hidden && !el.contains(e.target as Node) && show(false));
  // A click in Safari leaves the focus nowhere; only a move to something else closes the menu.
  el.addEventListener('focusout', (e) => e.relatedTarget && !el.contains(e.relatedTarget as Node) && show(false));
  el.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') {
      show(false);
      button.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const all = [...menu.querySelectorAll('button')], at = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return el;
}
