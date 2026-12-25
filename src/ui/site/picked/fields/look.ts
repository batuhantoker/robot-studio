/** Which of its looks a thing has: "‹ 3 of 8 ›", round and round. */
import type { NumberField } from '../../../../core/site/kind';
import { h } from '../../../dom/h';
import { type Row, type Subject, rowOf } from './row';

export function lookRow(f: NumberField, { set }: Subject): Row {
  let now = f.start;
  const many = f.max - f.min + 1, text = h('b', { 'aria-live': 'polite' });
  const step = (sign: string, name: string, by: number) =>
    h('button.icon-btn', { title: name, 'aria-label': name, onclick: () => set(f.min + ((now - f.min + by + many) % many)) }, sign);
  return {
    el: rowOf(f, h('div.site-step', { role: 'group', 'aria-label': f.label }, step('‹', 'The one before', -1), text, step('›', 'The next one', 1))),
    update(v) {
      now = Number(v);
      text.textContent = `${now - f.min + 1} of ${many}`;
    },
  };
}
