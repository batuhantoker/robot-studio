/** Who does the work of a robot that hasn't come yet, while the stage is run ahead. */
import { describe, expect, it } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { away, feed, runs, staffed } from '../../../../support/site/arms';
import { docked } from '../../../../support/site/docked';
import { item, site } from '../../../../support/site/made';

const AT = { x: 0, y: 0, yaw: 0 }, ACROSS = { from: 'belt-1', to: 'belt-2' };
const empty = (items: Item[], set: Settings, entry?: string): Plant => new Plant({ ...site(...items), robots: [{ key: 'main', at: AT, set, entry }] });
/** Arms of the library, one that is fast and one that is made to work beside people. */
const QUICK = 'cad:armor-staubli-rx160', CAREFUL = 'cad:armor-ur10e';
const held = ({ goods }: Plant) => [...goods.values()].filter((g) => g.by);
const press = item('press-1', 0, -0.85, Math.PI / 2, { cycle: 17 }), LOADS = { from: 'belt-1', at: 'press-1', to: 'belt-2' };

function ahead(plant: Plant, seconds: number, each: () => void = () => {}): Plant {
  plant.team.standsIn(() => void runs(plant, seconds, each));
  return plant;
}

describe('somebody stands in for a robot', () => {
  it('and gets as much done as it does itself, in its name', () => {
    for (const [items, set, entry] of [[[...feed(8), ...away(2, 0.35, 0)], ACROSS, QUICK], [[...feed(), ...away(2, 0.4, 0.5), press], LOADS, CAREFUL]] as const) {
      const without = ahead(empty([...items], set, entry), 120), itself = runs(staffed([...items], { at: AT, set, arm: { up: 0.4 } }), 120), { parts } = itself.tally.of('main');
      expect(parts).toBeGreaterThan(5);
      expect(Math.abs(without.tally.of('main').parts - parts)).toBeLessThanOrEqual(2);
      expect(Math.abs(without.tally.went - itself.tally.went)).toBeLessThanOrEqual(2);
      expect(Math.abs(without.tally.of('main').works - itself.tally.of('main').works)).toBeLessThan(0.15);
    }
  });

  it('and tells whoever watches what it brings', () => {
    const plant = empty([...feed(8), ...away(2, 0.35, 0)], ACROSS), did: string[] = [];
    plant.team.standsIn(() => void runs(plant, 60), (key, { task: { from, to }, good, lies, places: [place] }) => {
      did.push([key, from, to].join());
      expect(Math.hypot(plant.poseOf(good).x - place.x, plant.poseOf(good).y - place.y)).toBeLessThan(0.01);
      expect(Math.hypot(place.x - lies.x, place.y - lies.y)).toBeGreaterThan(0.3);
    });
    expect(new Set(did)).toEqual(new Set(['main,belt-1,belt-2']));
    expect(did.length).toBe(plant.tally.of('main').parts);
  });

  it('and puts things on a long belt where that arm reaches, not where the belt begins', () => {
    const plant = empty([...feed(8), ...away(2, -6, -0.7, 10)], ACROSS, QUICK), far: number[] = [];
    plant.team.standsIn(() => void runs(plant, 60), (_, { places: [{ x, y }] }) => far.push(Math.hypot(x, y)));
    expect(far.length).toBeGreaterThan(4);
    expect(Math.max(...far)).toBeLessThan(1.5);
  });

  it('for as long as an arm of that kind takes: the further the longer, and less behind a fence than beside people', () => {
    const brings = (x: number, entry?: string) => ahead(empty([...feed(1), ...away(2, x, 0)], ACROSS, entry), 240).tally.of('main').parts, [near, far] = [0.35, 2].map((x) => [QUICK, CAREFUL].map((entry) => brings(x, entry)));
    expect(near[0]).toBeGreaterThan(1.1 * near[1]);
    expect(far[0]).toBeGreaterThan(1.3 * far[1]);
    expect([near[0] > 1.3 * far[0], near[1] > 1.3 * far[1]]).toEqual([true, true]);
    // One that nobody knows is as careful.
    expect(Math.abs(brings(0.35) - near[1])).toBeLessThan(4);
  });

  it('and longer where it has to go over the next pallet that a truck brings', () => {
    const takes = (more: Item[]) => ahead(empty([item('pallet-1', 1.1, 0, 0, { load: 'parcel', parcels: 7 }), ...away(2, -1, 1.1), ...more], { from: 'pallet-1', to: 'belt-2' }, QUICK), 120).tally.of('main').parts;
    expect(takes([])).toBeGreaterThan(1.1 * takes(docked({ x: 9, y: 0, yaw: 0 })));
  });

  it('and goes back while it waits', () => {
    /** So long it takes until it has the next one in its hands, which comes so long after it has brought one. */
    const takes = (waits: number) => {
      const plant = empty([item('bench-1', 0, 0.8), item('bench-2', 2.5, 0.8)], { from: 'bench-1', to: 'bench-2' }), comes = () => plant.make('box', 'bench-1', { x: 0, y: 0, z: 0.9, yaw: 0 });
      let took = 0;
      plant.team.standsIn(() => {
        comes();
        for (let i = 0; i < 2000 && !plant.on('bench-2').length; i++) plant.advance(0.01);
        runs(plant, waits);
        comes();
        for (; took < 20 && !held(plant).length; took += 0.01) plant.advance(0.01);
      });
      return took;
    };
    const [atOnce, soon, later, late] = [0, 1, 10, 30].map(takes);
    expect(atOnce).toBeGreaterThan(soon + 0.5);
    expect(soon).toBeGreaterThan(later + 1);
    expect(Math.abs(later - late)).toBeLessThan(0.6);
  });

  it('but takes only what lies still, one at a time', () => {
    const plant = empty([...feed(8), ...away(2, 0.35, 0)], ACROSS), were = new Map<string, number>();
    let most = 0;
    ahead(plant, 60, () => {
      for (const g of plant.goods.values()) if (g.on === 'belt-1') were.set(g.id, plant.poseOf(g).x);
      most = Math.max(most, held(plant).length);
    });
    const taken = [...were].filter(([id]) => plant.goods.get(id)?.on !== 'belt-1').map(([, x]) => x);
    expect(taken.length).toBeGreaterThan(4);
    expect(Math.max(...taken) - Math.min(...taken)).toBeLessThan(0.01);
    expect(most).toBe(1);
  });

  it('and has nothing in its hands afterwards, whenever that is', () => {
    let brought = 0, full = 0;
    for (const isFull of [false, true]) for (let seconds = 5; seconds < 13; seconds += 0.5) {
      const plant = empty([...feed(), ...away(2, 0.4, 0.5), press], LOADS);
      plant.team.standsIn(() => {
        runs(plant, seconds);
        const [good] = held(plant), [place] = good ? plant.places(good, 'press-1') : [];
        if (!place) return;
        // Somebody else was quicker.
        if (isFull) plant.make('blank', 'press-1', place);
        isFull ? full++ : brought++;
      });
      expect(held(plant)).toEqual([]);
      for (const g of plant.goods.values()) expect(g.on).not.toBeNull();
      expect(plant.on('press-1').length).toBeLessThan(2);
    }
    expect([brought > 2, full > 2]).toEqual([true, true]);
  });

  it('waits where there is no room, and for a robot that has no job there is nobody', () => {
    const full = ahead(empty([...feed(), item('belt-2', 0.8, 0, 0, { width: 0.3, height: 0.65, length: 0.6 })], ACROSS), 90), { parts } = full.tally.of('main');
    ahead(full, 30, () => expect(full.says('main')!.state).toBe('waits'));
    expect(full.tally.of('main').parts).toBe(parts);
    const idle = empty(feed(), {});
    ahead(idle, 1, () => expect(idle.says('main')).toBeNull());
  });

  it('only while it is run ahead, and never beside the robot itself', () => {
    const plant = ahead(empty([...feed(), ...away(2, 0.35, 0)], ACROSS), 30), { parts } = plant.tally.of('main');
    expect(plant.says('main')).toBeNull();
    runs(plant, 30);
    expect(plant.tally.of('main').parts).toBe(parts);
    const there = staffed([...feed(), ...away(2, 0.35, 0)], { at: AT, set: ACROSS }), worker = there.team.worker('main')!;
    ahead(there, 5, () => expect(there.says('main')).toBe(worker.lets ?? worker.says));
  });
});

describe('the stage goes on to where there is something to do', () => {
  const found = (items: Item[], set: Settings) => { const plant = empty(items, set); plant.team.findsWork(); return plant; };

  it('which is as soon as the first good lies where it can be taken', () => {
    const plant = found([...feed(8), ...away(2, 0.35, 0)], ACROSS), { time } = plant, [good] = plant.on('belt-1'), lay = plant.poseOf(good).x;
    expect([time > 3, time < 8]).toEqual([true, true]);
    plant.team.findsWork();
    expect(plant.time - time).toBeLessThan(0.15);
    runs(plant, 2);
    expect(plant.poseOf(good).x).toBeCloseTo(lay, 2);
  });

  it('and not at all where nobody has a job, nor for ever where nothing comes', () => {
    expect(found(feed(), {}).time).toBe(0);
    expect(found(away(2, 0.35, 0), { from: 'belt-2', to: 'outfeed-2' }).time).toBeCloseTo(120, 0);
  });
});
