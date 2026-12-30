/** What is said of stages where robots go all over parts, alone and beside a line. */
import { describe, expect, it } from 'vitest';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import { lastOn } from '@/core/site/run/counts/covered';
import { duration } from '@/core/site/run/counts/duration';
import { Plant } from '@/core/site/run/plant';
import type { Covers } from '@/core/site/surface/finishes';
import type { Work } from '@/core/site/surface/work';
import type { Item, Settings } from '@/core/site/types';
import { type Worker, runs, staffed } from '../../../../support/site/arms';
import { chain, item, site } from '../../../../support/site/made';
import { said } from '../../../../support/site/stages/shops';

const TOOLS: Record<string, Covers> = { sands: { does: 'sand', wide: 0.067 }, paints: { does: 'paint', wide: 0.064 } }, SMALL = { part: 'panel', length: 0.5, width: 0.3, every: 10 };
const holder = (n: number, set: Settings = {}): Item => item(`holder-${n}`, 0, 3 * n, 0, { ...SMALL, ...set });

/** Robots that haven't come yet; each is called by what it does, and by the number of the holder where it does that. */
function planned(items: Item[], ...keys: string[]): Plant {
  const plant = new Plant({ ...site(...items), robots: keys.map((key) => ({ key, at: { x: 1, y: 3 * Number(key.at(-1)), yaw: Math.PI }, set: { on: `holder-${key.at(-1)}` } })) });
  plant.team.wears = (key) => TOOLS[key.replace(/\d/, '')] ?? null;
  return plant;
}
const ahead = (plant: Plant, seconds: number): Plant => (plant.team.standsIn(() => void runs(plant, seconds)), plant);

describe('a stage where robots go all over parts', () => {
  it('lacks somebody to do that', () => {
    expect(said(runs(planned([holder(1)]), 1))).toBe('Nobody works on [Part holder]. Give a robot a sander, a spray gun or a scanner, and set what it works on.');
    expect(said(planned([holder(1), holder(2)], 'sands1'))).toBe('Nobody works on [Part holder 2]. Give a robot a sander, a spray gun or a scanner, and set what it works on.');
  });

  it('is at its first part, and then says where the time goes', () => {
    const plant = planned([holder(1)], 'sands1', 'paints1');
    expect([said(plant), lastOn(plant, 'holder-1')]).toEqual(['The first part is being worked on.', null]);
    ahead(plant, 200);
    const last = lastOn(plant, 'holder-1')!;
    expect(Math.abs(plant.tally.of('holder-1').every! - last.took)).toBeLessThan(0.6);
    expect(said(plant)).toBe(`[Part holder] takes ${duration(last.took)} a part, ${duration(last.past[0].took)} of it for sanding.`);
  });

  it('may lose most of it to changing parts', () => {
    expect(said(ahead(planned([holder(1, { every: 60 })], 'paints1'), 100))).toMatch(/^\[Part holder\] takes \d+ s a part, 60 s of it for changing parts\.$/);
  });

  it('names the slowest of several', () => {
    expect(said(ahead(planned([holder(1), holder(2, { length: 1 })], 'sands1', 'sands2'), 150))).toMatch(/^\[Part holder 2\] is the slowest: \S+ (s|min) a part, \S+ (s|min) of it for sanding\.$/);
  });

  it('says first who can’t get there, and what is left out of a part', () => {
    const at = (x: number) => ({ at: { x, y: 0, yaw: Math.PI }, set: { on: 'holder-1' }, arm: { covers: TOOLS.paints } }), wide = item('holder-1', 0, 0, 0, { ...SMALL, length: 2, every: 5 });
    expect(said(runs(staffed([wide], at(4)), 5))).toBe('[main] can’t reach Part holder.');
    const plant = staffed([wide], at(0.8)), LEFT = / of a part on \[Part holder\] gets painted\. Another place or a larger arm may get to more\.$/;
    expect(said(plant)).toBe('The first part is being worked on.');
    runs(plant, 4);
    const [{ share: soon }] = plant.team.gets('holder-1');
    expect(said(plant)).toMatch(LEFT);
    expect(said(plant)).toContain(`Only about ${Math.floor(100 * soon)}%`);
    for (let i = 0; i < 90 && !plant.tally.went; i++) runs(plant, 1);
    const { share } = (plant.memory('holder-1') as Work).last!.past[0];
    expect(share).toBeLessThan(0.9);
    expect(Math.abs(share - soon)).toBeLessThan(0.08);
    expect(said(plant)).toMatch(LEFT);
    expect(said(plant)).toContain(`Only ${Math.floor(100 * share)}%`);
  });

  it('says anew what is left out as soon as the robot stands somewhere else', () => {
    const wide = item('holder-1', 0, 0, 0, { ...SMALL, length: 1.4, every: 5 }), plant = staffed([wide], { at: { x: 0.7, y: 1.1, yaw: Math.PI }, set: { on: 'holder-1' }, arm: { covers: TOOLS.paints } }), robot = plant.team.worker('main') as Finisher;
    for (let i = 0; i < 90 && !plant.tally.went; i++) runs(plant, 1);
    const was = said(plant), [before] = plant.team.gets('holder-1');
    expect(was).toMatch(/^Only \d+% /);
    robot.moved({ ...robot.arm, base: { ...robot.arm.base, p: [0.75, 0, robot.arm.base.p[2]] } });
    expect(plant.team.gets('holder-1')).toEqual([]);
    runs(plant, 4);
    expect(plant.team.gets('holder-1')[0].share).toBeGreaterThan(before.share + 0.1);
    expect(said(plant)).not.toBe(was);
  });

  it('has a line as well, whose pace is only its own then', () => {
    const line = chain({ x: 6, y: 0, yaw: 0 }, ['infeed-1', { every: 2 }], ['belt-1'], ['belt-2', { speed: 0.05 }], ['outfeed-1']), alone = runs(new Plant(site(...line)), 120);
    expect(said(runs(planned([holder(1), ...line]), 1))).toMatch(/^Nobody works on/);
    const both = ahead(planned([holder(1), ...line], 'sands1'), 120);
    expect(said(alone)).toMatch(/ sets the pace: /);
    expect(said(both)).toMatch(/ sets the pace of its line: /);
    expect([lastOn(both, 'belt-1'), lastOn(both, 'gone'), !!lastOn(both, 'holder-1')]).toEqual([null, null, true]);
  });
});

describe('a stage where robots work on cars', () => {
  const LINE = chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1', { what: 'roof' }], ['station-1'], ['lineend-1']), { x } = LINE[1].at;
  const welder = (side: number): Worker => ({ at: { x, y: 2.5 * side, yaw: (-side * Math.PI) / 2 }, set: { on: 'station-1' }, arm: { big: true, up: 0.6 } });
  const after = (seconds: number, ...workers: Worker[]) => { const plant = staffed(LINE, ...workers); runs(plant, seconds); return said(plant); };

  it('lacks somebody to do that', () => {
    expect(after(1)).toBe('Nobody works on [Station]. Give a robot a spot welding gun, a panel gripper or a spray gun, and set what it works on.');
  });

  it('says how much of each car they get to, once that is known, and nothing of it where that is all', () => {
    expect(after(20, welder(1))).toMatch(/^Only \d\d% of a car on \[Station\] gets welded\. Another place or a larger arm may get to more\.$/);
    expect(after(20, welder(1), welder(-1))).toBe('The first car is on its way.');
  });

  it('says that nobody takes the panels or wheels that come, and what that would need', () => {
    const told = (brings: string, set?: Settings) => said(staffed([...LINE, item('hangers-1', x - 0.4, 4, -Math.PI / 2, { brings })], { ...welder(1), ...(set && { set }) }));
    expect(told('left')).toBe('Nobody takes from [Overhead conveyor]. Give a robot a panel gripper, and set what it takes from.');
    expect(told('wheels-left')).toBe('Nobody takes from [Overhead conveyor]. Give a robot a wheel gripper, and set what it takes from.');
    expect(told('left', { on: 'station-1', from: 'hangers-1' })).not.toContain('takes from');
  });

  it('says how many pieces get onto it', () => {
    const panels = item('hangers-1', x - 0.4, 4, -Math.PI / 2, { brings: 'left' }), at = { x: x + 2, y: 2.2, yaw: -Math.PI / 2 };
    const plant = staffed([...LINE, panels], { at, set: { on: 'station-1', from: 'hangers-1' }, arm: { big: 'cups', up: 0.6 } });
    runs(plant, 40);
    expect(plant.team.gets('station-1')).toEqual([{ does: 'fit', share: expect.any(Number), of: 3 }]);
    expect(said(plant)).toMatch(/^Only [12] of 3 pieces get onto a car on \[Station\]\. Another place/);
  });
});
