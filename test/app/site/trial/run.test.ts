/** A stage that runs without being shown: what gets done in ten minutes, what holds it up, and what robots run into. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { trial } from '@/app/site/trial/run';
import { over, siteFrom } from '@/core/site/file/read';
import { type SiteFile, fileOf } from '@/core/site/file/write';
import { READY, siteOf } from '@/core/site/ready/all';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { both, line as car } from '../../../support/site/car/line';
import { chain, item, site } from '../../../support/site/made';

/** A box every 5 s, along a belt and out. */
const line = (...more: Parameters<typeof chain>[1][]) => site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', { what: 'box', every: 5 }], ['belt-1', { length: 2 }], ...more, ['outfeed-1', {}]));

describe('a stage without robots', () => {
  it('is counted from the middle of its work', async () => {
    const r = await trial(line(), null, { minutes: 10 });
    expect([r.name, r.minutes, Math.round(r.rate), r.came, r.went, r.turned, r.verdict]).toEqual([site().name, 10, 720, 120, 120, 0, 'Everything keeps up. Parts in could bring more.']);
    expect([r.robots, r.people, r.touches, r.problems]).toEqual([[], [], [], []]);
    expect(r.things.map((t) => [t.name, t.parts, t.waits + t.works + t.blocked + t.off])).toEqual([['Parts in', 120, expect.closeTo(1, 9)], ['Parts out', 120, expect.closeTo(1, 9)]]);
  });

  it('gives the same twice, and something else with other luck', async () => {
    const strict = line(['inspection-1', { bad: 30 }]), [one, two, other] = await Promise.all([1, 1, 2].map((seed) => trial(strict, null, { minutes: 10, seed })));
    expect(one).toEqual(two);
    expect([one.came, one.turned > 20, one.turned === other.turned]).toEqual([120, true, false]);
  });

  it('adds up stretches of ten minutes, and what is left over', async () => {
    const r = await trial(line(), null, { minutes: 25 }), [first] = r.things;
    expect([r.minutes, Math.round(r.rate), r.went, first.parts]).toEqual([25, 720, 300, 300]);
    expect(first.works + first.waits + first.blocked + first.off).toBeCloseTo(1, 9);
  });

  it('goes on until a part is done, where it is told to, but not for ever', async () => {
    const its = { ...line(), items: [...line().items, item('holder-1', 5, 5)] }, r = await trial(its, null, { minutes: 5, until: 'holder-1' });
    // Nobody works on it.
    expect([r.minutes, r.things.map((t) => !!t.last), r.went]).toEqual([65, [false, false, false], expect.closeTo(780, -1)]);
  });

  it('makes nothing an hour when nothing goes out', async () => {
    const { rate, went, came, verdict } = await trial(site(...chain({ x: 0, y: 0, yaw: 0 }, ['infeed-1', {}], ['belt-1', { hold: true }])), null, { minutes: 10 });
    expect([rate, went, came, verdict]).toEqual([0, 0, 0, 'Nothing leaves yet. Put Parts out at the free end of Belt.']);
  });

  it('leaves out robots that the library lacks', async () => {
    const r = await trial({ ...line(), robots: [{ key: 'main', entry: 'cad:gone', at: { x: 0, y: 3, yaw: 0 } }] }, null, { minutes: 10 });
    expect([r.robots, r.went]).toEqual([[], 120]);
  });
});

describe.skipIf(!pack)('a stage with robots', () => {
  const catalog = { robots } as Catalog, packing = fileOf(siteOf(READY.find((r) => r.id === 'packing')!, 'x'));
  const tried = (own: SiteFile) => {
    fetchFromPack();
    const { site: its, wrong } = siteFrom(over(packing, own));
    expect(wrong).toEqual([]);
    return trial(its, catalog, { minutes: 10 });
  };

  it('says first why its robot can’t do the job', async () => {
    const r = await tried({ robots: { main: { robot: 'armor-ur5e' } }, things: { 'bollard-9': { place: packing.things!['rack-1']!.place } } }), [arm] = r.robots;
    expect([r.rate, r.went, arm.parts, arm.blocked, r.verdict]).toEqual([0, 0, 0, 1, 'Universal Robots UR5e, manufacturer model: A carton is too heavy for it.']);
    expect(r.problems[0]).toBe(r.verdict);
    expect(r.problems.length).toBeGreaterThan(1);
  });

  it('tells who doesn’t get to what it is to bring, which another place may help with', async () => {
    const far = { place: [2, 6] as [number, number] }, [near, off] = await Promise.all([tried({}), tried({ robots: { main: far } })]);
    expect([near.seeks, off.seeks, off.verdict]).toEqual([[], ['main'], expect.stringMatching(/^KUKA KR 16-2 can’t reach /)]);
  });

  it('tells what a robot leaves out at a line, which other places may help with', async () => {
    fetchFromPack();
    // On its own it gets to one side of a car.
    const { x: _, ...alone } = car('roof', {}, both('armor-fanuc-r2000ic-165f', [0, 2.5], { tool: 'weld_gun', stand: 0.6 }).slice(0, 1)), r = await trial(alone, catalog, { minutes: 10 });
    expect([r.eases, r.seeks, r.problems]).toEqual([true, [], [expect.stringMatching(/^Only \d\d% of a car on Station gets welded\.$/)]]);
    expect(r.verdict.startsWith(r.problems[0])).toBe(true);
    // Those that work on what stands there aren't among the ones that don't get to what they bring.
    const sands = { ...site(item('holder-1', 5, 5)), robots: [{ key: 'main', entry: 'cad:armor-ur10e', at: { x: 0, y: 0, yaw: 0 }, set: { tool: 'sander', on: 'holder-1' } }] }, welds = { ...alone, robots: alone.robots!.map((one) => ({ ...one, at: { ...one.at, y: 9 } })) };
    for (const [off, name] of [[sands, 'Part holder'], [welds, 'Station']] as const) expect(await trial(off, catalog, { minutes: 1 })).toMatchObject({ seeks: [], verdict: expect.stringContaining(`can’t reach ${name}`) });
  });

  it('tells what a robot stands in, and since when', async () => {
    const { touches, robots: all } = await tried({ robots: { r2: { robot: 'armor-ur5e', place: packing.things!['rack-1']!.place } } });
    expect(all.map((r) => [r.name, r.parts > 40])).toEqual([['KUKA KR 16-2', true], ['Universal Robots UR5e, manufacturer model', false]]);
    expect(touches).toContainEqual({ robot: 'Universal Robots UR5e, manufacturer model', part: expect.any(String), touches: 'Pallet rack', at: 1 / 64 });
    expect(touches.every((t) => t.robot === 'Universal Robots UR5e, manufacturer model')).toBe(true);
  });
});
