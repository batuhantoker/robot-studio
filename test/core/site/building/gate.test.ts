import { describe, expect, it, vi } from 'vitest';
import type { GateMemory } from '@/core/site/building/gate';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

vi.mock('@/core/site/people/all', async () => ({ PEOPLE: [(await import('../../../support/site/stages/walker')).walker] }));

const gate = (set: Settings = {}) => item('gate-1', 0, 0, 0, set);
const up = (plant: Plant) => (plant.memory('gate-1') as GateMemory).up;
const says = (plant: Plant) => plant.says('gate-1')!.text;
/** On in small steps, and what `see` gives after each. */
const watch = <T>(plant: Plant, seconds: number, see: () => T): T[] => Array.from({ length: Math.round(seconds * 30) }, () => (plant.advance(1 / 30), see()));
const robot = (x: number, y = 0) => ({ id: 'r1', x, y, r: 0.4 });

describe('a gate', () => {
  it('is open before someone who walks up to it is there, and shuts behind them', () => {
    // At a metre a second, from 8 m before it.
    const plant = new Plant(site(gate(), item('walker-1', -8))), at = () => (plant.memory('walker-1') as { x: number }).x - 8;
    const seen = watch(plant, 30, () => ({ x: at(), up: up(plant) }));
    expect(seen.filter((s) => s.x < -3.3).every((s) => s.up === 0)).toBe(true);
    expect(Math.min(...seen.filter((s) => Math.abs(s.x) < 0.3).map((s) => s.up))).toBeGreaterThan(2);
    expect([up(plant), says(plant)]).toEqual([0, 'Shut, opens when someone comes']);
  });

  it('goes up and down no faster than real ones, and stays open for a while in between', () => {
    const plant = new Plant(site(gate(), item('walker-1', -8))), ups = watch(plant, 40, () => up(plant)), by = ups.slice(1).map((u, i) => (u - ups[i]) * 30);
    expect([Math.max(...by), Math.min(...by)]).toEqual([expect.closeTo(1, 6), expect.closeTo(-0.3, 6)]);
    expect(ups.filter((u) => u === 3).length / 30).toBeGreaterThan(4);
  });

  it('is not held open by a robot that stands before it, nor opened by one beside it', () => {
    const plant = new Plant(site(gate()));
    plant.robots = [robot(-1.5)];
    expect(Math.max(...watch(plant, 5, () => up(plant)))).toBe(0);
    expect(Math.max(...watch(plant, 5, () => { plant.robots = [robot(-1.5 + 0.2 * plant.time, 5)]; return up(plant); }))).toBe(0);
  });

  it('never comes down on someone, however it is set', () => {
    for (const opens of ['near', 'shut']) {
      const plant = new Plant(site(gate({ opens: 'open' })));
      plant.robots = [robot(0.2)];
      plant.advance(1);
      plant.refit(site(gate({ opens })));
      expect([opens, Math.min(...watch(plant, 20, () => up(plant)))]).toEqual([opens, 3]);
      plant.robots = [];
      watch(plant, 20, () => 0);
      expect([opens, up(plant)]).toEqual([opens, 0]);
    }
  });

  it('opens again when someone comes while it shuts', () => {
    const plant = new Plant(site(gate()));
    plant.tell('gate-1', 'open');
    watch(plant, 10, () => 0);
    const low = up(plant);
    plant.robots = [robot(-1)];
    const ups = watch(plant, 2, () => { plant.robots = [robot(-1 + 0.1 * plant.time)]; return up(plant); });
    expect([low > 0 && low < 3, Math.min(...ups) >= low - 0.03, ups[ups.length - 1]]).toEqual([true, true, 3]);
  });

  it('goes no further up when it is set to stay shut', () => {
    const plant = new Plant(site(gate()));
    plant.tell('gate-1', 'open');
    plant.advance(1);
    plant.refit(site(gate({ opens: 'shut' })));
    plant.advance(1);
    expect(up(plant)).toBeCloseTo(0.7, 6);
  });

  it('stays as it is set, and can only be told what to do when it opens by itself', () => {
    const at = (opens: string) => { const plant = new Plant(site(gate({ opens }))); plant.advance(3); return [up(plant), says(plant), plant.orders('gate-1').map((o) => o.id)]; };
    expect([at('open'), at('shut'), at('near')]).toEqual([[3, 'Stays open', []], [0, 'Stays shut', []], [0, 'Shut, opens when someone comes', ['open']]]);
  });

  it('opens and shuts when it is told to', () => {
    const plant = new Plant(site(gate()));
    plant.tell('gate-1', 'open');
    plant.advance(3.1);
    expect([up(plant), says(plant), plant.orders('gate-1').map((o) => o.id)]).toEqual([3, 'Open, shuts in 4 s', ['shut']]);
    plant.tell('gate-1', 'shut');
    plant.advance(1);
    expect([up(plant), says(plant)]).toEqual([expect.closeTo(2.7, 6), 'Shuts']);
  });

  it('is as far up as its solid is, which gets out of the way and stops nobody who looks for one', () => {
    const plant = new Plant(site(gate({ opens: 'open' }))), { kind, it: made } = plant.layout.items.get('gate-1')!, leaf = (m?: unknown) => kind.solids(made, m).filter((s) => s.moves);
    expect([leaf().map((s) => s.at.z), leaf({ up: 1.2 }).map((s) => s.at.z)]).toEqual([[3], [1.2]]);
    expect(kind.solids(made).every((s) => s.moves || s.at.z >= 3 || Math.abs(s.at.y) >= 1.5)).toBe(true);
  });
});
