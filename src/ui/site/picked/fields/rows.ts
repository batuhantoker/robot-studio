/** All that can be set on a thing, in the order of its kind. */
import type { Field, Kind } from '../../../../core/site/kind';
import { h, replace } from '../../../dom/h';
import type { Desk } from '../../desk';
import type { Pointing } from '../choosing';
import type { Part } from '../picked';
import type { Pull } from '../pull';
import { choiceRow, switchRow } from './choice';
import { itemRow } from './item';
import { lookRow } from './look';
import { numberRow } from './number';
import { type Row, type Subject, subject } from './row';

function rowFor(key: string, f: Field, to: Subject): Row {
  switch (f.type) {
    case 'number': return key === 'look' ? lookRow(f, to) : numberRow(f, to);
    case 'choice': return choiceRow(f, to);
    case 'switch': return switchRow(f, to);
    case 'item': return itemRow(f, to);
  }
}

export function fieldRows(desk: Desk & Pointing, pull: Pull): Part {
  const el = h('div.site-fields');
  let id = '', kind: Kind | null = null, rows: { key: string; f: Field; row: Row }[] = [];
  return {
    el,
    update({ thing }) {
      el.hidden = !thing;
      if (!thing) return;
      if (thing.item.id !== id || thing.kind !== kind) {
        [id, kind] = [thing.item.id, thing.kind];
        rows = Object.entries<Field>(kind.fields).map(([key, f]) => ({ key, f, row: rowFor(key, f, subject(desk, pull, id, key)) }));
        replace(el, ...rows.map((r) => r.row.el), kind.path && h('p.site-hint', {}, 'Drag a dot to move a corner, a faint dot to add one.'));
      }
      const { set } = thing.it;
      for (const { key, f, row } of rows) {
        row.el.hidden = !!f.when && set[f.when[0]] !== f.when[1];
        row.update(set[key]);
      }
    },
  };
}
