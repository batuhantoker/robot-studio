/** What the makers' figures leave open. */
import type { PartCard } from '../../../app/library/builder/parts';
import { h, replace } from '../../dom/h';
import { icon } from '../../widgets/icons';
import { LINK_OUT } from './icons';

const source = (card: PartCard) =>
  h('a', { href: card.source, target: '_blank', rel: 'noopener', title: `Where the figures of the ${card.name} are stated` }, 'Source', icon(LINK_OUT));

/** `full` says of each part whose note it is and where its figures are stated; without, there is room for the words alone. */
export function partNotes(full: boolean): { el: HTMLElement; update(cards: PartCard[]): void } {
  const el = h('div.built-notes');
  let shown = '';
  return {
    el,
    update(cards) {
      const now = cards.map((c) => c.id).join();
      if (now === shown) return;
      shown = now;
      replace(el, ...cards.filter((c) => c.source).map((c) => {
        const text = c.note ?? 'Figures as its maker states them.';
        return full ? h('p.note', {}, h('b', {}, `${c.name}: `), `${text} `, source(c)) : h('p.note', { title: text }, text);
      }));
    },
  };
}
