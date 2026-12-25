/** The Stage tab: the stage's name, then what can be put on it or what stands there, and at its foot the settings of what is picked. */
import { h } from '../dom/h';
import { isMobile } from '../shell/mobile/media';
import { reveal } from '../shell/reveal';
import { whileStaging } from '../shell/staging';
import { segmented } from '../widgets/segmented';
import { addPane } from './add/pane';
import type { Desk } from './desk';
import { listPane } from './list/pane';
import { pickedPane } from './picked/pane';
import { stagesHead } from './stages/head';
import { readyStages } from './stages/open';

type View = 'add' | 'list';

export function mountSitePanel(pane: HTMLElement, desk: Desk): void {
  const { store } = desk, ready = readyStages(desk), add = addPane(desk, ready), views: Record<View, HTMLElement> = { add: add.el, list: listPane(desk) };
  const count = h('i'), tabs = segmented<View>([['add', 'Add'], ['list', 'On the stage']], 'add', (v) => show(v));
  const show = (view: View) => {
    tabs.set(view);
    for (const b of tabs.el.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === view));
    for (const [k, v] of Object.entries(views)) v.hidden = k !== view;
  };
  const body = h('div.site-body', {}, tabs.el, views.add, views.list, pickedPane(desk));
  tabs.el.classList.add('site-switch');
  views.list.classList.add('site-scroll');
  const [adding, standing] = tabs.el.querySelectorAll('button');
  adding.title = 'What can be put on the stage';
  standing.title = 'What stands on it now';
  standing.append(' ', count);
  show('add');
  pane.classList.add('site-tab');
  pane.append(stagesHead(desk, (open) => (body.hidden = open), ready), body);
  const tell = () => (count.textContent = String(store.state.site.items.length + store.state.scene.length));
  store.on(['site', 'scene'], tell);
  tell();

  const { classList } = document.documentElement;
  whileStaging(store, () => {
    classList.add('staging');
    return () => classList.remove('staging');
  });
  const staging = () => store.state.mode === 'stage';
  // The next key is for the stage, not for the button that was clicked last.
  addEventListener('click', (e) => staging() && e.detail && (e.target as Element).closest('button')?.blur());
  addEventListener('keydown', (e) => {
    if (e.key !== '/' || !staging() || (e.target as Element).closest?.('input, select, textarea')) return;
    e.preventDefault();
    // Robots are searched by the same key in every other mode.
    e.stopImmediatePropagation();
    if (isMobile() || body.hidden) return;
    reveal('stage');
    show('add');
    add.search();
  }, { capture: true });
}
