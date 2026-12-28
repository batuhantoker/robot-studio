/** How a comparison of arms is told, at every point of it. */
import { describe, expect, it } from 'vitest';
import type { Compared, Listed } from '@/app/site/compare/comparison';
import type { Able, Unable } from '@/app/site/compare/tried';
import type { Total } from '@/core/cost/types';
import type { Need } from '@/core/site/robots/spot/needs';
import { aboutOf, jobOf, leftOf, priceOf, saysOf, shownIn, siteOf, toldOf, unableIn } from '@/ui/site/compare/words';

const cost = (low: number, more: Partial<Total> = {}): Total => ({ low, high: 2 * low, estimate: false, unpriced: 0, ...more });
const able = (arm: string, rate: number, low: number): Able => ({ arm, title: arm, rate, works: 0.4, verdict: `${arm} keeps up.`, place: { at: { x: 0, y: 0, yaw: 0 }, stand: 0 }, parts: [], cost: cost(low) });
const unable = (arm: string): Unable => ({ arm, title: arm, why: `Touches Press with its ${arm}` });
const arm = (id: string, goes?: Listed['goes']): Listed => ({ id, title: id, payload: 10, reach: 1.3, cost: cost(1000), megabytes: 10, goes });
const now = (arms: Listed[], more: Partial<Compared> = {}): Compared => ({ site: {}, shelf: {}, key: 'main', does: 'from Belt to Pallet', tool: 'vacuum_pad', needs: [{}] as Need[], arms, out: [], many: 12, ...more }) as Compared;

describe('an arm', () => {
  it('has its price without the stand until it was tried, and then what the stage makes with it or why it can’t', () => {
    expect([undefined, 'waits', 'runs', able('a', 162.6, 2000), unable('a'), { fails: 'offline' }].map((goes) => Object.values(toldOf({ goes: goes as Listed['goes'], cost: cost(1000) })))).toEqual([
      ['Waits', '$1,000 to 2,000', 'waits'], ['Waits', '$1,000 to 2,000', 'waits'], ['Trying…', '$1,000 to 2,000', 'runs'], ['163 an hour', '$2,000 to 4,000', 'able'], ['Can’t', 'Touches Press with its a', 'unable'], ['Not tried', 'That didn’t work out: offline', 'unable'],
    ]);
  });

  it('that is slow has a tenth more to its pace', () => {
    expect([6.49, 9.94, 9.96, 16.2].map((rate) => toldOf({ goes: able('a', rate, 1), cost: cost(1) }).makes)).toEqual(['6.5 an hour', '9.9 an hour', '10 an hour', '16 an hour']);
  });

  it('tells how much of a part it gets done, where that is its job', () => {
    expect(aboutOf(able('a', 90, 1000), 'vacuum_pad')).toBe('a keeps up. The robot is at work 40% of the time.');
    expect(aboutOf({ ...able('a', 90, 1000), gets: 0.984 }, 'spray_gun')).toBe('a keeps up. It gets 98% of the part painted. The robot is at work 40% of the time.');
  });

  it('isn’t said to be cheap where the price of a part of it isn’t known', () => {
    expect([priceOf(cost(900, { unpriced: 1 })), priceOf(cost(900, { estimate: true }))]).toEqual(['Its price isn’t known', '$900 to 1,800, partly an estimate']);
  });
});

describe('all of them together', () => {
  it('are told by how far they are, and at the end by which to take', () => {
    expect(saysOf(now([], { needs: null }), null)).toEqual(['Looking at what the job asks for…']);
    expect(saysOf(now([], { needs: 'Nothing comes that it could take.' }), null)).toEqual(['Nothing comes that it could take.']);
    expect(saysOf(now([]), null)).toEqual(['None of them can do it.']);
    expect(saysOf(now([arm('a', able('a', 90, 1000)), arm('b', 'runs'), arm('c', 'waits'), arm('d')]), null)).toEqual(['1 of 3 tried…']);
    expect(saysOf(now([arm('a'), arm('b')]), null)).toEqual(['None of them has been tried.']);
    const done = [arm('a', able('a', 50, 1000)), arm('b', able('b', 90, 3000))];
    expect(saysOf(now(done), 'b')).toEqual(['Keep the b: it makes the most.', 'With it: b keeps up.', 'The a costs the least of all, and makes 44% less than the quickest.']);
    expect(saysOf(now([...done, arm('c'), arm('d')]), null).at(-1)).toBe('2 more haven’t been tried yet.');
  });

  it('have a row each, but for those that can’t, which are together at the end', () => {
    const some = now([arm('b', unable('b')), arm('c', 'runs'), arm('d', unable('d')), arm('e', able('e', 90, 1000)), arm('f', { fails: 'offline' }), arm('g')], { out: [unable('c0')] });
    expect([shownIn(some, 'd').map((a) => a.id), unableIn(some).map((a) => a.arm)]).toEqual([['c', 'd', 'e', 'f'], ['b', 'c0', 'd']]);
  });

  it('are offered a dozen at a time, with what they take to load', () => {
    const many = Array.from({ length: 30 }, (_, i) => arm(`a${i}`));
    expect(leftOf(now(many, { many: 5 }))!.label).toBe('Try 5');
    expect(leftOf(now(many))).toEqual({ label: 'Try 12', says: 'The cheapest of the 30 that may be able to do it, about 48 MB to load.' });
    many.slice(0, 25).forEach((a) => (a.goes = unable(a.id)));
    expect(leftOf(now(many))).toEqual({ label: 'Try 5 more', says: 'The cheapest of the 5 that are left, about 20 MB to load.' });
    expect(leftOf(now(many.slice(0, 25)))).toBeNull();
  });
});

it('says what they are tried with, and whose prices those are', () => {
  expect(jobOf(now([]))).toBe('The job: from Belt to Pallet, with a vacuum pad. Each arm stands where it does that best, and the stage runs with it for 10 minutes.');
  expect(jobOf({ does: 'sanding the part on Part holder', tool: 'sander' })).toBe('The job: sanding the part on Part holder, with an orbital sander. Each arm stands where it does that best, and the stage runs with it until it has done a whole part.');
  expect(siteOf('https://www.shop.example/arms/ur10e?x=1')).toBe('shop.example');
});
