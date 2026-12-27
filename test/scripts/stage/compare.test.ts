/** `--compare`: which arms are tried and with what, what is said about them, and which one it comes down to. */
import { describe, expect, it } from 'vitest';
import type { Able, Tried } from '@/app/site/trial/compare';
import type { Price } from '@/core/cost/types';
import type { Placement, Site } from '@/core/site/types';
import { attempts, best, compareTold, withBest, written } from '../../../scripts/stage/compare';
import { partsTold, sum } from '../../../scripts/stage/cost';
import type { Arm } from '../../../scripts/stage/library';
import { away, feed } from '../../support/site/arms';
import { site } from '../../support/site/made';

const arm = (id: string, title: string, payload: number | null = 10): Arm => ({ id, title, payload, reach: 1 });
const ARMS = [arm('armor-kuka-kr16', 'KUKA KR 16-2', 16), arm('armor-kuka-kr6', 'KUKA KR 6'), arm('armor-ur10e', 'UR10e', 12.5), arm('armor-par6', 'PAR6', null)];
const robot = (key: string, entry: string, set: Placement['set'] = { from: 'belt-1', to: 'belt-2' }): Placement => ({ key, entry, at: { x: 0, y: 0, yaw: 0 }, set });
const stage = (...robots: Placement[]): { site: Site; minutes: number } => ({ site: { ...site(...feed(8), ...away(2, 0.6, 0.5)), name: 'Line', robots }, minutes: 10 });
const one = stage(robot('main', 'cad:armor-ur10e&tool=vacuum_pad')), why = (f: () => unknown) => { try { return f(); } catch (e) { return (e as Error).message; } };

describe('the arms that are tried', () => {
  it('are all there are, or those that are named, each once', () => {
    const ids = (...names: string[]) => attempts(one, ARMS, names).map((a) => a.arm);
    expect(ids()).toEqual(ARMS.map((a) => a.id));
    expect(ids('ur10e', 'kr-16', 'KUKA 16')).toEqual(['armor-kuka-kr16', 'armor-ur10e']);
    expect(ids('kuka')).toEqual(['armor-kuka-kr16', 'armor-kuka-kr6']);
    expect(why(() => ids('kuka', 'ur100', 'kukka'))).toBe('The library has no arm called “ur100” or “kukka”. Those it has are listed with --robots.');
  });

  it('have the tool and the job of the robot that is there', () => {
    const tool = (entry: string) => attempts(stage(robot('main', entry)), ARMS, ['ur10e'])[0].tool;
    expect(['cad:x&tool=magnet', 'cad:x', 'cad:x&tool=torch', 'build=floor.armor-ur10e.suction', 'build=floor.armor-ur10e.sander'].map(tool)).toEqual(['magnet', 'parallel', 'parallel', 'suction', 'parallel']);
    const [{ key, needs, minutes }] = attempts(one, ARMS, []);
    expect([key, needs.length > 0, minutes]).toEqual(['main', true, 10]);
  });

  it('are about one robot, and somebody has to say which where several have a job', () => {
    const two = stage(robot('a', 'cad:x'), robot('b', 'cad:y'), robot('idle', 'cad:z', {}));
    expect(attempts(two, ARMS, [], 'b')[0].key).toBe('b');
    expect(why(() => attempts(two, ARMS, []))).toBe('Several robots have a job here. Say which one it is about with --for a or b.');
    expect(why(() => attempts(two, ARMS, [], 'idle'))).toBe('There is no robot “idle” with a job. It could be a or b.');
    expect(why(() => attempts(stage(robot('idle', 'cad:z', {})), ARMS, []))).toBe('No robot has a job on this stage, so there is nothing to compare.');
  });
});

const price = (low: number, high = low, more: Partial<Price> = {}): Price => ({ low, high, source: 'https://shop.example/', seen: '2026-12-27', ...more });
const able = (id: string, title: string, rate: number, low: number, high = low, unpriced = 0): Able => ({
  arm: id, title, rate, works: 0.4, verdict: `${title} keeps up.`, place: { at: { x: 1.2000000000000002, y: -0.5, yaw: Math.PI / 2 }, stand: rate > 150 ? 0.6 : 0 }, cost: { low, high, estimate: false, unpriced },
  parts: [{ id: 'arm', name: title, note: 'With its controller.', price: unpriced ? null : price(low, high) }],
});
const KUKA = able('armor-kuka-kr16', 'KUKA KR 16-2', 170, 60000, 90000), UR = able('armor-ur10e', 'UR10e', 164, 50000, 60000), SLOW = able('armor-kuka-kr6', 'KUKA KR 6', 120, 30000), NO: Tried = { arm: 'armor-par6', title: 'PAR6', why: 'Can’t reach Belt' };
const [job] = attempts(one, ARMS, []), told = (...all: Tried[]) => compareTold(job, all, ARMS).split('\n');

describe('what it comes down to', () => {
  it('is the one of the quickest that costs least, with its parts, and those that can’t do it', () => {
    expect(best([KUKA, NO, SLOW, UR])).toBe(UR);
    expect(told(SLOW, NO, UR, KUKA)).toEqual([
      'Line: from Belt to Belt 2, 10 min each', '',
      '              an hour  working    lifts  place            stand              costs',
      'KUKA KR 16-2      170      40%    16 kg  [1.2, -0.5, 90]  0.6 m  $60,000 to 90,000',
      'UR10e             164      40%  12.5 kg  [1.2, -0.5, 90]  0.6 m  $50,000 to 60,000',
      'KUKA KR 6         120      40%    10 kg  [1.2, -0.5, 90]                   $30,000', '',
      'Take the UR10e: of the 2 that make the most, it costs the least.', 'With it: UR10e keeps up.',
      'The KUKA KR 6 costs the least of all, and makes 29% less than the quickest.',
      'What is within 5% of the most counts as the same.', '',
      'UR10e  $50,000 to 60,000  With its controller.', '',
      'Prices were looked up on 2026-12-27, for new parts. Tax, freight, cables, programming and', 'setting up aren’t in them.',
      'No fence is in it, as this arm is made to work beside people. A risk assessment has to confirm that.', '',
      '1 can’t do it:', '  Can’t reach Belt: PAR6.',
    ]);
  });

  it('says what isn’t known', () => {
    const [a, b] = [able('armor-ur10e', 'UR10e', 164, 0, 0, 1), able('armor-par6', 'PAR6', 165, 0, 0, 1)];
    expect(told(a, KUKA).slice(6, 10)).toEqual(['Take the KUKA KR 16-2: of the 2 that make the most, it costs the least.', 'With it: KUKA KR 16-2 keeps up.', 'What the UR10e costs isn’t known.', 'What is within 5% of the most counts as the same.']);
    expect(told(a, b).slice(3, 8)).toEqual([expect.stringMatching(/^PAR6 +165 +40% +\[.+ not known$/), expect.stringMatching(/^UR10e /), '', 'The PAR6 and UR10e make the most. What they cost isn’t known.', 'What is within 5% of the most counts as the same.']);
  });

  it('is clear where one does it, or none', () => {
    expect(told(KUKA, SLOW).slice(6, 9)).toEqual(['Take the KUKA KR 16-2: it makes the most.', 'With it: KUKA KR 16-2 keeps up.', 'The KUKA KR 6 costs the least of all, and makes 29% less than the quickest.']);
    expect(told(KUKA, NO).slice(4, 8)).toEqual(['', 'Only the KUKA KR 16-2 can do it.', 'With it: KUKA KR 16-2 keeps up.', '']);
    expect(told(KUKA).slice(4, 8)).toEqual(['', 'With it: KUKA KR 16-2 keeps up.', '', 'KUKA KR 16-2  $60,000 to 90,000  With its controller.']);
    expect(told(NO)).toEqual(['Line: from Belt to Belt 2, 10 min each', '', 'None of them can do it.', '', '1 can’t do it:', '  Can’t reach Belt: PAR6.']);
    expect(best([NO])).toBeNull();
  });
});

it('writes places down as the file of a stage has them', () => {
  expect(written(job, UR)).toEqual({ ...UR, place: [1.2, -0.5, 90], stand: 0.6 });
  expect(written(job, NO)).toBe(NO);
  expect(withBest(job, UR).robots).toEqual([{ key: 'main', entry: 'cad:armor-ur10e&tool=vacuum_pad', at: UR.place.at, set: { from: 'belt-1', to: 'belt-2', stand: 0.6 } }]);
});

it('tells prices in hundreds, and what a part is for beside it', () => {
  expect([sum({ low: 44636, high: 52674 }), sum({ low: 3158, high: 3158 }), sum({ low: 0, high: 0, unpriced: 1 }), sum({ low: 900, high: 5800, unpriced: 1 })]).toEqual(['$44,600 to 52,700', '$3,200', 'not known', '$900 to 5,800 and more']);
  const long = 'A dealer in surplus robots has an unused one at the lower price, and nobody else shows any.';
  expect(partsTold([{ id: 'arm', name: 'Arm', note: 'First.', price: price(1000, 2000, { estimate: true, note: long, seen: '2026-12-30' }) }, { id: 'tool', name: 'Gripper', note: '', price: price(500) }, { id: 'base', name: 'Base', note: 'Carries it.', price: null }]).split('\n')).toEqual([
    'Arm      $1,000 to 2,000  estimate  First. A dealer in surplus robots has an unused one at the lower',
    '                                    price, and nobody else shows any.',
    'Gripper             $500',
    'Base           not known            Carries it.', '',
    'Prices were looked up on 2026-12-27, for new parts. Tax, freight, cables, programming and', 'setting up aren’t in them.',
  ]);
});
