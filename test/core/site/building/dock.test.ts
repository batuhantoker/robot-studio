import { describe, expect, it } from 'vitest';
import { DOOR, type DockMemory, LEAF } from '@/core/site/building/dock';
import { problems } from '@/core/site/check/all';
import { flat, out } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import { solidsNow } from '@/core/site/run/shape';
import { overlap, topOf } from '@/core/site/solids';
import { boxAt } from '@/core/site/trucks/body';
import { berthsAt } from '@/core/site/trucks/ways/berth';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const DOCK = 'dock-1';
const of = (set: Settings = {}) => new Plant(site(item(DOCK, 0, 0, 0, set)));
const up = (plant: Plant) => (plant.memory(DOCK) as DockMemory).up;
const watch = <T>(plant: Plant, seconds: number, see: () => T): T[] => Array.from({ length: Math.round(seconds * 30) }, () => (plant.advance(1 / 30), see()));
const robot = (x: number, y = 0) => ({ id: 'r1', x, y, r: 0.3 });

describe('a loading dock', () => {
  it('opens when it is told to, goes on like a quick door, and shuts by itself after a while', () => {
    const plant = of();
    plant.tell(DOCK, 'open');
    const ups = watch(plant, 15, () => up(plant)), by = ups.slice(1).map((u, i) => (u - ups[i]) * 30);
    expect([Math.max(...by), Math.min(...by), Math.max(...ups), ups.at(-1)]).toEqual([expect.closeTo(1.5, 6), expect.closeTo(-0.9, 6), DOOR.high, 0]);
    expect(ups.filter((u) => u === DOOR.high).length / 30).toBeCloseTo(8, 0);
  });

  it('opens for nobody by itself, and never comes down on anybody', () => {
    const plant = of();
    plant.robots = [robot(-0.2)];
    expect(Math.max(...watch(plant, 3, () => up(plant)))).toBe(0);
    plant.robots = [];
    plant.tell(DOCK, 'open');
    plant.advance(2);
    plant.robots = [robot(0)];
    plant.tell(DOCK, 'shut');
    expect(watch(plant, 10, () => up(plant)).every((u) => u === DOOR.high)).toBe(true);
    expect(plant.says(DOCK)).toEqual({ state: 'waits', text: 'Open, somebody is in the way' });
    plant.robots = [];
    watch(plant, 4, () => 0);
    expect([up(plant), plant.says(DOCK)!.text, plant.orders(DOCK).map((o) => o.id)]).toEqual([0, 'Shut, opens for a truck', ['open']]);
  });

  it('shuts beside a truck that is parked next to it, and not over one', () => {
    const past = (y: number) => {
      const plant = new Plant(site(item(DOCK, 0, 0), item('truck-1', -0.5, y, 0)));
      plant.tell(DOCK, 'open');
      plant.advance(2);
      plant.tell(DOCK, 'shut');
      return watch(plant, 10, () => up(plant)).at(-1);
    };
    expect([past(1.75), past(0)]).toEqual([0, DOOR.high]);
  });

  it.each(['free', 'wall'])('has room for a truck in the lorry and on the way there, standing %s', (stands) => {
    const plant = of({ stands }), [berth] = berthsAt(plant.layout.items.get(DOCK)!);
    const hits = (by: number) => solidsNow(plant, DOCK).filter((s) => s.part !== 'dock plate' && overlap(s, boxAt(out(berth, flat(-by)))) > 0).map((s) => s.part);
    // It is all behind the shut door, which is in its way before.
    expect(hits(0)).toEqual([]);
    expect(hits(1.8)).toEqual([LEAF]);
    plant.tell(DOCK, 'open');
    plant.advance(2);
    for (let by = 0; by < 4; by += 0.1) expect([by, hits(by)]).toEqual([by, []]);
  });

  it('stands in the wall of a hall, with its lorry outside, and that is no trouble', () => {
    const [hall, dock] = [item('hall-1', 0, 0, 0, { length: 12, width: 9 }), item(DOCK, 6, 1, 0, { stands: 'wall' })];
    expect(problems(layout(site(hall, dock)), new Map())).toEqual([]);
    expect(problems(layout(site(hall, { ...dock, at: { x: 2, y: 1, yaw: 0 } })), new Map())).not.toEqual([]);
  });

  it('keeps all of the lorry behind the wall', () => {
    const beyond = solidsNow(of(), DOCK).filter((s) => s.beyond);
    expect(beyond.map((s) => s.part)).toEqual(['lorry side', 'lorry side', 'lorry front', 'lorry roof', 'cab']);
    expect(beyond.every((s) => s.at.x - s.size[0] / 2 > 0.1 && topOf(s) < 4)).toBe(true);
  });
});
