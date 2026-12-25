/** What the robot is meant to lift, or how hard it has to push: two buttons and a number to type. */
import { stepLoad } from '../../../core/build/load-steps';
import { h } from '../../dom/h';

/** One kilogram presses with so many newtons. */
const G = 9.81;

export function loadField(commit: (kg: number) => void): { el: HTMLElement; update(kg: number, pushes: boolean): void } {
  /** As shown: in kg, or in whole newtons. */
  let now = 0, newtons = false;
  const say = (v: number) => commit(newtons ? Math.round((1000 * v) / G) / 1000 : v);
  const step = (up: boolean) => say(stepLoad(now, up));
  const input = h('input', { type: 'number', min: '0', max: '1000', step: 'any', inputMode: 'decimal' }), unit = h('span'), does = h('span.cap');
  input.addEventListener('input', () => input.value !== '' && Number(input.value) >= 0 && say(Number(input.value)));
  input.addEventListener('blur', () => (input.value = String(now)));
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') input.blur();
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    step(e.key === 'ArrowUp');
    input.value = String(now);
  });
  const less = h('button', { 'aria-label': 'Less', onclick: () => step(false) }, '−'), most = h('button', { 'aria-label': 'More', onclick: () => step(true) }, '+');
  return {
    el: h('div.built-load', {}, does, h('div.built-stepper', {}, less, h('label', {}, input, unit), most)),
    update(kg, pushes) {
      newtons = pushes;
      now = pushes ? Math.round(kg * G) : +kg.toFixed(3);
      does.textContent = pushes ? 'It pushes' : 'It lifts';
      unit.textContent = pushes ? 'N' : 'kg';
      input.setAttribute('aria-label', pushes ? 'What it should push with, in newtons' : 'What it should lift, in kg');
      less.disabled = kg <= 0;
      if (document.activeElement !== input) input.value = String(now);
    },
  };
}
