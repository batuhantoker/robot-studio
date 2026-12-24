/** A new hall, round everything that stands there. */
import { flat, into, out } from '../../frames';
import type { Field, Grip, Kind } from '../../kind';
import { made } from '../../kinds';
import type { Layout } from '../../layout';
import { topOf } from '../../solids';
import type { Settings, Spot } from '../../types';
import { type Robots, obstacles, onGrid } from '../place';
import type { Fit } from './ends';
import { type Box, around, boxOf } from './floor';

/** Between the walls and what stands next to them, and between the roof and what is under it (m). */
const SPARE = 1, OVER = 0.5;

export const isHall = (kind: Kind): boolean => !!kind.single && !!kind.wall;

/** The ends of a hall that are dragged along x, or along y. */
export const across = (grips: readonly Grip[], along: 'x' | 'y'): Grip[] => grips.filter(({ at }) => (Math.abs(Math.cos(at.yaw)) > 0.5) === (along === 'x'));

/** A length in the steps of its field, no shorter than how the kind comes. */
function atLeast(field: Field | undefined, wanted: number): number {
  return field?.type === 'number' ? Math.min(Math.max(Math.ceil(wanted / field.step - 1e-6) * field.step, field.start), field.max) : wanted;
}

/** Everything on the stage, marks and the rounds people walk too, in a frame turned by `yaw`; and how high it is. */
function reachOf(layout: Layout, robots: Robots, yaw: number): { floor: Box; top: number } | null {
  const paths = [...layout.items.values()].flatMap((p) => (p.kind.path ? p.it.path.map(([x, y]) => out(p.item.at, flat(x, y))) : [])).map(({ x, y }): Box => {
    const p = into(flat(0, 0, yaw), flat(x, y));
    return [p.x, p.x, p.y, p.y];
  });
  const solids = obstacles(layout, robots), all = [...solids.map((s) => boxOf(s, -yaw)), ...paths];
  return all.length ? { floor: around(all), top: Math.max(0, ...solids.map(topOf)) } : null;
}

/** Its floor so that all of it has room, with the long side across the view unless it is smaller the other way round. */
export function roundAll(layout: Layout, robots: Robots, kind: Kind, view: Spot, set: Settings): Fit {
  const grips = kind.grips?.(made(kind, { set })) ?? [], [x] = across(grips, 'x'), [y] = across(grips, 'y'), { height } = kind.fields;
  const fits = [view.yaw, view.yaw - Math.PI / 2].map((yaw) => {
    const all = reachOf(layout, robots, yaw), [x0, x1, y0, y1] = all?.floor ?? [0, 0, 0, 0], mid = all ? flat(onGrid((x0 + x1) / 2), onGrid((y0 + y1) / 2)) : into(flat(0, 0, yaw), view);
    const [long, wide] = all ? [Math.max(x1 - mid.x, mid.x - x0), Math.max(y1 - mid.y, mid.y - y0)].map((half) => 2 * (half + SPARE)) : [0, 0];
    const size = [atLeast(kind.fields[x?.field], long), atLeast(kind.fields[y?.field], wide)], at = out(flat(0, 0, yaw), mid);
    const sized = { ...(x && y && { [x.field]: size[0], [y.field]: size[1] }), ...(all && height?.type === 'number' && { height: atLeast(height, all.top + OVER) }), ...set };
    return { at: { x: onGrid(at.x) + 0, y: onGrid(at.y) + 0, yaw: yaw + 0 }, set: sized, floor: size[0] * size[1] };
  });
  const [wide, deep] = fits, { at, set: sized } = deep.floor < wide.floor - 1e-6 ? deep : wide;
  return { at, set: sized };
}
