/** The name of the stage, typed over in place, and the way to the user's other stages, which take the place of the rest of the tab while they are `open`. */
import { h } from '../../dom/h';
import type { Desk } from '../desk';

export function stagesHead({ store, site }: Desk, _open: (open: boolean) => void): HTMLElement {
  const name = h('input.site-name', { 'aria-label': 'Name of the stage', maxLength: 60, onchange: () => {
    const { site: now } = store.state;
    if (name.value.trim()) site.change({ ...now, name: name.value.trim() });
    else name.value = now.name;
  } });
  const render = () => (name.value = store.state.site.name);
  store.on(['site'], render);
  render();
  return h('div.site-head', {}, name);
}
