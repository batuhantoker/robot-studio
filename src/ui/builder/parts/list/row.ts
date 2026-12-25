/** One part to choose: its drawing, its name and maker, and its figure or why it won't do. */
import type { PartRow } from '../../../../app/library/builder/parts';
import type { Part } from '../../../../core/build/choices';
import { h } from '../../../dom/h';
import { icon } from '../../../widgets/icons';
import { partArt } from '../drawings/part';
import { CHECK } from '../icons';

export interface Row {
  id: string;
  el: HTMLButtonElement;
  update(now: PartRow, picked: boolean): void;
}

export function partRow(part: Part, first: PartRow, pick: (row: PartRow) => void): Row {
  let row = first;
  const weight = h('b'), size = h('small');
  const el = h('button.built-choice', { onclick: () => pick(row), dataset: { id: row.id } },
    h('span.built-tile', {}, partArt(part, row)),
    h('span', {}, h('span.built-choice-line', {}, h('b', {}, row.name), weight), h('span.built-choice-line', {}, h('small', {}, row.detail), size)),
    icon(CHECK, 'ico built-check'));
  return {
    id: row.id, el,
    update(now, picked) {
      row = now;
      weight.textContent = now.weight || (part === 'tool' ? '' : 'Not stated');
      size.textContent = now.why ?? now.size;
      el.title = [`${now.name}, ${now.detail}`, now.why].filter(Boolean).join('. ');
      el.classList.toggle('no', !!now.why);
      el.classList.toggle('unstated', !now.weight);
      el.classList.toggle('on', picked);
      el.setAttribute('aria-pressed', String(picked));
    },
  };
}
