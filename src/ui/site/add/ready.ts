/** Stages to start from, a card each, while there is nothing on the user's own. */
import { h } from '../../dom/h';
import { group } from '../group';
import { drawn } from '../icons';

export interface Ready {
  id: string;
  name: string;
  /** Its plan from above, the markup of an SVG. */
  plan: string;
  open(): void;
}

/** The others are under "Your stages". */
const SHOWN = 4;

/** Opens it, and `then` goes on. */
export function readyCard({ id, name, plan, open }: Ready, then?: (byKey: boolean) => void): HTMLElement {
  const says = h('b', {}, name), card = h('button.site-card', {
    dataset: { id }, title: 'Open a copy of it',
    onclick(e: MouseEvent) {
      if (card.ariaBusy) return;
      [card.ariaBusy, says.textContent] = ['true', 'Opening…'];
      // A big one keeps the page busy for a moment: let this show first.
      requestAnimationFrame(() => setTimeout(() => {
        open();
        then?.(!e.detail);
        [card.ariaBusy, says.textContent] = [null, name];
      }));
    },
  }, drawn(plan), says);
  return card;
}

export const readyRow = (stages: readonly Ready[]): HTMLElement =>
  group('Start from a ready-made one', h('div.site-ready', {}, ...stages.slice(0, SHOWN).map((r) => readyCard(r))));
