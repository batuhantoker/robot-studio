import { describe, expect, it, vi } from 'vitest';
import { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';
import { at, line, meeting, milling, mills, sorting } from '../../../../support/site/stages/shops';

vi.mock('@/core/site/belts/all', async () => ({ BELTS: (await import('../../../../support/site/stages/kinds')).BELTS }));
vi.mock('@/core/site/machines/all', async () => ({ MACHINES: (await import('../../../../support/site/stages/kinds')).MACHINES }));
vi.mock('@/core/site/people/all', async () => ({ PEOPLE: (await import('../../../../support/site/stages/kinds')).PEOPLE }));

/** As the page moves it on at ten times the pace. */
const FRAME = 1 / 6;
/** Of 725 s, the last ten minutes begin at a whole ten seconds. */
const SINCE = 130;
const run = (plant: Plant, seconds: number) => {
  for (let t = 0; t < seconds - 1e-9; t += FRAME) plant.advance(FRAME);
};

/** Counts by looking at the stage alone, after every step: which goods are there, what carries each, and what every thing says. */
function watcher(all: Site) {
  const plant = new Plant(all), ids = [...plant.layout.items.keys()], came = new Map<string, number>(), took: number[] = [];
  const left: Record<string, number[]> = Object.fromEntries(ids.map((id) => [id, []])), states: Record<string, (string | undefined)[]> = Object.fromEntries(ids.map((id) => [id, []]));
  let was = new Map<string, string | null>();
  return {
    plant, came, took, left, states,
    look(seconds: number) {
      for (let i = 0; i < Math.round(seconds * 30); i++) {
        plant.advance(1 / 30);
        const now = new Map([...plant.goods.values()].map((g) => [g.id, g.on]));
        for (const [id, on] of now) if (!was.has(id)) came.set(id, plant.time), left[on!].push(plant.time);
        for (const [id, on] of was) {
          // What Parts in brings is counted when it comes.
          if (on && now.get(id) !== on && !on.startsWith('infeed')) left[on].push(plant.time);
          if (!now.has(id)) took.push(plant.time - came.get(id)!);
        }
        was = now;
        for (const id of ids) states[id].push(plant.says(id)?.state);
      }
    },
  };
}
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;

describe('the count', () => {
  it.each([['belts and a station', line({ every: 3 }, ['belt-1'], ['station-1'], ['belt-2', { speed: 0.2 }])], ['a mill', milling(20)], ['two lines that meet', meeting(7, 11, ['belt-2'])]])('is what someone counts who watches: %s', (_, items) => {
    const { plant, came, took, left, states, look } = watcher(site(...items));
    look(725);
    const { tally } = plant, gone = left['outfeed-1'];
    expect([tally.came, tally.went, tally.onTheWay.length]).toEqual([came.size, took.length, plant.goods.size]);
    expect(tally.takes).toBeCloseTo(mean(took.slice(-10)), 6);
    for (const { id } of items) {
      const lately = states[id].slice(-Math.round((725 - SINCE) * 30)), of = tally.of(id);
      expect(of.parts, id).toBe(left[id].length);
      for (const s of ['works', 'waits', 'blocked'] as const) expect(of[s], `${id} ${s}`).toBeCloseTo(lately.filter((x) => x === s).length / lately.length, 2);
    }
    // From the last one before the ten minutes began to the last of all.
    const from = gone.filter((t) => t < SINCE).length - 1;
    expect(3600 / tally.rate).toBeCloseTo((gone.at(-1)! - gone[from]) / (gone.length - 1 - from), 6);
  });

  it('comes out the same at any pace', () => {
    const [slow, fast] = [new Plant(site(...milling(20))), new Plant(site(...milling(20)))];
    for (let i = 0; i < 300 * 30; i++) slow.advance(1 / 30);
    run(fast, 300);
    expect(fast.tally.of('mill-1')).toEqual({ ...slow.tally.of('mill-1'), works: expect.closeTo(slow.tally.of('mill-1').works, 6), waits: expect.closeTo(slow.tally.of('mill-1').waits, 6), blocked: expect.closeTo(slow.tally.of('mill-1').blocked, 6), last: expect.closeTo(slow.tally.of('mill-1').last, 6), every: expect.closeTo(slow.tally.of('mill-1').every!, 6) });
  });

  it('adds up what was turned down: what came in went out, was turned down or is on the way', () => {
    const plant = new Plant(site(...line({ every: 4 }, ['belt-1'], ['station-1', { time: 1, bad: 3 }], ['belt-2'])));
    run(plant, 600);
    const { came, went, turned, onTheWay } = plant.tally;
    expect(turned).toBe(Math.floor(plant.tally.of('station-1').parts / 3));
    expect(turned).toBeGreaterThan(40);
    expect(came).toBe(went + turned + onTheWay.length);
    expect(plant.tally.of('outfeed-1').parts).toBe(went);
  });

  it('knows a good from in to out whatever is done to it, and counts one that lay there when it is first taken', () => {
    const plant = new Plant(site(...mills('after', 8, 8)));
    run(plant, 400);
    expect(plant.tally.came).toBe(plant.tally.went + plant.goods.size);
    const from = new Plant(site(item('bench-1', 0, 0), item('operator-1', 0, 2, 0, { from: 'bench-1', to: 'belt-1' }), ...chain(at(4), ['belt-1'], ['outfeed-1'])));
    const good = from.make('box', 'bench-1', { x: 0, y: 0, z: 0.9, yaw: 0 });
    expect(from.tally.came).toBe(0);
    run(from, 60);
    expect([from.tally.came, from.tally.went, from.goods.has(good.id)]).toEqual([1, 1, false]);
  });
});

it('counts somebody who waits with a part in their hands as held up: they wait for room', () => {
  const plant = new Plant(site(...milling(5, 1).map((i) => (i.id === 'belt-2' ? { ...i, set: { hold: true, length: 1 } } : i)))), hands = () => plant.tally.of('operator-1', 60);
  run(plant, 8);
  expect(hands().blocked).toBe(0);
  run(plant, 600);
  expect([plant.says('operator-1')?.state, plant.on('operator-1').length]).toEqual(['waits', 1]);
  expect(hands()).toMatchObject({ blocked: 1, waits: 0 });
});

describe('parts an hour', () => {
  it('are none until the first has left, then what has left so far, then by the time between them', () => {
    const plant = new Plant(site(...line({ every: 6 }, ['belt-1']))), rates: number[] = [];
    for (let went = 0; went < 4; went = plant.tally.went) {
      if (rates.length <= went) rates.push(plant.tally.rate);
      plant.advance(1 / 30);
    }
    const first = (3600 * 1) / plant.time;
    expect(rates[0]).toBe(0);
    expect(rates[1]).toBeGreaterThan(first);
    expect(rates[3]).toBeCloseTo(600, 0);
  });

  it('are not fewer for the time the site stood empty', () => {
    const items = line({ every: 6 }, ['belt-1']), plant = new Plant(site()), other = new Plant(site(...items));
    run(plant, 900);
    expect([plant.tally.runs, plant.tally.time]).toEqual([false, 0]);
    plant.refit(site(...items));
    for (const p of [plant, other]) while (!p.tally.went) p.advance(1 / 30);
    expect(plant.tally.runs).toBe(true);
    expect([plant.tally.time, plant.tally.rate]).toEqual([expect.closeTo(other.tally.time, 6), expect.closeTo(other.tally.rate, 6)]);
  });

  it('are only those that weren’t turned down, wherever the others go', () => {
    const items = line({ every: 6 }, ['station-1', { time: 1, bad: 3 }], ['belt-1']), all = [items, sorting(items)].map((i) => new Plant(site(...i)));
    for (const plant of all) run(plant, 600);
    for (const { tally } of all) expect([Math.round(tally.rate / 10), tally.came - tally.went - tally.turned - tally.onTheWay.length]).toEqual([40, 0]);
    expect(all[1].tally.of('outfeed-2').parts).toBeGreaterThan(30);
  });

  it('sink while the line stands, and add up over all the ways out', () => {
    const items = line({ every: 6 }, ['belt-1']), other = chain(at(0, 5), ['infeed-2', { every: 6 }], ['belt-2'], ['outfeed-2']);
    const plant = new Plant(site(...items, ...other));
    run(plant, 120);
    expect(plant.tally.rate).toBeCloseTo(1200, 0);
    plant.refit(site(...items.map((i) => (i.id === 'belt-1' ? { ...i, set: { hold: true } } : i)), ...other));
    const sunk = [30, 60, 300].map((s) => (run(plant, s), plant.tally.rate));
    expect(sunk[0]).toBeLessThan(1150);
    expect(sunk[1]).toBeLessThan(sunk[0]);
    expect(sunk[2]).toBeLessThan(800);
  });
});

describe('what stays when the site changes', () => {
  const items = line({ every: 6 }, ['belt-1'], ['belt-2']);

  it('keeps the count of what stays, and what is taken off by hand did not go out', () => {
    const plant = new Plant(site(...items));
    run(plant, 60);
    const { came, went } = plant.tally, { parts } = plant.tally.of('belt-1'), riding = plant.on('belt-2').length;
    plant.refit(site(...items.filter((i) => i.id !== 'belt-2')));
    expect([plant.tally.came, plant.tally.went, plant.tally.of('belt-1').parts, plant.tally.of('belt-2').parts]).toEqual([came, went, parts, 0]);
    expect(riding).toBeGreaterThan(0);
    expect(plant.tally.onTheWay.length).toBe(plant.goods.size);
  });

  it('starts over with the site', () => {
    const plant = new Plant(site(...items));
    run(plant, 700);
    plant.restart();
    expect([plant.tally.came, plant.tally.went, plant.tally.rate, plant.tally.takes, plant.tally.of('belt-1').works]).toEqual([0, 0, 0, null, 0]);
    run(plant, 60);
    const again = new Plant(site(...items));
    run(again, 60);
    expect(plant.tally.of('belt-1')).toEqual(again.tally.of('belt-1'));
  });
});

it('sees a robot take parts off one belt and set them down on another', () => {
  const plant = new Plant(site(...chain(at(0), ['infeed-1'], ['belt-1']), ...chain(at(5), ['belt-2'], ['outfeed-1'])));
  run(plant, 12);
  const [good] = plant.on('belt-1');
  expect(plant.take(good, null, 'r2')).toBe(true);
  expect([plant.tally.hasRobot('belt-1'), plant.tally.hasRobot('belt-2'), plant.tally.of('belt-1').parts, plant.tally.onTheWay.includes(good.id)]).toEqual([true, false, 1, true]);
  expect(plant.put(good, 'belt-2', plant.places(good, 'belt-2')[0])).toBe(true);
  expect(plant.tally.hasRobot('belt-2')).toBe(true);
  run(plant, 20);
  expect(plant.tally.went).toBe(1);
});
