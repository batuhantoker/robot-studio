/** The Analysis tab of the Stage mode: how the line is doing, item by item. */
import type { SiteController } from '../../../app/controller/site/controller';
import type { Store } from '../../../app/state/store';
import type { StudioState } from '../../../app/state/types';
import { called } from '../../../core/site/edit/change';
import { h, replace } from '../../dom/h';

export function siteReport(store: Store<StudioState>, site: SiteController): HTMLElement {
  const rows = h('div.site-says');
  const el = h('div.section', {}, h('header', {}, h('span.cap', {}, 'The line')), rows);
  const render = () => {
    if (store.state.mode !== 'stage') return;
    const { plant } = site;
    replace(rows, ...store.state.site.items.flatMap((i) => {
      const say = plant.says(i.id);
      return say ? [h('div.site-say', { class: say.state }, h('b', {}, called(store.state.site, i)), h('span.mu', {}, say.text))] : [];
    }));
  };
  site.watch(render, 4);
  store.on(['mode', 'site'], render);
  return el;
}
