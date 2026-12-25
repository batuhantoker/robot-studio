/** The controls to choose one of several: a menu, or buttons side by side. Both say aloud what they are for. */
import { h } from '../../../dom/h';
import { segmented } from '../../../widgets/segmented';

export type Options = readonly (readonly [value: string, label: string])[];

export interface Control {
  el: HTMLElement;
  set(v: string): void;
}

export interface Menu extends Control {
  /** With other things to choose from. */
  offer(options: Options): void;
}

export function menu(name: string, options: Options, onChange: (v: string) => void): Menu {
  let pointed = false;
  const el = h('select', { 'aria-label': name });
  // Its words may be cut off.
  const title = () => (el.title = `${name}: ${el.selectedOptions[0]?.text ?? ''}`);
  const offer = (all: Options) => el.replaceChildren(...all.map(([value, label]) => h('option', { value }, label)));
  el.addEventListener('pointerdown', () => (pointed = true));
  el.addEventListener('keydown', () => (pointed = false));
  el.addEventListener('change', () => {
    onChange(el.value);
    // Chosen with the pointer, the next key means the stage.
    if (pointed) el.blur();
  });
  offer(options);
  return {
    el, offer,
    set(v) {
      if (el.value !== v) el.value = v;
      title();
    },
  };
}

export function buttons(name: string, options: Options, onChange: (v: string) => void): Control {
  const { el, set } = segmented(options.map(([v, label]): [string, string] => [v, label]), '', onChange), all = [...el.children];
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', name);
  all.forEach((b, i) => b.setAttribute('title', `${name}: ${options[i][1]}`));
  return {
    el,
    set(v) {
      set(v);
      all.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v)));
    },
  };
}
