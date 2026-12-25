/** The three connected parts of a built robot, each with its drawing and its figure. A click opens the list to choose another from. */
import type { PartCard } from '../../../app/library/builder/parts';
import type { Part } from '../../../core/build/choices';
import { h, replace } from '../../dom/h';
import { icon } from '../../widgets/icons';
import { partArt } from './drawings/part';
import { ARROW } from './icons';

const PARTS: [part: Part, label: string, does: string][] = [['base', 'Base', 'carries'], ['arm', 'Arm', 'lifts'], ['tool', 'Tool', 'weighs']];

export interface PathState {
  cards: Record<Part, PartCard>;
  /** The tool belongs to the arm, so there is none to choose. */
  kept: boolean;
  open: Part | null;
  /** The part whose robot is on its way to the stage. */
  coming: Part | null;
}

interface Slot {
  el: HTMLButtonElement;
  update(card: PartCard, s: PathState): void;
}

function slot(part: Part, label: string, does: string, choose: (part: Part) => void): Slot {
  const tile = h('span.built-tile'), name = h('b'), figure = h('b'), detail = h('small'), spinner = h('i.spinner', { hidden: true, title: 'On its way' });
  const el = h('button.built-part', { onclick: () => choose(part), dataset: { part } },
    tile, h('span.built-kind', {}, label, spinner), h('span.built-named', {}, name), h('span.built-figure', {}, figure), h('span.built-does', {}, detail));
  let drawn = '';
  return {
    el,
    update(card, { kept, open, coming }) {
      const fixed = part === 'tool' && kept;
      const now = `${card.id} ${card.name}`;
      if (drawn !== now) replace(tile, partArt(part, card));
      drawn = now;
      name.textContent = card.name;
      figure.textContent = card.weight;
      detail.textContent = fixed ? card.detail : card.weight ? does : part === 'tool' ? '' : 'Not stated';
      spinner.hidden = coming !== part;
      el.disabled = fixed;
      el.title = fixed ? `${card.name}. ${card.detail}.` : `${card.name}. Click to choose another ${part}.`;
      el.classList.toggle('on', open === part);
      el.classList.toggle('kept', fixed);
      el.classList.toggle('coming', coming === part);
      el.setAttribute('aria-expanded', String(open === part));
    },
  };
}

export function partPath(choose: (part: Part) => void): { el: HTMLElement; update(s: PathState): void } {
  const slots = PARTS.map(([part, label, does]) => ({ part, ...slot(part, label, does, choose) }));
  const el = h('div.built-path', { role: 'group', 'aria-label': 'Parts of this robot' }, ...slots.flatMap((s, i) => (i ? [icon(ARROW, 'ico built-arrow'), s.el] : [s.el])));
  return {
    el,
    update(s) {
      el.classList.toggle('compact', !!s.open);
      for (const one of slots) one.update(s.cards[one.part], s);
    },
  };
}
