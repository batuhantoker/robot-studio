/** The small line under a name: the line it stands in, how it is doing, or its size. */
import { joined, lines } from '../../../core/site/edit/lines';
import type { Layout, Placed } from '../../../core/site/layout';
import type { State } from '../../../core/site/run/behaviour';
import type { Plant } from '../../../core/site/run/plant';
import type { Doing } from '../../stage/scene-robots/controls';
import { shown } from './numbers';

export interface Status {
  text: string;
  /** Shown as a dot before it. */
  state?: State;
  /** Everything in its line, for a conveyor that is joined to others. */
  line?: readonly string[];
}

/** The lines of a stage, worked out once for as long as it stays as it is. */
const known = new WeakMap<Layout, string[][]>();
function linesOf(layout: Layout): string[][] {
  const there = known.get(layout) ?? lines(layout);
  known.set(layout, there);
  return there;
}

export function statusOf(plant: Pick<Plant, 'layout' | 'says'>, id: string): Status {
  const { layout } = plant, thing = layout.items.get(id);
  if (!thing) return { text: '' };
  const line = thing.kind.group === 'belts' && joined(layout, [id]).size > 1 ? linesOf(layout).find((l) => l.includes(id)) : undefined;
  if (line) return { text: `In a line of ${line.length}.`, line };
  return plant.says(id) ?? { text: sizeOf(thing) };
}

/** The floor it takes, the longer side first; for something round how wide it is. */
export function sizeOf({ kind, it }: Pick<Placed, 'kind' | 'it'>): string {
  const solids = kind.solids(it), round = solids.every((s) => s.shape === 'drum');
  const [a, b] = (['x', 'y'] as const).map((axis) => {
    const spans = solids.map(({ shape, at, size: [l, w] }) => {
      const [along, across] = axis === 'x' ? [Math.cos(at.yaw), Math.sin(at.yaw)] : [Math.sin(at.yaw), Math.cos(at.yaw)];
      const half = shape === 'drum' ? l / 2 : (Math.abs(along) * l + Math.abs(across) * w) / 2;
      return [at[axis] - half, at[axis] + half];
    });
    return Math.max(...spans.map(([, to]) => to)) - Math.min(...spans.map(([from]) => from));
  });
  const metres = (v: number) => shown(+v.toFixed(v < 10 ? 2 : 1));
  if (!solids.length) return '';
  return round && Math.abs(a - b) < 0.01 ? `${metres(a)} m across` : `${metres(Math.max(a, b))} × ${metres(Math.min(a, b))} m`;
}

/** A robot in control that plays nothing holds still, whatever mode it is in. */
export function doingOf(doing: Doing | null, active: boolean): Status {
  if (!doing || (active && !doing.plays)) return { text: 'Holds its pose' };
  return { text: doing.label, ...(doing.plays && { state: 'works' }) };
}
