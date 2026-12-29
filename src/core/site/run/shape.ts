/** The solids of a site as they stand at this moment, doors, tables and people included. */
import type { Vec3 } from '../../math/linear/vec';
import { flat, out } from '../frames';
import type { Solid } from '../kind';
import { type Placed, solidsOn } from '../layout';
import { type Hit, firstHit } from '../solids';
import type { Body } from './behaviour';
import type { Plant } from './plant';

const xy = ({ x, y }: { x: number; y: number }) => ({ x, y });

/** One item's, on the stage. */
export function solidsNow(plant: Plant, id: string): readonly Solid[] {
  const placed = plant.layout.items.get(id);
  if (!placed) return [];
  return placed.solids.some((s) => s.moves) ? solidsOn(placed, plant.memory(id)) : placed.solids;
}

/** What someone who moves about takes up on the floor. */
export function bodiesOf(placed: Placed, m: unknown): Body[] {
  const { kind, it, item: { id, at } } = placed;
  if (kind.rounds) return kind.rounds(it, m).map(({ x, y, r, asks, line }, part) => ({ id, part, ...xy(out(at, flat(x, y))), r, ...(asks && { asks }), ...(line && { line }) }));
  const s = kind.group === 'people' ? solidsOn(placed, m).find((d) => d.moves) : undefined;
  return s ? [{ id, ...xy(s.at), r: s.size[0] / 2 }] : [];
}

/** The first item a ray meets, and where. */
export function itemOn(plant: Plant, from: Vec3, dir: Vec3): (Hit & { id: string }) | null {
  let best: (Hit & { id: string }) | null = null;
  for (const id of plant.layout.items.keys()) {
    const hit = firstHit(solidsNow(plant, id), from, dir);
    if (hit && (!best || hit.t < best.t)) best = { ...hit, id };
  }
  return best;
}
