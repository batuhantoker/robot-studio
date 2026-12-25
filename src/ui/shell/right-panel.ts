/** Right column: Live readouts, Math derivations, and Analysis tools. */
import type { Store } from '../../app/state/store';
import type { RightTab, StudioState } from '../../app/state/types';
import { h } from '../dom/h';
import { ICON, icon } from '../widgets/icons';
import { whileStaging } from './staging';

export function mountRightTabs(el: HTMLElement, store: Store<StudioState>): Record<RightTab, HTMLElement> {
  const panes: Record<RightTab, HTMLElement> = { live: h('div.pane'), math: h('div.pane'), analysis: h('div.pane') };
  const labels: [RightTab, string][] = [['live', 'Live'], ['math', 'Math'], ['analysis', 'Analysis']];
  // Stage has a choice of its own, so that the next mode finds the tab it would have had without it.
  let staged: RightTab | null = null;
  const open = (tab: RightTab) => {
    if (!staged) return store.set({ tab });
    staged = tab;
    render();
  };
  const buttons = labels.map(([tab, label]) => h('button', { onclick: () => open(tab), dataset: { tab } }, icon(ICON[tab]), h('span', {}, label)));
  el.append(h('nav.tabs', {}, ...buttons), panes.live, panes.math, panes.analysis);
  const render = () => {
    const shown = staged ?? store.state.tab;
    for (const b of buttons) b.classList.toggle('on', b.dataset.tab === shown);
    for (const [tab, pane] of Object.entries(panes)) pane.style.display = tab === shown ? '' : 'none';
  };
  store.on(['tab'], render);
  render();
  whileStaging(store, () => {
    staged = 'analysis';
    render();
    return () => {
      staged = null;
      render();
    };
  });
  return panes;
}
