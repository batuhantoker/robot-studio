/** The Stage tab: what can be put on the stage, what stands there, and the settings of what is picked. */
import type { SiteController } from '../../app/controller/site/controller';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { called } from '../../core/site/edit/change';
import type { Field, Kind } from '../../core/site/kind';
import { GROUPS } from '../../core/site/kinds';
import type { Setting } from '../../core/site/types';
import { h, replace } from '../dom/h';
import { reveal } from '../shell/reveal';

/** One setting of the item that is picked. */
function fieldRow(f: Field, v: Setting, set: (v: Setting) => void): HTMLElement {
  if (f.type === 'number') return h('div.field', {}, h('label', {}, f.label), h('input.num', { type: 'number', min: f.min, max: f.max, step: f.step, value: String(v), onchange: (e: Event) => set(Number((e.target as HTMLInputElement).value)) }));
  if (f.type === 'switch') return h('div.field', {}, h('label', {}, f.label), h('input', { type: 'checkbox', checked: v, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }));
  const options = f.type === 'choice' ? f.options : [];
  return h('div.field', {}, h('label', {}, f.label), h('select', { onchange: (e: Event) => set((e.target as HTMLSelectElement).value) }, ...options.map(([id, label]) => h('option', { value: id, selected: id === v }, label))));
}

export function mountSitePanel(pane: HTMLElement, store: Store<StudioState>, site: SiteController, add: (kind: Kind) => void): void {
  const kinds = h('div'), items = h('div'), picked = h('div');
  pane.append(kinds, picked, items);
  replace(kinds, ...GROUPS.filter((g) => g.kinds.length).flatMap((g) => [
    h('div.cap.mu', {}, g.label), h('div.row', {}, ...g.kinds.map((k) => h('button.tb', { title: k.hint, onclick: () => add(k) }, k.label))),
  ]));
  const render = (s: StudioState) => {
    const at = s.picked ? site.plant.layout.items.get(s.picked) : undefined;
    replace(picked, ...(at ? [
      h('div.cap.mu', {}, called(s.site, at.item)),
      ...Object.entries(at.kind.fields as Record<string, Field>).map(([k, f]) => fieldRow(f, at.it.set[k], (v) => site.edit(at.item.id, { set: { [k]: v } }))),
      h('button.tb', { onclick: () => site.remove(at.item.id) }, 'Remove'),
    ] : []));
    replace(items, h('div.cap.mu', {}, 'On the stage'), ...s.site.items.map((i) => h('button.tb', { class: i.id === s.picked ? 'on' : '', onclick: () => store.set({ picked: i.id }) }, called(s.site, i))));
  };
  store.on(['site', 'picked'], render);
  store.on(['mode'], (s) => s.mode === 'stage' && reveal('stage'));
  render(store.state);
}
