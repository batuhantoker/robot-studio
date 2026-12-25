/** The site is changed at every moment of a trip, and changed back after a while. */
import { describe, expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item, Site } from '@/core/site/types';
import { item, site } from '../../../support/site/made';
import { PeopleWatch, memoryOf } from './watch';

vi.mock('@/core/site/machines/all', async () => ({ MACHINES: [(await import('./machines')).press] }));

const Q = Math.PI / 2;
const trips: Record<string, { on: Site; who: string; from: number; to: number; pace: number }> = {
  carrier: {
    on: site(item('infeed-1', -1.45, 0, 0, { every: 6 }), item('belt-1', 0, 0, 0, { length: 2 }), item('belt-2', 1, 4, 0, { length: 3 }), item('outfeed-1', 2.95, 4), item('carrier-1', 2, 2, 0, { from: 'belt-1', to: 'belt-2' })),
    who: 'carrier-1', from: 4, to: 16, pace: 0.5,
  },
  operator: {
    on: site(item('press-1', 0, 0, 0, { cycle: 8, auto: false }), item('infeed-1', 2.6, -3.45, Q, { every: 9, what: 'blank', width: 0.4 }), item('belt-1', 2.6, -2, Q, { length: 2, width: 0.4 }), item('belt-2', 2.8, 2.4, 0, { length: 1.6 }), item('outfeed-1', 4.05, 2.4), item('operator-1', 2.2, 0.4, 0, { at: 'press-1', from: 'belt-1', to: 'belt-2' })),
    who: 'operator-1', from: 4, to: 44, pace: 1,
  },
};

type Change = (on: Site, who: string) => Site;
const change = (id: (who: Item) => string, how: (i: Item) => Item | null): Change => (on, who) => {
  const it = id(on.items.find((i) => i.id === who)!);
  return { ...on, items: on.items.flatMap((i) => (i.id === it ? how(i) ?? [] : i)) };
};
const moved = (dx: number, dy: number, turn = 0) => (i: Item): Item => ({ ...i, at: { x: i.at.x + dx, y: i.at.y + dy, yaw: i.at.yaw + turn } });
const set = (more: object) => (i: Item): Item => ({ ...i, set: { ...i.set, ...more } });
const [from, to, at, me] = [(i: Item) => String(i.set.from), (i: Item) => String(i.set.to), (i: Item) => String(i.set.at), (i: Item) => i.id];

const changes: [string, Change][] = [
  ['what they take from is removed', change(from, () => null)],
  ['what they bring to is removed', change(to, () => null)],
  ['their machine is removed', change(at, () => null)],
  ['what they take from is moved', change(from, moved(0.4, -0.7))],
  ['what they bring to is moved and turned', change(to, moved(-0.4, 0.6, 0.5))],
  ['they are moved', change(me, moved(0.5, 0.4, 0.7))],
  ['they are to bring it nowhere', change(me, set({ to: '' }))],
  ['they are to take it from nowhere', change(me, set({ from: '' }))],
  ['something is put in the way', (on) => ({ ...on, items: [...on.items, item('bench-9', 3.6, 0.7, 0.3, { length: 1.2 })] })],
];

describe.each(Object.keys(trips))('%s', (which) => {
  const { on, who, from: first, to: last, pace } = trips[which];

  it.each(changes)('lets go of nothing when %s, and goes on once it is back', (_what, how) => {
    const other = how(on, who), wrong = new Map<string, string>();
    for (let t = first; t < last; t += pace) {
      const plant = new Plant(on), when = `${t.toFixed(1)} s`;
      plant.advance(t);
      const held = plant.on(who)[0], kept = [...plant.goods.values()].filter((g) => g !== held && other.items.some((i) => i.id === g.on)), watch = new PeopleWatch(plant);
      plant.refit(other);
      if (plant.on(who)[0] !== held) wrong.set('what they hold is gone', when);
      if (kept.some((g) => !plant.goods.has(g.id))) wrong.set('something else is gone', when);
      watch.changed().run(7);
      if ([...plant.goods.values()].some((g) => !g.on)) wrong.set('something lies on the floor', when);
      if (plant.says(who)!.text.length > 48) wrong.set('they talk too much', plant.says(who)!.text);
      plant.refit(on);
      const { walked } = memoryOf(plant, who);
      watch.changed().run(18);
      if (memoryOf(plant, who).walked - walked < 1) wrong.set('they don’t go on', when);
      // What becomes of goods on belts that are moved apart is up to the belts.
      for (const [k, v] of watch.wrong) if (!wrong.has(k) && !k.startsWith('goods stand in each other on belt')) wrong.set(k, `${v}; changed at ${when}`);
    }
    expect([...wrong]).toEqual([]);
  });
});

it('goes the same way every time', () => {
  for (const { on, who } of Object.values(trips)) {
    const [a, b] = [new Plant(on), new Plant(on)];
    a.advance(60);
    b.advance(60);
    expect(b.memory(who)).toEqual(a.memory(who));
    expect([...b.goods.values()]).toEqual([...a.goods.values()]);
  }
});
