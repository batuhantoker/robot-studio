/** Where daylight comes through a roof: along its ridge, across each bay, or in two strips. */
import { type HallSet, framesOf } from '../../../../../core/site/building/parts/shell';
import type { Hole } from '../faces';

/** On both sides of the ridge, `from` and `to` across the hall; all along it, or `half` its width in every bay (m). */
export function roofLight({ type, width }: HallSet): { from: number; to: number; long: boolean; half: number } {
  const half = width / 2;
  if (type === 'workshop') return { from: 0, to: Math.min(0.95, half * 0.3), long: true, half: 0 };
  if (type === 'hangar') return { from: half * 0.42, to: half * 0.42 + Math.min(1.3, half * 0.16), long: true, half: 0 };
  return { from: half * 0.16, to: half * 0.8, long: false, half: 0.55 };
}

/** As holes in the sheet of the roof, along the hall and across it. */
export function openings(set: HallSet): Hole[] {
  const { from, to, long, half } = roofLight(set), xs = framesOf(set), end = set.length / 2 - 0.8;
  const spans = long ? [[-end, end]] : xs.slice(1).map((x, i) => [(x + xs[i]) / 2 - half, (x + xs[i]) / 2 + half]);
  const across = from === 0 ? [[-to, to]] : [[-to, -from], [from, to]];
  return spans.flatMap(([a, b]) => across.map(([low, high]) => ({ from: a, to: b, low, high })));
}
