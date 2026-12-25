/** A kind of thing to add: a click puts it on the stage, and it can be dragged to its spot. */
import type { Kind } from '../../../core/site/kind';
import type { Site } from '../../../core/site/types';
import { h } from '../../dom/h';
import type { Desk } from '../desk';
import { itemArt } from '../icons';
import { draggable } from './drag';
import { type Refusal, refused } from './refused';

export interface Card {
  kind: Kind;
  el: HTMLElement;
  add(): void;
  /** Faint while there is a reason not to add it. */
  update(site: Site): void;
}

export function itemCard(desk: Desk, kind: Kind): Card {
  let no: Refusal | null = null;
  const add = () => {
    if (no?.by === 'full') return desk.note(no.says);
    // Of one that is there already this picks the one there is.
    desk.add(kind.id);
  };
  const el = h('button.site-card', { onclick: (e: MouseEvent) => {
    add();
    // The settings that open below may cover a card that was reached by keyboard.
    if (!e.detail) requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest' }));
  } }, h('span.site-tile', {}, itemArt(kind.id)), h('b', {}, kind.label));
  draggable(el, () => (no ? null : { hand: desk.carry(kind.id), art: itemArt(kind.id) }));
  return {
    kind, el, add,
    update(site) {
      no = refused(kind, site);
      el.classList.toggle('off', !!no);
      el.setAttribute('aria-disabled', String(no?.by === 'full'));
      el.title = no?.says ?? `${kind.hint}. Click to add it, or drag it to its spot.`;
    },
  };
}
