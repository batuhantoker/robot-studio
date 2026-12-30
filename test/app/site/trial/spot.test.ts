/** Where a robot of the library would stand best on a stage, and why it can't do the job anywhere. */
import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import * as pace from '@/app/site/trial/pace';
import { type Done, donePart } from '@/app/site/trial/part';
import { trial } from '@/app/site/trial/run';
import { jobOn, movedTo, spotFor } from '@/app/site/trial/spot';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Place } from '@/core/site/robots/spot/look';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { item, site } from '../../../support/site/made';

const catalog = { robots } as Catalog, FAR = { x: 3, y: -3, yaw: 0 }, ACROSS = { from: 'belt-1', to: 'belt-2' };
/** Metal blocks go from one belt to the other, and the robot stands far off. */
const across = (robot: string, tool = 'parallel', more: Partial<Site> = {}): Site => ({ ...site(...feed(8), ...away(2, 0.6, 0.5)), robots: [{ key: 'main', entry: `cad:armor-${robot}`, at: FAR, set: { tool, ...ACROSS } }], ...more });

describe('a robot at another place', () => {
  it('has its job there, on its stand, and everybody else stays where they are', () => {
    const two: Site = { ...across('ur10e'), robots: [...across('ur10e').robots!, { key: 'r2', entry: 'cad:x', at: { x: 1, y: 2, yaw: 3 } }] }, to = { at: { x: 0.1, y: 0.2, yaw: 0.3 }, stand: 0.7 };
    expect(movedTo(two, 'main', to)).toEqual({ ...two, robots: [{ ...two.robots![0], at: to.at, set: { ...two.robots![0].set, stand: 0.7 } }, two.robots![1]] });
  });

  it('is asked for the same, whoever it is and wherever it stands', () => {
    const [one, other] = [across('ur10e'), movedTo(across('panda'), 'main', { at: { x: 0, y: 0, yaw: 0 }, stand: 0.5 })].map((s) => jobOn(s, 'main'));
    expect(one.length).toBeGreaterThan(0);
    expect(other.map((need, i) => ({ ...need, times: one[i].times }))).toEqual(one);
    // It is only quicker where it stands nearer.
    expect(other[0].times).toBeGreaterThan(one[0].times);
    expect(jobOn({ ...across('ur10e'), robots: [{ key: 'main', at: FAR }] }, 'main')).toEqual([]);
  });

  it('is asked for the same where places are kept for others, as nobody stands there', () => {
    const packing = siteOf(READY.find((r) => r.id === 'packing')!, 'x'), [first, ...kept] = packing.robots!;
    expect(kept.filter((r) => !r.entry).length).toBeGreaterThan(0);
    expect(jobOn(packing, 'main')).toEqual(jobOn({ ...packing, robots: [first] }, 'main'));
  });
});

describe.skipIf(!pack)('the best place for a robot of the library', () => {
  it('is one where it brings all that comes, and stands in nothing', async () => {
    fetchFromPack();
    const stage = across('doosan-m1013'), place = await spotFor(stage, 'main', catalog);
    if (typeof place === 'string') throw new Error(place);
    const { robots: [arm], touches, came } = await trial(movedTo(stage, 'main', place), catalog, { minutes: 10 });
    expect(touches).toEqual([]);
    expect(arm.blocked).toBe(0);
    expect(arm.parts).toBeGreaterThan(came - 3);
  });

  it('is the one where it stays quick for long, of those that look good, and it is told how far that is', async () => {
    fetchFromPack();
    const tried = vi.spyOn(pace, 'paces'), run = async (...is: number[]) => {
      const told: number[] = [], places: Place[] = [];
      tried.mockClear();
      tried.mockImplementation(async ({ robots: [r] = [] }, [key], _shelf, _there, seconds, each) => {
        for (let t = 0; t < seconds; t++) each?.();
        places.push({ at: r.at, stand: Number(r.set!.stand) });
        return new Map([[key, is[places.length - 1]]]);
      });
      const place = await spotFor(across('ur10e'), 'main', catalog, { tells: (share) => told.push(share) });
      expect(told).toEqual([...told].sort((a, b) => a - b));
      return { which: places.findIndex((p) => JSON.stringify(p) === JSON.stringify(place)), long: tried.mock.calls.map((c) => c[4]), told };
    };
    const { TRY, PROOF } = pace, four = [TRY, TRY, TRY, TRY];
    // The quickest at first gets slower, and the next one is as good as those after it look.
    const { which, long, told: [first, ...told] } = await run(10, 8, 9, 20, 12, 9.5);
    expect([which, long, first < 0.001, told.at(-1)!.toFixed(2)]).toEqual([2, [...four, PROOF, PROOF], true, '0.87']);
    expect((await run(10, 10, 10, 10, 20, 19, 18, 17)).told.at(-1)).toBe(0.99);
    // Where it only waits for others all are as good.
    expect(await run(...Array.from({ length: 5 }, () => Infinity))).toMatchObject({ which: 0, long: [...four, PROOF] });
    tried.mockRestore();
  });

  it('isn’t there for one that can’t do the job, and it says why', async () => {
    fetchFromPack();
    expect(await spotFor(across('ur5e', 'vacuum_pad', { items: [...feed(8).map((i) => (i.kind === 'infeed' ? { ...i, set: { ...i.set, what: 'carton' } } : i)), ...away(2, 0.6, 0.5)] }), 'main', catalog)).toBe('A carton is too heavy for it');
    expect(await spotFor(across('ur10e', 'parallel', { items: [...feed(8), ...away(2, 6, 0.5)] }), 'main', catalog)).toBe('Can’t reach Belt and Belt 2 from one place');
    expect(await spotFor({ ...across('ur10e'), items: [item('belt-1', 0, 0)] }, 'main', catalog)).toBe('Has nothing to do there');
  });

  it('is one where it gets to all of a part that it sands or paints, alone and beside another robot', async () => {
    fetchFromPack();
    const on = { on: 'holder-1' }, alone: Site = { ...site(item('holder-1', 0, 0, 0, { length: 1, width: 0.6 })), robots: [{ key: 'main', entry: 'cad:armor-doosan-m1013', at: FAR, set: { tool: 'sander', ...on } }] };
    /** Its best place, and what a run gives there. */
    const best = async (stage: Site, key: string) => {
      const place = await spotFor(stage, key, catalog);
      if (typeof place === 'string') throw new Error(place);
      const there = movedTo(stage, key, place), { plant, dispose } = await opened(there, catalog, { behind: 0 }), done = donePart(plant, key);
      dispose();
      return { there, done: done as Done };
    };
    const first = await best(alone, 'main'), two = await best({ ...first.there, robots: [...first.there.robots!, { key: 'r2', entry: 'cad:armor-ur10e', at: { x: 3, y: 3, yaw: 0 }, set: { tool: 'spray_gun', ...on } }] }, 'r2');
    expect(first.done.share).toBeGreaterThan(0.98);
    expect(two.done.share).toBeGreaterThan(0.6);
    expect(two.there.robots![0]).toEqual(first.there.robots![0]);
    const far = { ...alone, items: [item('holder-1', 0, 0, 0, { lean: 0, low: 1.2 })], robots: [{ ...alone.robots![0], entry: 'cad:armor-ur5e', set: { tool: 'parallel', ...on } }] };
    expect(await spotFor(far, 'main', catalog)).toBe('Has nothing to do there');
  });

  it('is looked for with one that has loaded, and it stays loaded', async () => {
    fetchFromPack();
    const stage = movedTo(across('ur10e'), 'main', { at: { x: 0, y: -0.2, yaw: Math.PI / 2 }, stand: 0.6 }), first = await opened(stage, catalog), there = new Map(first.crew.map((m) => [m.key, m.session]));
    let gone = 0;
    for (const s of there.values()) { const { dispose } = s; s.dispose = () => { gone++; dispose.call(s); }; }
    const again = await opened(stage, catalog, { there });
    again.dispose();
    expect([again.crew.length, gone]).toEqual([1, 0]);
    first.dispose();
    expect(gone).toBe(1);
  });
});
