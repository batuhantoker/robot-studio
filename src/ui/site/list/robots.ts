/** Under the robots in the list: one more of them, from the picker of every other mode. */
import { h } from '../../dom/h';
import { isMobile } from '../../shell/mobile/media';
import { robotPicker } from '../../stage/scene-robots/picker';
import type { Desk } from '../desk';

/** Its rows only know the pointer: up and down walk them from the search, Enter takes one, Esc closes it. */
function keyed(picker: HTMLElement, close: () => void): void {
  picker.addEventListener('keydown', (e) => {
    const rows = [...picker.querySelectorAll<HTMLElement>('.robot-row:not(.off)')], at = rows.findIndex((r) => r === e.target), step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      const to = rows[at + step] ?? picker.querySelector('input');
      if (to) to.tabIndex = 0;
      to?.focus();
    } else if (e.key === 'Enter') rows[Math.max(at, 0)]?.click();
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
}

/** `added` gets the key of a robot that has come, and whether the keyboard is at work. */
export function moreRobots({ store, robots, note }: Desk, added: (key: string, byKey: boolean) => void): HTMLElement {
  const picker = robotPicker(store, {
    ...robots,
    async add(id) {
      const byKey = picker.el.contains(document.activeElement), why = await robots.add(id), last = robots.robots().at(-1);
      if (why || !last) return why;
      tell(false);
      added(last.key, byKey);
      return null;
    },
  });
  const tell = (open: boolean) => button.setAttribute('aria-expanded', String(open));
  const button = h('button.tb', {
    title: 'Pick one from the library',
    onclick() {
      if (picker.el.hidden && robots.robots().length >= robots.cap()) return note(`The stage holds up to ${robots.cap()} robots.`);
      picker.addButton.click();
      tell(!picker.el.hidden);
      // The keyboard would cover what there is to pick from.
      if (isMobile()) picker.el.querySelector('input')?.blur();
    },
  }, '+ Add a robot');
  tell(false);
  keyed(picker.el, () => {
    button.click();
    button.focus();
  });
  return h('div.site-more', {}, button, picker.el);
}
