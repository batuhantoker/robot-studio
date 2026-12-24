/** The Stage tab: the stage's name, then what can be put on it or what stands there, and at its foot the settings of what is picked. */
import { h } from '../dom/h';
import { reveal } from '../shell/reveal';
import { segmented } from '../widgets/segmented';
import { addPane } from './add/pane';
import type { Desk } from './desk';
import { listPane } from './list/pane';
import { pickedPane } from './picked/pane';
import { stagesHead } from './stages/head';

export function mountSitePanel(pane: HTMLElement, desk: Desk): void {
  const { store } = desk, views = { add: addPane(desk), list: listPane(desk) };
  const tabs = segmented([['add', 'Add'], ['list', 'On the stage']], 'add', (id) => show(id));
  const show = (id: keyof typeof views) => {
    tabs.set(id);
    for (const [k, v] of Object.entries(views)) v.hidden = k !== id;
  };
  const body = h('div.site-body', {}, tabs.el, views.add, views.list, pickedPane(desk));
  show('add');
  pane.classList.add('site-tab');
  pane.append(stagesHead(desk, (open) => (body.hidden = open)), body);
  store.on(['mode'], (s) => s.mode === 'stage' && reveal('stage'));
}
