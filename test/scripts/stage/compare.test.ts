/** `--compare`: which arms are tried and with what, what is said about them, and which one it comes down to. */
import { describe, expect, it } from 'vitest';
import type { Arm } from '@/app/site/compare/arms';
import type { Able, Tried } from '@/app/site/compare/tried';
import type { Price } from '@/core/cost/types';
import type { Placement, Site } from '@/core/site/types';
import { attempts, compareTold, withBest, written } from '../../../scripts/stage/compare';
import { partsTold } from '../../../scripts/stage/told/cost';
import { away, feed } from '../../support/site/arms';
import { item, site } from '../../support/site/made';

const arm = (id: string, title: string, payload: number | null = 10): Arm => ({ id, title, payload, reach: 1 });
const ARMS = [arm('armor-kuka-kr16', 'KUKA KR 16-2', 16), arm('armor-kuka-kr6', 'KUKA KR 6'), arm('armor-ur10e', 'UR10e', 12.5), arm('armor-par6', 'PAR6', null)];
const robot = (key: string, entry: string, set: Placement['set'] = { from: 'belt-1', to: 'belt-2' }): Placement => ({ key, entry, at: { x: 0, y: 0, yaw: 0 }, set });
const stage = (...robots: Placement[]): { site: Site; minutes: number } => ({ site: { ...site(...feed(8), ...away(2, 0.6, 0.5)), name: 'Line', robots }, minutes: 10 });
const PACKS = { tool: 'vacuum_pad', from: 'belt-1', to: 'belt-2' }, one = stage(robot('main', 'cad:armor-ur10e', PACKS)), why = (f: () => unknown) => { try { return f(); } catch (e) { return (e as Error).message; } };

describe('the arms that are tried', () => {
  it('are all there are, or those that are named, each once', () => {
    const ids = (...names: string[]) => attempts(one, ARMS, names).map((a) => a.arm);
    expect(ids()).toEqual(ARMS.map((a) => a.id));
    expect(ids('ur10e', 'kr-16', 'KUKA 16')).toEqual(['armor-kuka-kr16', 'armor-ur10e']);
    expect(ids('kuka')).toEqual(['armor-kuka-kr16', 'armor-kuka-kr6']);
    expect(why(() => ids('kuka', 'ur100', 'kukka'))).toBe('The library has no arm called “ur100” or “kukka”. Those it has are listed with --robots.');
  });

  it('have the tool and the job of the robot that is there', () => {
    const does = (entry: string, tool = '') => attempts(stage(robot('main', entry, { from: 'belt-1', tool })), ARMS, ['ur10e'])[0].tool;
    expect(['magnet', '', 'torch'].map((tool) => does('cad:x', tool))).toEqual(['magnet', 'parallel', 'parallel']);
    expect(['build=floor.armor-ur10e.suction', 'build=floor.armor-ur10e.sander'].map((entry) => does(entry))).toEqual(['suction', 'parallel']);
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
    expect(told(SLOW, NO, UR, KUKA)).toEqual([
      'Line: from Belt to Belt 2, 10 min each', '',
      '              an hour  working    lifts  place            stand              costs',
      'KUKA KR 16-2      170      40%    16 kg  [1.2, -0.5, 90]  0.6 m  $60,000 to 90,000',
      'UR10e             164      40%  12.5 kg  [1.2, -0.5, 90]  0.6 m  $50,000 to 60,000',
      'KUKA KR 6         120      40%    10 kg  [1.2, -0.5, 90]                   $30,000', '',
      'Keep the UR10e: of the 2 that make the most, it costs the least.', 'With it: UR10e keeps up.',
      'The KUKA KR 6 costs the least of all, and makes 29% less than the quickest.',
      'What is within 10% of the most counts as the same.', '',
      'UR10e  $50,000 to 60,000  With its controller.', '',
      'Prices were looked up on 2026-12-27, for new parts. Tax, freight, cables, programming and setting up', 'aren’t in them.',
      'No fence is in it, as this arm is made to work beside people. A risk assessment has to confirm that.', '',
      '1 can’t do it:', '  Can’t reach Belt: PAR6.',
    ]);
  });

  it('has a line for each that does it, and only for those', () => {
    expect(told(able('armor-par6', 'PAR6', 165, 0, 0, 1))[3]).toMatch(/^PAR6 +165 +40% +\[1\.2, -0\.5, 90\] +0\.6 m +not known$/);
    expect(told(KUKA).slice(4, 8)).toEqual(['', 'With it: KUKA KR 16-2 keeps up.', '', 'KUKA KR 16-2  $60,000 to 90,000  With its controller.']);
    expect(told(NO)).toEqual(['Line: from Belt to Belt 2, 10 min each', '', 'None of them can do it.', '', '1 can’t do it:', '  Can’t reach Belt: PAR6.']);
  });
});

it('tells of a part that is worked on all over how much of it gets done', () => {
  const over = { site: { ...one.site, items: [item('holder-1', 0, 0)], robots: [robot('main', 'cad:armor-ur10e', { tool: 'spray_gun', on: 'holder-1' })] }, minutes: 10 }, [paints] = attempts(over, ARMS, ['ur10e']);
  expect(paints).toMatchObject({ tool: 'spray_gun', needs: [] });
  const [title, , head, first, , , , , ...rest] = compareTold(paints, [{ ...able('armor-ur10e', 'UR10e', 8.53, 50000), gets: 0.973 }], ARMS).split('\n');
  expect([title, head, first]).toEqual(['Line: painting the part on Part holder, until a whole one is done', '       an hour  done    lifts  place            stand    costs', 'UR10e      8.5   97%  12.5 kg  [1.2, -0.5, 90]         $50,000']);
  expect(rest.join(' ')).toMatch(/has to confirm that\. Where paint mist could catch fire, the arm has to be explosion-proof\.$/);
  // Those that get to too little of it are in one line, whoever comes nearest first.
  const short = (title: string, share: number): Tried => ({ arm: title, title, why: `Gets only ${share}% of the part painted` });
  expect(compareTold(paints, [NO, short('KUKA KR 6', 85), short('UR3', 93)], ARMS).split('\n').slice(-3)).toEqual(['3 can’t do it:', '  Gets only this much of the part painted: UR3 (93%), KUKA KR 6 (85%).', '  Can’t reach Belt: PAR6.']);
});

it('writes places down as the file of a stage has them', () => {
  expect(written(job, UR)).toEqual({ ...UR, place: [1.2, -0.5, 90], stand: 0.6 });
  expect(written(job, NO)).toBe(NO);
  expect(withBest(job, UR).robots).toEqual([{ key: 'main', entry: 'cad:armor-ur10e', at: UR.place.at, set: { ...PACKS, stand: 0.6 } }]);
});

it('tells what a part is for beside its price', () => {
  const long = 'A dealer in surplus robots has an unused one at the lower price, and nobody else shows any.';
  expect(partsTold([{ id: 'arm', name: 'Arm', note: 'First.', price: price(1000, 2000, { estimate: true, note: long, seen: '2026-12-30' }) }, { id: 'tool', name: 'Gripper', note: '', price: price(500) }, { id: 'base', name: 'Base', note: 'Carries it.', price: null }]).split('\n')).toEqual([
    'Arm      $1,000 to 2,000  estimate  First. A dealer in surplus robots has an unused one at the lower',
    '                                    price, and nobody else shows any.',
    'Gripper             $500',
    'Base           not known            Carries it.', '',
    'Prices were looked up on 2026-12-27, for new parts. Tax, freight, cables, programming and setting up', 'aren’t in them.',
  ]);
});
