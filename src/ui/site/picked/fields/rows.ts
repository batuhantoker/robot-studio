/** All that can be set on a thing, in the order of its kind, or for a robot on its place: its job, and how high it stands. */
import type { Field, Kind } from '../../../../core/site/kind';
import { isUsed, made } from '../../../../core/site/kinds';
import { PLACE } from '../../../../core/site/robots/fields';
import type { Settings } from '../../../../core/site/types';
import { h, replace } from '../../../dom/h';
import type { Skill } from '../../../stage/scene-robots/controls';
import type { Desk } from '../../desk';
import type { Pointing } from '../choosing';
import type { Part, Picked } from '../picked';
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

interface Settable {
  id: string;
  kind: Pick<Kind, 'fields' | 'path' | 'drawn'>;
  set: Settings;
  /** Whether one of them is of no use to it. */
  lacks(key: string): boolean;
}

/** Whether a setting is of use to a robot: that hangs on its tool. A job that it was given stays in sight, so that it can be taken off it. */
export function suits(key: string, { does, stands }: Skill, { from, at, to, on }: Settings): boolean {
  // Shown by a row of its own.
  if (key === 'tool') return false;
  if (key === 'stand') return stands;
  if (key === 'speed') return !!on && does !== 'welds';
  return key === 'on' ? does === 'covers' || does === 'welds' || !!on : does === 'holds' || !!(from || at || to);
}

function settable({ site, robots }: Pick<Desk, 'site' | 'robots'>, { thing, robot }: Pick<Picked, 'thing' | 'robot'>): Settable | null {
  if (thing) return { id: thing.item.id, kind: thing.kind, set: thing.it.set, lacks: () => false };
  const place = robot && site.plant.layout.site.robots?.find((r) => r.key === robot.key), skill = robot && robots.skill(robot.key);
  if (!place || !skill) return null;
  const { set } = made(PLACE, { set: place.set ?? {} });
  return { id: place.key, kind: PLACE, set, lacks: (key) => !suits(key, skill, set) };
}

export function fieldRows(desk: Desk & Pointing, pull: Pull): Part {
  const el = h('div.site-fields');
  const corners = h('p.site-hint', {}, 'Drag a dot to move a corner, a faint dot to add one.');
  let id = '', kind: Settable['kind'] | null = null, rows: { key: string; f: Field; row: Row }[] = [];
  return {
    el,
    update(picked) {
      const now = settable(desk, picked);
      el.hidden = !now;
      if (!now) return;
      if (now.id !== id || now.kind !== kind) {
        [id, kind] = [now.id, now.kind];
        rows = Object.entries<Field>(kind.fields).map(([key, f]) => ({ key, f, row: rowFor(key, f, subject(desk, pull, id, key)) }));
        replace(el, ...rows.map((r) => r.row.el), kind.path && corners);
      }
      const { set } = now;
      corners.hidden = !isUsed(now.kind.drawn, set);
      for (const { key, f, row } of rows) {
        row.el.hidden = now.lacks(key) || !isUsed(f.when, set);
        row.update(set[key]);
      }
    },
  };
}
