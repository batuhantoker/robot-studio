/** What belongs to a wall: a gate goes into the hall's, a light curtain into a fence, and a sign on either, beside the door if there is one. */
import { corners, winding } from '../../building/parts/sides';
import { flat, into, out } from '../../frames';
import type { Field, Grip, Kind, Solid } from '../../kind';
import { made } from '../../kinds';
import type { Layout, Placed } from '../../layout';
import { overlap, topOf } from '../../solids';
import type { Settings, Spot } from '../../types';
import { GRID, type Robots, cutBy, isClear, nearBy, obstacles, onGrid, onStage } from '../place';
import type { Fit } from './ends';
import { around, boxOf } from './floor';
import { across, isHall } from './hall';

/** One side of a wall: its middle on the floor, looking out of what it encloses. */
interface Face {
  of: Placed;
  at: Spot;
  long: number;
}

function facesOf(of: Placed): Face[] {
  const { item, kind, it } = of;
  if (isHall(kind)) {
    const grips = kind.grips?.(it) ?? [], apart = ([a, b]: Grip[]) => (a && b ? Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) : 0);
    return (['x', 'y'] as const).flatMap((along) => across(grips, along).map(({ at }) => ({ of, at: out(item.at, at), long: apart(across(grips, along === 'x' ? 'y' : 'x')) })));
  }
  const path = kind.wall && kind.path ? corners(it.path) : [], outer = winding(path) > 0 ? -1 : 1;
  return path.slice(1).map(([x, y], i) => {
    const [a, b] = path[i];
    return { of, at: out(item.at, flat((a + x) / 2, (b + y) / 2, Math.atan2(y - b, x - a) + (outer * Math.PI) / 2)), long: Math.hypot(x - a, y - b) };
  });
}

/** How high a wall is, whatever stands over its door or its ends. */
const tallOf = ({ it, solids }: Placed): number => Number(it.set.height) || Math.max(0, ...solids.map(topOf));

/** The setting by which something is on a wall, or stands in one, instead of on its own. */
function ownChoice(kind: Kind): Settings | null {
  const [key] = Object.entries<Field>(kind.fields).find(([, f]) => f.type === 'choice' && f.options.some(([v]) => v === 'wall')) ?? [];
  return key ? { [key]: 'wall' } : null;
}

/** Something that belongs to a wall, in its own frame: what it opens, half as wide as it is, and how far any of it reaches. */
interface Fitting {
  solids: readonly Solid[];
  opens: readonly Solid[];
  half: number;
  reach: number;
}

/** A face with the spot from which the nearest place on it is looked for, and with what stands near it. */
interface Side extends Face {
  near: Spot;
  others: Solid[];
}

const sidesOf = (walls: readonly Placed[], { reach }: Fitting, others: readonly Solid[], near: (wall: Placed) => Spot): Side[] =>
  walls.flatMap(facesOf).map((f) => ({ ...f, near: near(f.of), others: nearBy([{ part: 'wall', shape: 'box', at: { ...f.at, z: 0 }, size: [2 * reach, f.long + 2 * reach, 1] }], others) }));

/** A wall of the hall that is cut away for whoever looks counts as this much further (m): what is put there can't be seen. */
const UNSEEN = 6;

/** Places along the faces, those nearest to a spot first; in the middle of a side that has little more room than it takes. */
function* placesOn(faces: readonly Side[], half: number, view: Spot): Generator<Side & { y: number }> {
  const sides = faces.filter((f) => f.long >= 2 * half).map((face) => {
    const { x, y } = into(face.at, face.near), free = face.long / 2 - half, first = free < half ? 0 : Math.min(Math.max(onGrid(y), -free), free);
    const away = Math.cos(face.at.yaw - view.yaw - Math.PI / 2);
    return { face, free, first, way: y < first ? -1 : 1, off: Math.hypot(x, y - first) + (isHall(face.of.kind) && away < -0.5 ? UNSEEN : -1e-6 * away) };
  });
  for (const { face, free, first, way } of sides.sort((a, b) => a.off - b.off)) for (let i = 0; i * GRID <= 2 * free + 1e-6; i++) {
    for (const y of i ? [first + way * i * GRID, first - way * i * GRID] : [first]) if (Math.abs(y) <= free + 1e-6) yield { ...face, y };
  }
}

const doors = (solids: readonly Solid[]): Solid[] => solids.filter((s) => s.moves);

/** Where a wall can give way to it: its door stays where it is if it can, and there at any rate. */
function opened(walls: readonly Placed[], fitting: Fitting, all: readonly Solid[], view: Spot): Spot | null {
  const sides = sidesOf(walls, fitting, all, () => view).map((s) => ({ ...s, others: s.others.filter((o) => !s.of.solids.includes(o)) }));
  let next: Spot | null = null;
  for (const { of, at: face, others, y } of placesOn(sides, fitting.half, view)) {
    const at = out(face, flat(0, y)), there = onStage(at, fitting.solids), way = onStage(at, fitting.opens);
    if (isClear(way, of.solids) || !isClear([...there, ...way], others)) continue;
    const cut = cutBy(of, way);
    if (!isClear(there, cut) || doors(cut).length < doors(of.solids).length) continue;
    if (JSON.stringify(doors(cut)) === JSON.stringify(doors(of.solids))) return at;
    next ??= at;
  }
  return next;
}

/** Down to the floor: nothing hangs where a door slides, or over something that stands there. */
const toFloor = (s: Solid): Solid => ({ ...s, at: { ...s.at, z: 0 }, size: [s.size[0], s.size[1], topOf(s)] });

/** Where it hangs on a wall for whoever comes: outside on a fence, as near to its door as can be, and inside on the wall of a hall. */
function hung(walls: readonly Placed[], fitting: Fitting, all: readonly Solid[], view: Spot): Spot | null {
  for (const { of, at: face, others, y } of placesOn(sidesOf(walls, fitting, all, (w) => doors(w.solids)[0]?.at ?? view), fitting.half, view)) {
    const inside = isHall(of.kind), deep = inside ? 0 : Math.min(...of.solids.filter((s) => !s.moves).map((s) => s.size[1])) / 2;
    const at = out(face, flat(deep, y, inside ? Math.PI : 0)), there = onStage(at, fitting.solids), behind = there.map((s) => ({ ...s, at: out(s.at, { ...flat(-0.05), z: 0 }) }));
    if (behind.every((s) => of.solids.some((w) => overlap(s, w) > 0)) && isClear(there.map(toFloor), others)) return at;
  }
  return null;
}

/** In or on the nearest wall that is made for it and high enough; null without one, or where nothing is free. */
export function atWall(layout: Layout, robots: Robots, kind: Kind, view: Spot, wanted: Settings, gone: readonly string[] = []): Fit | null {
  const own = ownChoice(kind);
  if (kind.ports || !(own || kind.opens)) return null;
  const set = { ...own, ...wanted }, it = made(kind, { set }), solids = kind.solids(it), opens = kind.opens?.(it) ?? [], top = Math.max(...solids.map(topOf)), [, , a, b] = around(solids.map((s) => boxOf(s)));
  const there = [...layout.items.values()].filter((p) => !gone.includes(p.item.id)), high = there.filter((p) => p.kind.wall && tallOf(p) >= top - 1e-6);
  const [halls, fences] = [true, false].map((is) => high.filter((p) => isHall(p.kind) === is)), others = obstacles(layout, robots, [], new Set(gone));
  const fitting: Fitting = { solids, opens, half: Math.max(-a, b), reach: Math.max(...around([...solids, ...opens].map((s) => boxOf(s))).map(Math.abs)) };
  const ways = there.flatMap((p) => onStage(p.item.at, p.kind.opens?.(p.it) ?? []));
  const at = kind.opens ? opened(own ? halls : fences, fitting, others, view) : hung(fences, fitting, [...others, ...ways], view) ?? hung(halls, fitting, [...others, ...ways], view);
  return at && { at: { x: at.x + 0, y: at.y + 0, yaw: at.yaw + 0 }, set };
}
