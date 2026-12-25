/** A box with a number in it to type over; the arrow keys step it. */
import { h } from '../../../dom/h';
import { read } from '../numbers';

export interface Box {
  el: HTMLElement;
  /** The number as it is now; what is being typed stays. */
  show(text: string): void;
}

export interface BoxOptions {
  /** For screen readers: what it is, and in what unit. */
  name: string;
  title: string;
  /** Before the number and after it. */
  sign?: string;
  unit?: string;
  take(v: number): void;
  /** So many steps up or down. */
  step(by: number): void;
}

export function numberBox({ name, title, sign, unit, take, step }: BoxOptions): Box {
  let typed = false, now = '';
  const input = h('input', { inputMode: 'decimal', autocomplete: 'off', 'aria-label': name });
  const settle = (keep: boolean) => {
    const v = typed && keep ? read(input.value) : null;
    typed = false;
    input.value = now;
    if (v !== null) take(v);
  };
  const marked = () => document.activeElement === input && input.select();
  // The press that gives it the focus sets the cursor first.
  input.addEventListener('focus', () => requestAnimationFrame(marked));
  input.addEventListener('input', () => (typed = true));
  // When another window comes to the front, half a number stays as it is.
  input.addEventListener('blur', () => document.hasFocus() && settle(true));
  input.addEventListener('keydown', (e) => {
    const way = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
    if (way) {
      settle(true);
      step(way * (e.shiftKey ? 10 : 1));
    } else if (e.key === 'Enter' || e.key === 'Escape') {
      settle(e.key === 'Enter');
      input.blur();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  return {
    el: h('label.site-num', { title }, sign && h('i', {}, sign), input, unit),
    show(text) {
      now = text;
      if (typed || input.value === text) return;
      input.value = text;
      marked();
    },
  };
}
