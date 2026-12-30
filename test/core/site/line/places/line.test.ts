/** Cars on their line, from the box they come out of to the one they leave by. */
import { describe, expect, it } from 'vitest';
import type { Good } from '@/core/site/goods';
import type { Rides } from '@/core/site/line/places/rides';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { LINE, roomOf } from '@/core/site/line/places/size';
import type { TunnelMemory } from '@/core/site/line/places/tunnel';
import { CAR } from '@/core/site/products/car/car';
import { skidOf } from '@/core/site/products/ride';
import { upTo } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { chain, item, site } from '../../../../support/site/made';

type Link = readonly [id: string, set?: Settings];
/** The box for cars in, what comes after it, and the box they leave by. */
const line = (...links: Link[]) => site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ...links, ['lineend-1']));

/** Lets it run, looking on at every step. */
function runs(plant: Plant, seconds: number, looks: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds * 30); i++) {
    plant.advance(1 / 30);
    looks();
  }
}
const xs = (plant: Plant): number[] => [...plant.goods.values()].map((g) => plant.poseOf(g).x).sort((a, b) => b - a);
const memory = <M,>(plant: Plant, id: string) => plant.memory(id) as M;

describe('a line for cars', () => {
  it('takes them from the first box to the last, and none ever comes near the next', () => {
    const plant = new Plant(line(['station-1', { wait: 20 }], ['tunnel-1', { type: 'primer', time: 30 }], ['station-2', { stops: '2', wait: 10 }], ['tunnel-2', { type: 'light', time: 5 }]));
    let near = Infinity, quick = 0, was = new Map<string, number>();
    runs(plant, 900, () => {
      const at = xs(plant), now = new Map([...plant.goods.values()].map((g) => [g.id, plant.poseOf(g).x]));
      for (let i = 1; i < at.length; i++) near = Math.min(near, at[i - 1] - at[i]);
      for (const [id, x] of now) if (was.has(id)) quick = Math.max(quick, Math.abs(x - was.get(id)!) * 30);
      was = now;
    });
    expect(near).toBeGreaterThan(skidOf(CAR).long + 0.29);
    expect(quick).toBeLessThan(0.6 + 1e-6);
    expect(plant.tally.went).toBeGreaterThan(10);
    expect(plant.tally.came - plant.tally.went).toBeLessThanOrEqual(6);
  });

  it('gets going together: a car leaves in the step in which there is room for it', () => {
    const plant = new Plant(line(['station-1', { wait: 5 }], ['station-2', { wait: 20 }], ['station-3', { wait: 40 }]));
    const left: Record<string, number[]> = {}, stood: Record<string, boolean> = {};
    runs(plant, 400, () => {
      for (const id of ['station-1', 'station-2', 'station-3']) {
        const { stands } = memory<Rides>(plant, id);
        if (stood[id] && !stands) (left[id] ??= []).push(plant.time);
        stood[id] = stands;
      }
    });
    const [last] = left['station-3'].slice(-1), others = ['station-1', 'station-2'].map((id) => Math.min(...left[id].map((t) => Math.abs(t - last))));
    expect(Math.max(...others)).toBeLessThan(0.05);
  });

  it('counts every time that a car comes to stand, twice where there are two stops', () => {
    const plant = new Plant(line(['station-1', { stops: '2', apart: 2, wait: 5 }])), at = new Set<string>();
    let most = 0;
    runs(plant, 60, () => {
      const m = memory<PlaceMemory>(plant, 'station-1');
      if (m.stands) at.add(`${m.n} ${plant.poseOf([...plant.goods.values()].find((g) => g.id === m.rides.at(-1)!.good)!).x.toFixed(3)}`);
      most = Math.max(most, m.n);
    });
    expect([...at].slice(0, 2)).toEqual(['1 3.000', '2 5.000']);
    expect(most).toBeGreaterThan(2);
  });

  it('never shuts a door on a car, and has both of a tunnel shut while something is done in there', () => {
    const plant = new Plant(line(['tunnel-1', { type: 'oven', time: 20 }], ['station-1', { wait: 5 }])), seen = new Set<string>();
    runs(plant, 400, () => {
      const m = memory<TunnelMemory>(plant, 'tunnel-1');
      for (const { s } of m.rides) for (const [end, up] of [[-1, m.in], [1, m.out]] as const) {
        const isUnder = Math.abs(s - LINE.pitch / 2 - end * 2.6) < skidOf(CAR).long / 2;
        if (isUnder && up < 1.95) seen.add('a door on a car');
      }
      if (m.stands && m.t > 4 && m.t < 19 && (m.in || m.out)) seen.add(`open while at work ${m.in} ${m.out}`);
      if (m.in === roomOf(CAR).way.high && !m.rides.length) seen.add('waits open');
    });
    expect([...seen]).toEqual(['waits open']);
  });

  it('makes a car and takes one away only behind a shut door', () => {
    const plant = new Plant(line(['station-1'])), ids = new Set(plant.goods.keys()), up: number[] = [];
    runs(plant, 300, () => {
      const now = new Set(plant.goods.keys());
      if ([...now].some((id) => !ids.has(id))) up.push(memory<{ up: number }>(plant, 'linestart-1').up);
      if ([...ids].some((id) => !now.has(id))) up.push(memory<{ up: number }>(plant, 'lineend-1').up);
      ids.clear();
      for (const id of now) ids.add(id);
    });
    expect(up.length).toBeGreaterThan(8);
    expect(Math.max(...up)).toBe(0);
  });

  it('does to a car what each tunnel is for', () => {
    const plant = new Plant(line(['tunnel-1', { type: 'primer', time: 5 }], ['station-1', { wait: 5 }], ['tunnel-2', { type: 'light', time: 5 }], ['station-2', { wait: 5 }])), done: Record<string, Good['done']> = {};
    runs(plant, 120, () => { for (const g of plant.goods.values()) done[g.on!] = [...g.done]; });
    expect(done['linestart-1']).toEqual(upTo(CAR, 'roof'));
    expect(done['station-1']).toEqual([...upTo(CAR, 'roof'), 'primed']);
    expect(done['lineend-1']).toEqual([...upTo(CAR, 'roof'), 'primed', 'checked']);
  });

  it('starts full where cars are set to be there', () => {
    const plant = new Plant(line(['station-1', { first: 'welded', wait: 10 }], ['tunnel-1', { first: 'painted', type: 'oven', time: 20 }], ['station-2']));
    expect(xs(plant)).toEqual([9, 3]);
    expect([...plant.goods.values()].map((g) => g.done.at(-1)).sort()).toEqual([expect.stringMatching(/^painted-/), 'welded']);
    plant.advance(1 / 30);
    expect(xs(plant)).toEqual([9, 3, -3]);
    expect(memory<TunnelMemory>(plant, 'tunnel-1').in).toBe(0);
  });

  it('says why it stands still', () => {
    const plant = new Plant(site(...chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1'])));
    runs(plant, 60);
    expect(plant.says('station-1')).toEqual({ state: 'blocked', text: 'The line ends here', wrong: true });
    expect(plant.says('linestart-1')).toEqual({ state: 'blocked', text: 'Waits for room on the line', room: true });
    expect(plant.says('lineend-1')).toBeNull();
  });
});

it('no belt leads onto it, and it leads onto none', () => {
  const plant = new Plant(site(item('linestart-1'), item('belt-1', 4, 0, 0, { length: 2, height: LINE.high, width: 1 }), item('lineend-1', 8)));
  expect(plant.layout.next.size).toBe(0);
});

it('keeps the cars that still have a place when it is changed', () => {
  const plant = new Plant(line(['station-1', { stops: '2', apart: 2, wait: 60 }]));
  runs(plant, 40);
  const was = memory<PlaceMemory>(plant, 'station-1').rides[0].good;
  plant.refit(line(['station-1', { stops: '1', wait: 60 }]));
  expect(memory<PlaceMemory>(plant, 'station-1').rides.map((r) => [r.good, r.s])).toEqual([[was, LINE.pitch / 2]]);
  runs(plant, 1);
  expect(memory<PlaceMemory>(plant, 'station-1').stands).toBe(true);
});
