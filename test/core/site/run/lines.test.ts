/** What holds for every kind that goods go through, whoever wrote it: in a line, they go in and come out whole. */
import { describe, expect, it } from 'vitest';
import type { GoodId } from '@/core/site/goods';
import type { Field, Kind } from '@/core/site/kind';
import { GROUPS } from '@/core/site/kinds';
import { GOODS } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { rng } from '@/core/math/random/rng';
import type { Setting, Settings, Site } from '@/core/site/types';
import { chain, item, joined, portsOf, site } from '../../../support/site/made';
import { Watch } from '../../../support/site/watch';

/** Those for cars have a line of their own, see car/places. */
const THROUGH = GROUPS.flatMap((g) => g.kinds).filter((k) => ['in', 'out'].every((way) => portsOf(item(`${k.id}-1`)).some((p) => p.way === way && !p.line)));
const WHAT = Object.keys(GOODS) as GoodId[];

/** Its smallest or its largest. */
const extreme = ({ fields }: Kind, end: 'min' | 'max'): Settings =>
  Object.fromEntries(Object.entries(fields as Record<string, Field>).flatMap(([k, f]): [string, Setting][] => (f.type === 'number' && !['height', 'speed'].includes(k) ? [[k, f[end]]] : [])));

/** The kind with a belt and goods that come at every way in, and a belt and a way out for them at every way out. */
function line(kind: Kind, what: GoodId, set: Settings = {}, hold = false): Site {
  const it = item(`${kind.id}-1`, 1, 2, 0.4, set);
  return site(it, ...portsOf(it).flatMap((p, i) => {
    const height = p.at.z, n = 10 + i;
    if (p.way === 'out') return chain(p.at, [`belt-${n}`, { height, hold }], [`outfeed-${n}`, { height }]);
    const belt = joined(`belt-${n}`, { height }, 'out', p.at);
    return [belt, joined(`infeed-${n}`, { height, what, every: 4 }, 'out', portsOf(belt)[0].at)];
  }));
}

const count = (plant: Plant, kind: 'infeed' | 'outfeed'): number =>
  [...plant.layout.items.keys()].filter((id) => id.startsWith(kind)).reduce((n, id) => n + (plant.memory(id) as { count: number }).count, 0);
const state = (plant: Plant): string => JSON.stringify([[...plant.goods.values()], [...plant.layout.items.keys()].map((id) => plant.memory(id))]);

describe.each(THROUGH)('$id in a line', (kind) => {
  it('joins at every end, and brings goods through without a jump or a touch', () => {
    const out = WHAT.map((what) => {
      const plant = new Plant(line(kind, what)), watch = new Watch(plant).run(90);
      expect(plant.layout.next.size).toBe(plant.layout.site.items.length - 1);
      expect([what, ...watch.wrong]).toEqual([what]);
      expect(count(plant, 'infeed')).toBe(plant.goods.size + count(plant, 'outfeed'));
      return count(plant, 'outfeed');
    });
    expect(Math.max(...out)).toBeGreaterThan(5);
  });

  it('does so at its smallest and its largest, and when it is changed in the middle', () => {
    for (const end of ['min', 'max'] as const) {
      const plant = new Plant(line(kind, 'tote', extreme(kind, end))), watch = new Watch(plant).run(60);
      expect([end, ...watch.wrong]).toEqual([end]);
      for (const set of [{}, extreme(kind, end)]) {
        plant.refit(line(kind, 'tote', set));
        expect([end, set, ...watch.changed().run(20).wrong]).toEqual([end, set]);
      }
    }
  });

  it('fills up behind goods that nobody takes, and goes on once somebody does', () => {
    const plant = new Plant(line(kind, 'carton', {}, true)), watch = new Watch(plant, ['belt', 'nothing']).run(150);
    const held = () => [...plant.layout.items.keys()].flatMap((id) => (id !== `${kind.id}-1` && portsOf(plant.layout.items.get(id)!.item).length === 2 ? plant.on(id).slice(0, 1) : []));
    const [first] = held().filter((g) => plant.layout.next.get(`${g.on}.out`)?.item.startsWith('outfeed'));
    const before = plant.goods.size;
    plant.drop(first);
    watch.changed().run(30);
    expect([...watch.wrong]).toEqual([]);
    expect(plant.goods.size).toBeGreaterThanOrEqual(before - 1);
    expect(plant.on(first.on ?? 'belt-11').length).toBeGreaterThan(0);
  });

  it('runs the same whatever the order of the items, again after a new start, and as well in long or uneven frames', () => {
    const made = line(kind, 'carton'), chance = rng(3), plants = [made, { ...made, items: [...made.items].reverse() }].map((s) => new Plant(s));
    for (const p of plants) for (let i = 0; i < 1800; i++) p.advance(1 / 30);
    const was = state(plants[0]);
    expect(state(plants[1])).toBe(was);
    plants[0].restart();
    for (let i = 0; i < 1800; i++) plants[0].advance(1 / 30);
    expect(state(plants[0])).toBe(was);
    for (const frame of [() => 1 / 120, () => 1 / 4, () => 0.002 + 0.1 * chance()]) {
      const plant = new Plant(made), watch = new Watch(plant).run(60, frame);
      expect([...watch.wrong]).toEqual([]);
      expect(Math.abs(count(plant, 'outfeed') - count(plants[1], 'outfeed'))).toBeLessThanOrEqual(1);
    }
  });
});
