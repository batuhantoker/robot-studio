/** Left column: Robots (browse), Build (edit the active robot) and Stage (the place they work in). */
import { h } from '../dom/h';
import { ICON, icon } from './icons';

export interface LeftTabs {
  robots: HTMLElement;
  build: HTMLElement;
  stage: HTMLElement;
  show(tab: 'robots' | 'build' | 'stage'): void;
}

const NAMES = { robots: 'Robots', build: 'Build', stage: 'Stage' };

export function mountLeftTabs(el: HTMLElement): LeftTabs {
  const panes = { robots: h('div.pane'), build: h('div.pane'), stage: h('div.pane') };
  const buttons = (['robots', 'build', 'stage'] as const).map((tab) =>
    h('button', { onclick: () => show(tab), dataset: { tab } }, icon(ICON[tab]), h('span', {}, NAMES[tab])));
  const show = (tab: keyof typeof panes) => {
    for (const b of buttons) b.classList.toggle('on', b.dataset.tab === tab);
    for (const [k, p] of Object.entries(panes)) p.style.display = k === tab ? '' : 'none';
  };
  el.append(h('nav.tabs', {}, ...buttons), panes.robots, panes.build, panes.stage);
  show('robots');
  return { ...panes, show };
}
