/** The solids of a site as they stand at this moment, doors, tables and people included. */
import type { Vec3 } from '../../math/linear/vec';
import type { Solid } from '../kind';
import { solidsOn } from '../layout';
import { type Hit, firstHit } from '../solids';
import type { Plant } from './plant';

/** One item's, on the stage. */
export function solidsNow(plant: Plant, id: string): readonly Solid[] {
  const placed = plant.layout.items.get(id);
  if (!placed) return [];
  return placed.solids.some((s) => s.moves) ? solidsOn(placed, plant.memory(id)) : placed.solids;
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
