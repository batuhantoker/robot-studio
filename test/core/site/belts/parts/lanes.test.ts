/** Curves, merges, splits and belts joined to each other. */
import { describe, expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import type { Port } from '@/core/site/kind';
import { GOODS, type LooseId } from '@/core/site/loose/ready';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Item, Settings } from '@/core/site/types';
import { chain, joined, portsOf, site } from '../../../../support/site/made';
import { but, count, fed, lay } from '../../../../support/site/stages/junctions';
import { Watch } from '../../../../support/site/watch';

const WHAT = Object.keys(GOODS) as LooseId[];
const total = (plant: Plant, kind: string) => [...plant.layout.items.keys()].filter((id) => id.startsWith(kind)).reduce((n, id) => n + count(plant, id), 0);

/** Up to four of them one after the other, as `chance` has it, with lines that bring goods and take them away at all other ends. */
function anyLine(chance: () => number): Item[] {
  const some = <T>(of: readonly T[]): T => of[Math.floor(chance() * of.length)], width = some([0.2, 0.3, 0.4, 0.6, 0.8, 1]), size = { width, height: some([0.3, 0.85, 1.2]) }, end = { ...size, width: Math.max(0.3, width) };
  const what = WHAT.filter((g) => GOODS[g].size[1] <= width + 0.04), speed = () => some([0.1, 0.3, 0.3, 0.5, 1]), items: Item[] = [];
  let n = 0;
  const bring = (at: Port['at']) => {
    const belt = joined(`belt-${++n}`, { ...size, length: 1.2, speed: speed() }, 'out', at);
    items.push(belt, joined(`infeed-${++n}`, { ...end, what: some(what), every: some([1, 2.5, 4]), speed: speed() }, 'out', portsOf(belt)[0].at));
  };
  const take = (at: Port['at']) => items.push(...chain(at, [`belt-${++n}`, { ...size, length: 1 + chance(), speed: speed(), hold: chance() < 0.2 }], [`outfeed-${++n}`, end]));
  let at: Port['at'] = { x: 0, y: 0, z: size.height, yaw: 0 };
  bring(at);
  for (let i = 0; i < 2 + Math.floor(chance() * 3); i++) {
    const form = { ...size, speed: speed(), side: some(['left', 'right']) };
    const [kind, set, enter, leave] = some<() => [string, Settings, string, string]>([
      () => ['curve', { ...form, angle: some(['30', '45', '60', '90', '180']), radius: 0.4 + 0.05 * Math.floor(chance() * 6) }, 'in', 'out'],
      () => ['merge', { ...form, angle: some(['30', '45']) }, some(['in', 'side']), 'out'],
      () => ['split', { ...form, angle: some(['30', '45']), sends: some(['turn', 'turn', some(what)]) }, 'in', some(['out', 'side'])],
    ])();
    const it = joined(`${kind}-${++n}`, set, enter, at), ports = portsOf(it);
    items.push(it);
    for (const p of ports) if (p.id !== enter && p.id !== leave) (p.way === 'in' ? bring : take)(p.at);
    at = ports.find((p) => p.id === leave)!.at;
  }
  take(at);
  return items;
}

/** Whether none stands in another, up to the height of goods, but for those that are joined. */
function isLine({ layout }: Plant): boolean {
  const all = [...layout.items.values()], joints = new Set([...layout.next].flatMap(([from, { item }]) => [`${from.split('.')[0]} ${item}`, `${item} ${from.split('.')[0]}`]));
  const high = (p: Placed) => p.solids.map((s) => ({ ...s, size: [s.size[0], s.size[1], s.size[2] + 0.4] as const }));
  return all.every((a, i) => all.slice(0, i).every((b) => joints.has(`${a.item.id} ${b.item.id}`) || high(a).every((p) => high(b).every((q) => overlap({ ...p, size: [...p.size] }, { ...q, size: [...q.size] }) < 1e-3))));
}
type Placed = NonNullable<ReturnType<Plant['layout']['items']['get']>>;

describe('conveyors that turn, meet and part', () => {
  it('join each other at any size and either hand, and lose, jam and touch nothing', () => {
    const chance = rng(5);
    let lines = 0, out = 0;
    while (lines < 10) {
      const items = anyLine(chance), plant = new Plant(site(...items)), text = () => JSON.stringify(items.map((i) => [i.id, i.set]));
      if (!isLine(plant)) continue;
      lines++;
      if (plant.layout.next.size < items.length - 1) throw new Error(`not joined: ${text()}`);
      const frame = lines % 3 ? 1 / 30 : 1 / 6, watch = new Watch(plant).run(45, frame);
      // Whatever was held is let go now, and everything has to move on.
      plant.refit({ ...plant.layout.site, items: items.map((i) => (i.set.hold ? { ...i, set: { ...i.set, hold: false } } : i)) });
      const was = total(plant, 'outfeed');
      watch.run(30, frame);
      if (watch.wrong.size) throw new Error(`${JSON.stringify([...watch.wrong])}: ${text()}`);
      expect(total(plant, 'infeed')).toBe(plant.goods.size + total(plant, 'outfeed'));
      if (total(plant, 'outfeed') === was) throw new Error(`nothing comes out: ${text()}`);
      out += total(plant, 'outfeed');
    }
    expect(out).toBeGreaterThan(50);
  });

  it('make a ring with a way in and a way out that never jams', () => {
    const right = { side: 'right' }, ring = chain({ x: 0, y: 0, yaw: 0 }, ['merge-1', right], ['curve-1'], ['belt-1', { length: 1 }], ['curve-2'], ['split-1', right], ['curve-3'], ['belt-2', { length: 1 }], ['curve-4']);
    const [side, away] = [ring[0], ring[4]].map((i) => portsOf(i).find((p) => p.id === 'side')!), belt = joined('belt-3', { length: 1.5 }, 'out', side.at);
    const plant = new Plant(site(...ring, belt, joined('infeed-1', { every: 1 }, 'out', portsOf(belt)[0].at), ...chain(away.at, ['belt-4', { length: 1.5 }], ['outfeed-1'])));
    expect(plant.layout.next.get('curve-4.out')?.item).toBe('merge-1');
    for (const id of ['curve-1', 'curve-2', 'curve-3', 'curve-4', 'belt-1', 'belt-2']) lay(plant, 'tote', id);
    plant.advance(30);
    for (let i = 0, was = 0; i < 4; i++) {
      expect([...new Watch(plant).run(45).wrong]).toEqual([]);
      expect(count(plant, 'outfeed-1')).toBeGreaterThan(was + 3);
      was = count(plant, 'outfeed-1');
    }
  });

  it('stop behind what someone holds over them, also after a change', () => {
    for (const id of ['curve-1', 'merge-1', 'split-1']) {
      const plant = new Plant(fed(id, {}, ['carton', 'carton'], { every: 2 })), watch = new Watch(plant).run(20);
      while (!plant.on(id).length) watch.run(0.1);
      expect(plant.take(plant.on(id)[0], null, 'hand')).toBe(true);
      plant.refit(but(plant, id, { speed: 0.35 }));
      expect([id, ...watch.changed().run(10).wrong]).toEqual([id]);
    }
  });
});
