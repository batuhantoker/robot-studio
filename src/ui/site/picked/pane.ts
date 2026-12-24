/** The settings of the one thing that is picked. */
import { called } from '../../../core/site/edit/change';
import type { Field } from '../../../core/site/kind';
import type { Setting } from '../../../core/site/types';
import { h, replace } from '../../dom/h';
import type { Desk } from '../desk';

function fieldRow(f: Field, v: Setting, set: (v: Setting) => void): HTMLElement {
  if (f.type === 'number') return h('div.field', {}, h('label', {}, f.label), h('input.num', { type: 'number', min: f.min, max: f.max, step: f.step, value: String(v), onchange: (e: Event) => set(Number((e.target as HTMLInputElement).value)) }));
  if (f.type === 'switch') return h('div.field', {}, h('label', {}, f.label), h('input', { type: 'checkbox', checked: v, onchange: (e: Event) => set((e.target as HTMLInputElement).checked) }));
  const options = f.type === 'choice' ? f.options : [];
  return h('div.field', {}, h('label', {}, f.label), h('select', { onchange: (e: Event) => set((e.target as HTMLSelectElement).value) }, ...options.map(([id, label]) => h('option', { value: id, selected: id === v }, label))));
}

export function pickedPane({ store, site }: Desk): HTMLElement {
  const el = h('div.site-picked');
  const render = () => {
    const [id, ...more] = store.state.picked, thing = id && !more.length ? site.plant.layout.items.get(id) : undefined;
    replace(el, ...(thing ? [
      h('div.cap.mu', {}, called(thing.item)),
      ...Object.entries(thing.kind.fields as Record<string, Field>).filter(([, { when }]) => !when || thing.it.set[when[0]] === when[1]).map(([k, f]) => fieldRow(f, thing.it.set[k], (v) => site.edit(id, { set: { [k]: v } }))),
      h('button.tb', { onclick: () => site.remove(id) }, 'Delete'),
    ] : []));
  };
  store.on(['site', 'picked'], render);
  return el;
}
