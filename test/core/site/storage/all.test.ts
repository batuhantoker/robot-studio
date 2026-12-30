/** What holds for every storage thing: whoever works there reaches the goods, and those lie clear of it and of each other. */
import { describe, expect, it } from 'vitest';
import { into } from '@/core/site/frames';
import type { GoodId } from '@/core/site/goods';
import type { Field, Kind } from '@/core/site/kind';
import { GOODS } from '@/core/site/loose/ready';
import { boxOf } from '@/core/site/run/lay';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import { STORAGE } from '@/core/site/storage/all';
import type { Pose, Setting, Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

/** As far as someone reaches from where they stand, how far to the side with a step, and how high (m). */
const ARMS = 1.12, ASIDE = 0.8, HIGH = 1.95;

/** As it comes, at its smallest and largest, and with every choice, that also at its largest. */
function variants({ fields }: Kind): Settings[] {
  const all = Object.entries(fields as Record<string, Field>), at = (end: 'min' | 'max'): Settings => Object.fromEntries(all.flatMap(([k, f]): [string, Setting][] => (f.type === 'number' ? [[k, f[end]]] : f.type === 'switch' ? [[k, end === 'max']] : [])));
  return [{}, at('min'), at('max'), ...all.flatMap(([k, f]) => (f.type === 'choice' ? f.options.flatMap(([v]) => [{ [k]: v }, { ...at('max'), [k]: v }]) : []))];
}

describe.each(STORAGE.map((k) => ({ kind: k as Kind, id: `${k.id}-1` })))('$id', ({ kind, id }) => {
  const plants = () => variants(kind).map((set) => ({ set, plant: new Plant(site(item(id, 0, 0, 0, set))) }));
  const reached = (plant: Plant, at: Pose) => kind.stands!(plant.turn(id)!.it).map((s) => into(s, at)).some(({ x, y }) => x <= ARMS && Math.abs(y) <= ASIDE);

  it('has every place for goods within reach', () => {
    for (const { set, plant } of plants()) for (const what of Object.keys(GOODS) as GoodId[]) {
      const good = plant.make(what, id, { x: 50, y: 0, z: 0, yaw: 0 }), far = kind.nests?.(plant.turn(id)!.it, good) ?? plant.places(good, id);
      expect({ set, what, far: far.filter((p) => !reached(plant, p) || p.z + good.size[2] > HIGH) }).toEqual({ set, what, far: [] });
      plant.drop(good);
    }
  });

  it('comes with goods that lie clear of it and of each other, and those that can be taken are within reach', () => {
    for (const { set, plant } of plants()) {
      const goods = plant.on(id), solids = kind.solids(plant.turn(id)!.it);
      // What leans lies over the steps that stand for a slope.
      const meet = goods.flatMap((a, i) => [...solids.filter((s) => !a.at.tilt || s.part !== 'lane'), ...goods.slice(i + 1).map((b) => boxOf(b, b.at))].filter((s) => overlap(s, boxOf(a, a.at)) > 1e-3).map((s) => [a.id, s.part]));
      expect({ set, meet, far: goods.filter((g) => plant.free(g) && !reached(plant, g.at)).map((g) => g.at) }).toEqual({ set, meet: [], far: [] });
    }
  });
});
