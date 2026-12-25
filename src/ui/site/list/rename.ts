/** A name typed over where it stands: Enter keeps it, Esc goes back, and an empty one takes it away. */
import { h } from '../../dom/h';
import { LIMITS } from '../../../core/site/saved';

/** `own` is what it is called without a name; `keep` hears of a change alone. */
export function typeOver(name: HTMLElement, own: string, keep: (name: string) => void): void {
  const was = name.textContent ?? '', field = h('input.text', { value: was, maxLength: LIMITS.name, spellcheck: false, autocomplete: 'off', placeholder: own, 'aria-label': 'Its name' });
  let typing = true;
  const end = (keeps: boolean) => {
    if (!typing) return;
    // Taking the field away takes its focus too, which ends it once more.
    typing = false;
    const now = field.value.trim();
    field.remove();
    name.hidden = false;
    if (keeps && now !== was) keep(now === own ? '' : now);
  };
  field.addEventListener('blur', () => document.hasFocus() && end(true));
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') end(e.key === 'Enter');
  });
  name.hidden = true;
  name.after(field);
  field.select();
}
