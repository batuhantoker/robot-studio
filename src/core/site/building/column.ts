/** A steel column that stands by itself, with a yellow guard against trucks. */
import { upon } from '../frames';
import type { Kind } from '../kind';
import type { Setting } from '../types';

export interface ColumnSet extends Record<string, Setting> {
  height: number;
  guard: boolean;
}

/** How deep and wide the column, its foot plate and its guard are, and how high the guard is (m). */
export const COLUMN = { deep: 0.2, plate: 0.36, guard: 0.44, high: 1.1 };

export const column: Kind<ColumnSet, undefined> = {
  id: 'column',
  group: 'building',
  label: 'Column',
  hint: 'Steel, with a guard round its foot',
  fields: {
    height: { type: 'number', label: 'Height', min: 2, max: 14, step: 0.1, start: 5, unit: 'm' },
    guard: { type: 'switch', label: 'Guard', start: true },
  },
  solids: ({ set: { height, guard } }) => [
    { part: 'column', shape: 'box', at: upon(0), size: [COLUMN.deep, COLUMN.deep, height] },
    guard ? { part: 'column guard', shape: 'box', at: upon(0), size: [COLUMN.guard, COLUMN.guard, COLUMN.high] }
      : { part: 'foot plate', shape: 'box', at: upon(0), size: [COLUMN.plate, COLUMN.plate, 0.03] },
  ],
};
