/** A field with a word in it to type over. Enter or a click elsewhere takes it, Escape gives it up. */
import { LIMITS } from '../../core/site/saved';
import { h } from '../dom/h';

export interface Word {
  el: HTMLInputElement;
  /** The word as it is now; what is being typed stays. */
  show(text: string): void;
}

/** `take` hears only of another word than the one that was there. */
export function wordBox(name: string, take: (text: string) => void, most: number = LIMITS.name): Word {
  let typed = false, now = '';
  const el = h('input', { maxLength: most, autocomplete: 'off', 'aria-label': name });
  el.spellcheck = false;
  const settle = (keep: boolean) => {
    const text = el.value.trim(), changes = typed && keep && text !== now;
    typed = false;
    el.value = now;
    if (changes) take(text);
  };
  el.addEventListener('input', () => (typed = true));
  el.addEventListener('blur', () => document.hasFocus() && settle(true));
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    settle(e.key === 'Enter');
    el.blur();
  });
  return {
    el,
    show(text) {
      now = text;
      if (!typed && el.value !== text) el.value = text;
    },
  };
}
