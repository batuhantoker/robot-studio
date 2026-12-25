import { describe, expect, it } from 'vitest';
import { type MergeMemory, merge } from '@/core/site/belts/merge';
import { GAP } from '@/core/site/belts/parts/ride';
import type { GoodId } from '@/core/site/goods';
import { boxOf } from '@/core/site/run/lay';
import { Plant } from '@/core/site/run/plant';
import { overlap } from '@/core/site/solids';
import type { Settings } from '@/core/site/types';
import { but, count, fed, lostBy } from '../../../support/site/stages/junctions';
import { Watch } from '../../../support/site/watch';

const ID = 'merge-1', FORMS = ['30', '45'].flatMap((angle) => ['left', 'right'].map((side) => ({ angle, side })));
const memory = (plant: Plant) => plant.memory(ID) as MergeMemory, said = (plant: Plant) => plant.says(ID)?.text;
const gone = (plant: Plant) => memory(plant).runs.filter((r) => r.go);

/** Runs on, and looks after every step. */
function each(plant: Plant, seconds: number, look: () => void, frame = 1 / 30): Watch {
  const watch = new Watch(plant);
  for (let t = 0; t < seconds; t += frame) {
    watch.run(frame, frame);
    look();
  }
  return watch;
}
/** Whether all goods in it keep as far apart as goods that wait behind each other. */
const keepOff = (plant: Plant) => { const goods = plant.on(ID); return goods.every((a, i) => goods.slice(0, i).every((b) => overlap(boxOf(a, a.at, GAP - 1e-4), boxOf(b, b.at, GAP - 1e-4)) < 1e-5)); };

describe('a merge', () => {
  it('lets two full lines go in turn, and none of their corners touch', () => {
    for (const [i, form] of FORMS.entries()) {
      const what = ([['carton', 'carton'], ['tote', 'box'], ['blank', 'tote'], ['tote', 'tote']] as GoodId[][])[i], plant = new Plant(fed(ID, form, what)), from: string[] = [], known = new Set<string>();
      const watch = each(plant, 70, () => {
        for (const r of gone(plant)) if (!known.has(r.good)) from.push(known.add(r.good) && r.lane);
        expect(keepOff(plant)).toBe(true);
      });
      expect([...watch.wrong]).toEqual([]);
      // Both are there from the second good on.
      from.slice(2).forEach((lane, k) => expect(lane).not.toBe(from[k + 1]));
      expect(from.length).toBeGreaterThan(20);
    }
  });

  it('never makes a line wait for an empty one', () => {
    for (const what of [['carton', null], ['tote', null], [null, 'box'], [null, 'carton']] as const) {
      const plant = new Plant(fed(ID, {}, what, { every: 2 })), at = new Map<string, number>();
      const watch = each(plant, 45, () => {
        for (const r of memory(plant).runs) {
          // Only what comes round the bend too close behind another one has to wait, for that one.
          if (at.has(r.good) && what[1] !== 'carton') expect(r.s - at.get(r.good)!).toBeCloseTo(0.3 / 30, 6);
          at.set(r.good, r.s);
        }
        expect(['Empty', 'Runs']).toContain(said(plant));
      });
      expect([...watch.wrong]).toEqual([]);
      expect(at.size).toBeGreaterThan(14);
    }
  });

  it('lets a line that comes now and then in soon, though the other one is full', () => {
    const plant = new Plant(fed(ID, {}, ['carton', 'box'], { every: 1 }));
    plant.refit(but(plant, 'infeed-2', { every: 15 }));
    let stood = 0, longest = 0;
    const watch = each(plant, 200, () => {
      stood = memory(plant).runs.some((r) => !r.go && r.lane === 'side') ? stood + 1 / 30 : 0;
      longest = Math.max(longest, stood);
    });
    expect([...watch.wrong]).toEqual([]);
    expect(count(plant, 'infeed-2')).toBeGreaterThanOrEqual(13);
    expect(longest).toBeLessThan(6);
  });

  it('says which side waits, and when all wait', () => {
    const plant = new Plant(fed(ID, {}, ['carton', 'carton'])), heard = new Set<string | undefined>();
    each(plant, 40, () => heard.add(said(plant)));
    expect([...heard].sort()).toEqual(['Empty', 'Lets the side go first', 'Runs', 'The side waits for a gap']);
    plant.refit(but(plant, 'belt-3', { hold: true }));
    plant.advance(30);
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Parts wait at the end' });
    const out = count(plant, 'outfeed-3');
    plant.refit(but(plant, 'belt-3', { hold: false }));
    expect([...new Watch(plant).run(30).wrong]).toEqual([]);
    expect(count(plant, 'outfeed-3')).toBeGreaterThan(out + 5);
  });

  it('brings as many through in long steps as in short ones', () => {
    const out = [1 / 120, 1 / 30, 10 / 60].map((frame) => { const plant = new Plant(fed(ID, {}, ['carton', 'tote'])); while (plant.time < 300) plant.advance(frame); return count(plant, 'outfeed-3'); });
    expect(Math.max(...out) - Math.min(...out)).toBeLessThanOrEqual(1);
  });
});

describe('when someone takes a good out of the mouth', () => {
  it('nothing runs into it while it is there, and the others go on once it is gone', () => {
    const plant = new Plant(fed(ID, {}, ['carton', 'carton'])), inMouth = () => gone(plant).find((r) => r.s > 0.7 && r.s < 0.8);
    while (plant.time < 30 || !inMouth()) plant.advance(1 / 30);
    const taken = plant.goods.get(inMouth()!.good)!, here = { ...plant.poseOf(taken) }, watch = new Watch(plant);
    expect(plant.take(taken, null, 'hand')).toBe(true);
    taken.at = here;
    watch.run(20);
    const went = count(plant, 'outfeed-3');
    watch.run(10);
    expect([...watch.wrong]).toEqual([]);
    expect([said(plant), count(plant, 'outfeed-3')]).toEqual(['Parts wait at the end', went]);
    taken.at = { ...here, z: here.z + 1 };
    expect([...watch.changed().run(20).wrong]).toEqual([]);
    expect(count(plant, 'outfeed-3')).toBeGreaterThan(went + 3);
  });

  it('nothing can be set down on it', () => {
    const plant = new Plant(fed(ID, {}, [null, null])), g = plant.make('box', ID, { x: 99, y: 0, z: 0, yaw: 0 });
    plant.move(g, null, 'hand');
    expect(plant.places(g, ID)).toEqual([]);
    expect(merge.solids(plant.turn(ID)!.it as Parameters<typeof merge.solids>[0]).some((s) => s.top)).toBe(false);
  });
});

describe('a merge of any size', () => {
  it('brings goods through from both sides, also when it is changed in the middle', () => {
    const sizes: [Settings, GoodId[]][] = [[{ width: 0.2 }, ['box', 'bar']], [{ width: 0.4, height: 0.3 }, ['carton', 'tote']], [{ width: 1, height: 1.2 }, ['tote', 'blank']]];
    for (const form of FORMS) for (const [size, what] of sizes) {
      const plant = new Plant(fed(ID, { ...form, ...size, speed: 0.5 }, what)), watch = new Watch(plant).run(40);
      expect([...watch.wrong]).toEqual([]);
      for (const n of [1, 2]) expect(count(plant, `infeed-${n}`)).toBeGreaterThan(8);
      expect(count(plant, 'outfeed-3')).toBeGreaterThan(8);
      plant.refit(fed(ID, { ...form, ...size, angle: form.angle === '30' ? '45' : '30', speed: 0.2 }, what));
      expect([...watch.changed().run(20).wrong]).toEqual([]);
    }
  });

  it('loses nothing by another speed, however full it is', () => {
    for (const what of [['tote', 'box'], ['box', 'carton']] as GoodId[][])
      expect(lostBy(new Plant(fed(ID, { angle: '45', width: 0.5 }, what, { every: 1.5, hold: ['out'] })), ID, [0.45, 0.2, 0.45, 0.2, 0.45, 0.2].map((speed) => ({ speed })))).toBe(0);
  });

  it('says so when what comes is too wide for it', () => {
    const plant = new Plant(fed(ID, { width: 0.3 }, ['tote', 'box']));
    // The line to it is as wide as it is, so a tote can only come over a wider belt.
    plant.refit(but(plant, 'belt-1', { width: 0.6 }));
    plant.refit(but(plant, 'infeed-1', { width: 0.6 }));
    const watch = new Watch(plant).run(40);
    expect([...watch.wrong]).toEqual([]);
    expect(plant.says(ID)).toEqual({ state: 'blocked', text: 'Too narrow for a tote', wrong: true });
    expect(count(plant, 'outfeed-3')).toBeGreaterThan(5);
  });
});
