/** The sentence on what to do or what holds things up. A click on a name in it picks the thing. */
import type { Verdict, Word } from '../../../core/site/run/counts/verdict';
import { h, replace } from '../../dom/h';
import { hide, say } from './row';

/** Text, or a name together with the mark after it, which then never begins a line. */
export interface Piece {
  text: string;
  /** The thing it names; '' for one that isn't there yet. */
  thing?: string;
  mark?: string;
}

const MARK = /^[.,:]/;

export function pieces(words: readonly Word[], called: (thing: string) => string): Piece[] {
  return words.map((w, i): Piece => {
    const before = words[i - 1] ?? '', after = words[i + 1];
    if (typeof w === 'string') return { text: typeof before === 'string' ? w : w.replace(MARK, '') };
    const mark = (typeof after === 'string' && MARK.exec(after)?.[0]) || '';
    return 'thing' in w ? { text: called(w.thing), thing: w.thing, mark } : { text: w.name, thing: '', mark };
  }).filter(({ text }) => text);
}

export function sentence(pick: (id: string) => void, add: (at: string) => void): { el: HTMLElement; show(v: Verdict, called: (thing: string) => string): void } {
  const text = h('span'), operator = h('button.tb', { hidden: true, onclick: () => add(at) }, 'Add an operator'), el = h('p.site-verdict', {}, text, operator);
  let shape = '', at = '', told: HTMLElement[] = [];
  const name = ({ thing, mark }: Piece): [HTMLElement, HTMLElement] => {
    const its = thing ? h('button', { title: 'Select it on the stage', onclick: () => pick(thing) }) : h('b');
    return [its, h('span.site-named', {}, its, mark)];
  };
  return {
    el,
    show(v, called) {
      const all = pieces(v.words, called), now = JSON.stringify(all.map(({ thing, mark }) => [thing, mark]));
      if (now !== shape) {
        const made = all.map((p): [HTMLElement, HTMLElement] => {
          const plain = h('span');
          return p.thing === undefined ? [plain, plain] : name(p);
        });
        told = made.map(([its]) => its);
        replace(text, ...made.map(([, whole]) => whole));
      }
      shape = now;
      all.forEach((p, i) => say(told[i], p.text));
      at = v.operator ?? '';
      hide(operator, !at);
    },
  };
}
