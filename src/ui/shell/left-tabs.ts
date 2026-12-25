/** Left column: Robots (browse), Build (edit the active robot) and Stage (the place they work in). */
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h } from '../dom/h';
import { ICON, icon } from '../widgets/icons';
import { enterMode } from './modes';
import { whileStaging } from './staging';

export interface LeftTabs {
  robots: HTMLElement;
  build: HTMLElement;
  stage: HTMLElement;
  show(tab: 'robots' | 'build' | 'stage'): void;
}

const NAMES = { robots: 'Robots', build: 'Build', stage: 'Stage' };

export function mountLeftTabs(el: HTMLElement, store: Store<StudioState>): LeftTabs {
  const panes = { robots: h('div.pane'), build: h('div.pane'), stage: h('div.pane') };
  const open = (tab: keyof typeof panes) => (tab === 'stage' && store.state.mode !== 'stage' ? enterMode(store, 'stage') : show(tab));
  const buttons = (['robots', 'build', 'stage'] as const).map((tab) =>
    h('button', { onclick: () => open(tab), dataset: { tab } }, icon(ICON[tab]), h('span', {}, NAMES[tab])));
  let shown: keyof typeof panes = 'robots';
  const show = (tab: keyof typeof panes) => {
    shown = tab;
    for (const b of buttons) b.classList.toggle('on', b.dataset.tab === tab);
    for (const [k, p] of Object.entries(panes)) p.style.display = k === tab ? '' : 'none';
  };
  el.append(h('nav.tabs', {}, ...buttons), panes.robots, panes.build, panes.stage);
  show('robots');
  // The Stage tab and its mode go together. The other two can be opened without leaving it, until something on the stage is picked.
  whileStaging(store, () => {
    const before = shown;
    show('stage');
    return () => show(before);
  });
  store.on(['picked'], (s) => s.mode === 'stage' && s.picked.length && show('stage'));
  return { ...panes, show };
}
