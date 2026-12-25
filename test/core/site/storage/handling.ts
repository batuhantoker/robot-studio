/** Takes goods off a storage thing and puts them back, the way somebody would who only sees what is free. */
import { expect } from 'vitest';
import type { Good, GoodId } from '@/core/site/goods';
import { boxOf } from '@/core/site/run/lay';
import type { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';

export const offered = (plant: Plant, id: string): Good[] => plant.on(id).filter((g) => plant.free(g));
/** The number of the layer a good on a pallet lies in, from below. */
export const layerOf = ({ at, size }: Good): number => Math.round((at.z - 0.144) / size[2]);
/** The goods that reach into each other. */
export const meet = (plant: Plant, id: string): string[][] => plant.on(id).flatMap((a, i, all) => all.slice(i + 1).filter((b) => overlap(boxOf(a, a.at), boxOf(b, b.at)) > 1e-3).map((b) => [a.id, b.id]));

/** Take all of it down, and give it in the order it went. */
export function down(plant: Plant, id: string): Good[] {
  const gone: Good[] = [];
  for (let [next] = offered(plant, id); next; [next] = offered(plant, id)) {
    expect(plant.take(next, null)).toBe(true);
    gone.push(next);
  }
  return gone;
}

/** Put goods back, each at the place that is offered first. */
export function up(plant: Plant, id: string, goods: readonly Good[]): void {
  for (const good of goods) {
    const [at] = plant.places(good, id);
    expect([good.id, plant.put(good, id, at)]).toEqual([good.id, true]);
    expect(meet(plant, id)).toEqual([]);
  }
}

/** Put more and more of a kind there until no place is left. */
export function fill(plant: Plant, id: string, what: GoodId): Good[] {
  const goods: Good[] = [];
  for (;;) {
    const good = plant.make(what, id, { x: 90, y: 90, z: 0, yaw: 0 });
    plant.move(good, null);
    const [at] = plant.places(good, id);
    if (!at) { plant.drop(good); return goods; }
    expect(plant.put(good, id, at)).toBe(true);
    goods.push(good);
  }
}
