/** What stands on the stage, a row each. */
import { called } from '../../../core/site/edit/change';
import { h, replace } from '../../dom/h';
import type { Desk } from '../desk';

export function listPane({ store, site, robots }: Desk): HTMLElement {
  const el = h('div.site-list');
  const render = () => {
    const { picked, site: { items } } = store.state, row = (id: string, name: string) => h('button.tb', { class: picked.includes(id) ? 'on' : '', onclick: () => site.pick(id) }, name);
    replace(el, ...robots.robots().map((r) => row(r.key, r.name)), ...items.map((i) => row(i.id, called(i))));
  };
  store.on(['site', 'picked', 'scene'], render);
  render();
  return el;
}
