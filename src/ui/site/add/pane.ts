/** Everything that can be put on the stage: searched, in groups that fold, a card each. */
import { GROUPS } from '../../../core/site/kinds';
import { h } from '../../dom/h';
import { restoreWithin, setBlock } from '../../shell/fold/blocks';
import type { Desk } from '../desk';
import { group } from '../group';
import { type Card, itemCard } from './card';
import { type Ready, readyRow } from './ready';
import { found } from './words';

export interface AddPane {
  el: HTMLElement;
  /** Put the cursor into the search. */
  search(): void;
}

export function addPane(desk: Desk, ready: readonly Ready[] = []): AddPane {
  const { store } = desk;
  const groups = GROUPS.filter((g) => g.kinds.length).map(({ label, kinds }) => {
    const cards = kinds.map((k) => itemCard(desk, k));
    return { label, cards, el: group(label, h('div.site-cards', {}, ...cards.map((c) => c.el))) };
  });
  const cards = groups.flatMap((g) => g.cards), start = readyRow(ready);
  const field = h('input.text.search', { type: 'search', spellcheck: false, autocomplete: 'off', placeholder: `Search ${cards.length} things…  ( / )`, title: 'By name, by group, or by a word like ramp or table', 'aria-label': 'Search what can be added' });
  const said = h('span'), nothing = h('div.site-nothing', { role: 'status', hidden: true }, said, h('button.tb', { title: 'Empty the search', onclick: () => empty() }, 'Show all'));
  const scroll = h('div.site-scroll', {}, start, nothing, ...groups.map((g) => g.el));

  const asked = () => field.value.trim(), hits = (): Card[] => cards.filter((c) => !c.el.hidden);
  const showStart = () => (start.hidden = !ready.length || !!asked() || store.state.site.items.length > 0);
  const look = () => {
    const query = asked();
    for (const g of groups) {
      for (const c of g.cards) c.el.hidden = !found(query, c.kind, g.label);
      g.el.hidden = g.cards.every((c) => c.el.hidden);
      // What is found shows, also in a group that the user has folded.
      if (query) setBlock(g.el, false);
    }
    if (!query) restoreWithin(scroll);
    nothing.hidden = hits().length > 0;
    said.textContent = `Nothing here is called ${query}.`;
    showStart();
    scroll.scrollTop = 0;
  };
  const empty = () => {
    field.value = '';
    look();
    field.focus();
  };
  field.addEventListener('input', look);
  field.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && asked()) hits()[0]?.add();
    if (e.key !== 'Escape') return;
    if (field.value) empty();
    else field.blur();
  });

  const update = () => {
    for (const c of cards) c.update(store.state.site);
    showStart();
  };
  store.on(['site'], update);
  update();
  return { el: h('div.site-add', {}, field, scroll), search: () => field.focus() };
}
