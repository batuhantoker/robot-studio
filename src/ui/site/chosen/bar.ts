/** On phones, what is picked takes the place of the mode's bar: its name, what can be done with it, and the way to its settings. */
import { h } from '../../dom/h';
import { reveal } from '../../shell/reveal';
import { icon } from '../../widgets/icons';
import type { Desk } from '../desk';
import { SIGN } from '../icons/signs';
import { actsOn } from '../picked/acts';
import { pickedOn } from '../picked/picked';

export function mountChosenBar(stack: HTMLElement, desk: Desk): void {
  const { store, site } = desk, name = h('b');
  // The second tap of a double one isn't meant for the piece that is picked next.
  const acts = [0, 1, 2].map((i) => h('button.icon-btn', { onclick: (e: MouseEvent) => (i < 2 || e.detail < 2) && actsOn(desk, store.state.picked)[i].run() }));
  const settings = h('button.icon-btn', { title: 'Settings', 'aria-label': 'Settings', onclick: () => reveal('settings') }, icon(SIGN.settings));
  const bar = h('div.toolbar.site-chosen', { role: 'group', 'aria-label': 'What is selected' }, name,
    h('span.row', {}, ...acts, settings, h('button.tb', { title: 'Let go', onclick: () => site.pick() }, 'Done')));
  stack.append(bar);

  const update = () => {
    const { mode, picked } = store.state;
    bar.hidden = mode !== 'stage' || !picked.length;
    if (bar.hidden) return;
    name.textContent = pickedOn(desk).name;
    actsOn(desk, picked).forEach(({ label, icon: sign, title, off }, i) => {
      const b = acts[i];
      if (b.getAttribute('aria-label') !== label) b.replaceChildren(icon(sign));
      b.setAttribute('aria-label', label);
      b.title = title;
      b.disabled = off;
    });
  };
  store.on(['mode', 'picked', 'site', 'scene'], update);
  update();
}
