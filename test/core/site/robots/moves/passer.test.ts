/** Arms that work within each other's reach. */
import { describe, expect, it } from 'vitest';
import { between } from '@/core/math/linear/segment';
import { reachesIn, roomAt } from '@/core/site/robots/moves/room';
import type { Plant } from '@/core/site/run/plant';
import type { Item, Spot } from '@/core/site/types';
import { type Worker, away, feed, runs, staffed } from '../../../../support/site/arms';
import { chain } from '../../../../support/site/made';

const LOW = { width: 0.3, height: 0.65 };

/** So long at work: how many each has set down, how near two of them have come, once they had begun, and what each has said. */
function shift(plant: Plant, keys: string[], seconds: number) {
  const laid = keys.map(() => 0), had = keys.map(() => false), said = keys.map(() => new Set<string>());
  let near = Infinity;
  runs(plant, 4);
  runs(plant, seconds, () => {
    const all = keys.map((k) => plant.team.worker(k)!), bars = all.map((w) => w.arm.bars(w.q));
    bars.forEach((a, i) => bars.slice(0, i).forEach((b) => a.forEach((m, k) => b.forEach((n, l) => { if (k + l) near = Math.min(near, between(m.from, m.to, n.from, n.to) - m.wide - n.wide); }))));
    all.forEach((w, i) => { if (had[i] && !w.held) laid[i]++; had[i] = !!w.held; said[i].add(plant.team.says(w.key)!.text); });
  });
  return { laid, near, said };
}

describe('two at the end of the same belt', () => {
  const at = (y: number, to: string): Worker => ({ at: { x: 0, y, yaw: 0 }, set: { from: 'belt-1', to } }), items = [...feed(3), ...away(2, 0.35, 0), ...away(3, 0.35, 1)];
  const { laid: [a, b], near, said } = shift(staffed(items, at(0, 'belt-2'), at(1, 'belt-3')), ['main', 'r2'], 120);

  it('never touch, and take turns', () => {
    expect(near).toBeGreaterThan(0.05);
    expect(Math.min(a, b)).toBeGreaterThan(10);
    expect(Math.abs(a - b)).toBeLessThan(3);
    for (const all of said) expect(all).toContain('Lets another robot pass');
  });

  it('get more done than one alone', () => {
    const alone = shift(staffed(items, at(0, 'belt-2')), ['main'], 120);
    expect(alone.said[0]).not.toContain('Lets another robot pass');
    expect(a + b).toBeGreaterThan(1.2 * alone.laid[0]);
  });
});

it('one hands on to the next over a short belt', () => {
  const items = [...feed(5), ...chain({ x: 0.3, y: 0.1, yaw: 0 }, ['belt-5', { ...LOW, length: 0.7 }]), ...away(2, 1.6, -0.5)];
  const plant = staffed(items, { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-5' } }, { at: { x: 1.4, y: 0.1, yaw: Math.PI }, set: { from: 'belt-5', to: 'belt-2' } }), { laid, near } = shift(plant, ['main', 'r2'], 90);
  expect(near).toBeGreaterThan(0.03);
  expect(Math.min(...laid)).toBeGreaterThan(9);
});

describe('one that has nothing to do in the other’s way', () => {
  /** The second is to take from a belt that brings nothing, over which the first goes with every block. */
  const items = [...feed(5), ...away(2, 0.3, -0.5), ...chain({ x: -1.6, y: -1.5, yaw: 0 }, ['belt-4', { ...LOW, length: 1.2 }])];
  const plant = staffed(items, { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }, { at: { x: 0, y: -1, yaw: 0 }, set: { from: 'belt-4', to: 'belt-2' } });

  it('makes room for it, and stays out of the way', () => {
    const { laid, near } = shift(plant, ['main', 'r2'], 60);
    expect(laid[0]).toBeGreaterThan(6);
    expect(laid[1]).toBe(0);
    expect(near).toBeGreaterThan(0.05);
  });

  it('is told of when it can’t: they are too close to each other', () => {
    const close = staffed(items, { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }, { at: { x: 0.12, y: 0.12, yaw: 0 }, set: { from: 'belt-4', to: 'belt-2' } });
    runs(close, 30);
    expect(close.team.says('main')).toMatchObject({ state: 'blocked', text: 'Can’t get past another robot' });
    expect(close.team.worker('main')!.held).toBeNull();
  });
});

it('two that reach into each other where they begin get apart, and then both work', () => {
  const near = 0.9, there = (x: number, y: number) => ({ x: near - x, y: -y, yaw: Math.PI }), own = (n: number, at: (x: number, y: number) => Spot): Item[] => [
    ...chain(at(-1.6, 0.5), [`infeed-${n}`, { ...LOW, what: 'blank', every: 5 }], [`belt-${2 * n - 1}`, { ...LOW, length: 1.2 }]),
    ...chain(at(0.5, 0.5), [`belt-${2 * n}`, { ...LOW, length: 1 }], [`outfeed-${n}`, LOW]),
  ];
  const plant = staffed([...own(1, (x, y) => ({ x, y, yaw: 0 })), ...own(2, there)], { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }, { at: there(0, 0), set: { from: 'belt-3', to: 'belt-4' } });
  const [a, b] = ['main', 'r2'].map((k) => plant.team.worker(k)!.arm);
  expect(reachesIn(roomAt(a, a.ready, null), roomAt(b, b.ready, null))).toBe(true);
  const { laid, near: air } = shift(plant, ['main', 'r2'], 60);
  expect(air).toBeGreaterThan(0.03);
  expect(Math.min(...laid)).toBeGreaterThan(8);
});

it('two with boxes side by side over one belt each get theirs away', () => {
  const wide = { width: 0.4, height: 0.65 }, grip = { min: 0, max: 0, takes: 'top' } as const;
  const items = [...chain({ x: -1.7, y: 0.42, yaw: 0 }, ['infeed-1', { ...wide, what: 'box', every: 3 }], ['belt-1', { ...wide, length: 1.4 }]), ...chain({ x: 0.35, y: -0.1, yaw: 0 }, ['belt-2', { ...wide, length: 1 }], ['outfeed-2', wide]), ...chain({ x: 0.5, y: 0.9, yaw: 0 }, ['belt-3', { ...wide, length: 1 }], ['outfeed-3', wide])];
  const { laid, near } = shift(staffed(items, { at: { x: 0, y: 0, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' }, arm: { grip } }, { at: { x: -0.1, y: 0.9, yaw: (-3 * Math.PI) / 4 }, set: { from: 'belt-1', to: 'belt-3' }, arm: { grip } }), ['main', 'r2'], 60);
  expect(near).toBeGreaterThan(0.03);
  expect(Math.min(...laid)).toBeGreaterThan(3);
});
