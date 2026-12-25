/** A number: a slider the stage follows, and a box to type it. */
import type { NumberField } from '../../../../core/site/kind';
import { h } from '../../../dom/h';
import { decimals, limits, shown, stepped, withUnit } from '../numbers';
import { numberBox } from './box';
import { type Row, type Subject, rowOf } from './row';

/** Read aloud, a unit is a word. */
const SPOKEN: Record<NumberField['unit'], string> = { '': '', m: 'metres', 'm/s': 'metres a second', s: 'seconds', kg: 'kilograms', '°': 'degrees', '%': 'percent', '/min': 'a minute' };

export function numberRow(f: NumberField, { hold, set, pulled }: Subject): Row {
  // As short as it goes at first; once it is pulled it keeps its decimals, so that the digits don't jump.
  let least = 0, now = f.start;
  const slider = h('input', { type: 'range', min: String(f.min), max: String(f.max), step: String(f.step), title: limits(f), 'aria-label': f.label });
  const show = (v: number) => {
    now = v;
    const text = shown(v, least);
    box.show(text);
    slider.value = String(v);
    slider.setAttribute('aria-valuetext', withUnit(text, f.unit));
  };
  const go = (v: number) => {
    least = decimals(f.step);
    show(v);
    pulled(v);
  };
  const box = numberBox({
    name: [f.label, SPOKEN[f.unit]].filter(Boolean).join(' in '), title: limits(f), unit: f.unit, take: set,
    step: (by) => go(stepped(f, now, by)),
  });
  slider.addEventListener('pointerdown', hold);
  slider.addEventListener('input', () => go(Number(slider.value)));
  return { el: rowOf(f, slider, box.el), update: (v) => typeof v === 'number' && show(v) };
}
