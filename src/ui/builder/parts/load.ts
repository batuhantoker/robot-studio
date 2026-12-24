/** What the robot is meant to lift: two buttons and a number to type. */
import { stepLoad } from '../../../core/build/load-steps';
import { h } from '../../dom/h';

export function loadField(commit: (kg: number) => void): { el: HTMLElement; update(kg: number): void } {
  let now = 0;
  const step = (up: boolean) => commit(stepLoad(now, up));
  const input = h('input', { type: 'number', min: '0', max: '1000', step: 'any', inputMode: 'decimal', 'aria-label': 'What it should lift, in kg' });
  input.addEventListener('input', () => input.value !== '' && Number(input.value) >= 0 && commit(Number(input.value)));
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
    el: h('div.built-load', {}, h('span.cap', {}, 'It lifts'), h('div.built-stepper', {}, less, h('label', {}, input, h('span', {}, 'kg')), most)),
    update(kg) {
      now = kg;
      less.disabled = kg <= 0;
      if (document.activeElement !== input) input.value = String(+kg.toFixed(3));
    },
  };
}
