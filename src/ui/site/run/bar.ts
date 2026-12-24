/** The dock bar of the Stage mode: run and pause, start over, and how fast its time goes by. */
import type { SiteController } from '../../../app/controller/site/controller';
import type { Store } from '../../../app/state/store';
import type { StudioState } from '../../../app/state/types';
import { h } from '../../dom/h';
import { segmented } from '../../widgets/segmented';

const PACES: [string, string][] = [['1', '1×'], ['2', '2×'], ['5', '5×'], ['10', '10×']];

export function mountSiteBar(stack: HTMLElement, store: Store<StudioState>, site: SiteController): void {
  const run = h('button.tb.primary', { onclick: () => store.set({ surroundings: { ...store.state.surroundings, motion: !store.state.surroundings.motion } }) });
  const pace = segmented(PACES, '1', (v) => store.set({ sitePace: Number(v) }));
  const bar = h('div.toolbar.site-bar', {}, h('span.cap', {}, 'Stage'), run, h('button.tb', { onclick: () => site.plant.restart() }, 'Start over'), pace.el);
  stack.append(bar);
  const render = (s: StudioState) => {
    bar.style.display = s.mode === 'stage' ? '' : 'none';
    run.textContent = s.surroundings.motion ? '❚❚ Pause' : '▶ Run';
    pace.set(String(s.sitePace));
  };
  store.on(['mode', 'surroundings', 'sitePace'], render);
  render(store.state);
}
