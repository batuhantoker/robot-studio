/** One of several: a switch while its words fit beside each other, else a menu. */
import type { ChoiceField, SwitchField } from '../../../../core/site/kind';
import { choicesOf } from '../../../../core/site/kinds';
import { h } from '../../../dom/h';
import { buttons, menu } from './menu';
import { type Row, type Subject, rowOf } from './row';

/** More than these are never side by side. */
const BESIDE = 3;

export function switchRow(f: SwitchField, { set }: Subject): Row {
  const side = buttons(f.label, [['no', 'No'], ['yes', 'Yes']], (v) => set(v === 'yes'));
  return { el: rowOf(f, side.el), update: (v) => side.set(v ? 'yes' : 'no') };
}

export function choiceRow(f: ChoiceField, { set }: Subject): Row {
  const list = menu(f.label, f.options, set);
  let offered = f.options;
  if (f.of || f.options.length > BESIDE) return {
    el: rowOf(f, list.el),
    update(v, all) {
      const { options } = choicesOf(f, all);
      if (options !== offered) list.offer((offered = options));
      list.set(String(v));
    },
  };
  const side = buttons(f.label, f.options, set), cell = h('div.site-choice', {}, side.el, list.el);
  new ResizeObserver(() => cell.classList.toggle('long', side.el.scrollWidth > side.el.clientWidth)).observe(cell);
  return {
    el: rowOf(f, cell),
    update(v) {
      list.set(String(v));
      side.set(String(v));
    },
  };
}
