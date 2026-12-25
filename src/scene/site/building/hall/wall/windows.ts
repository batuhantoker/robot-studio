/** Windows in the walls of a hall: where they are, and their panes and bars. */
import type * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type HallSet, type Side, isEnd } from '../../../../../core/site/building/parts/shell';
import { PAINT } from '../../../paints';
import { bar } from '../../../shapes';
import type { Faces, Hole } from '../faces';

/** How high the solid lower part of the walls is (m). */
export const LOWER: Record<string, number> = { workshop: 1.02, warehouse: 1.2, hangar: 0.35 };

/** A workshop has a band of them along both sides, high enough that shelves fit below. */
export function windowsOf({ type, length, height }: HallSet, side: Side): Hole[] {
  if (type !== 'workshop' || isEnd(side)) return [];
  const half = length / 2 - 0.5;
  return [{ from: -half, to: half, low: Math.max(1.6, height * 0.46), high: height - 0.95 }];
}

/** How far the panes stand back behind the sheet, and the least width of one (m). */
const DEEP = 0.07, PANE = 1.15;

type At = (x: number) => (u: number, v: number) => Vec3;

/** Panes, the bars that hold them, and the sheet's edge round them. */
export function glaze(parent: THREE.Object3D, w: Hole, at: At, x: number, panes: Faces, edge: Faces): void {
  const back = at(x + DEEP), front = at(x);
  panes.face(back, [w.from, w.to], [w.low, w.high]);
  const round = [[w.from, w.low], [w.to, w.low], [w.to, w.high], [w.from, w.high]] as const;
  round.forEach(([u, v], i) => {
    const [p, q] = round[(i + 1) % 4];
    edge.piece([front(u, v), front(p, q), back(p, q), back(u, v)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  });
  const n = Math.max(1, Math.round((w.to - w.from) / PANE)), hold = at(x + DEEP - 0.02), m = PAINT.trim();
  for (let i = 0; i <= n; i++) {
    const u = w.from + ((w.to - w.from) * i) / n;
    bar(parent, i % 5 ? 0.018 : 0.034, m, hold(u, w.low), hold(u, w.high), 4);
  }
  const middle = w.high - w.low > 1.2 ? [(w.low * 2 + w.high) / 3] : [];
  for (const v of [w.low + 0.02, ...middle, w.high - 0.02]) bar(parent, 0.026, m, hold(w.from, v), hold(w.to, v), 4);
}
