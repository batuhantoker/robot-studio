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

export const readyRow = (stages: readonly Ready[]): HTMLElement =>
  group('Start from a ready-made one', h('div.site-ready', {}, ...stages.slice(0, SHOWN).map(({ id, name, plan, open }) =>
    h('button.site-card', { dataset: { id }, title: 'Open a copy of it', onclick: open }, drawn(plan), h('b', {}, name)))));
