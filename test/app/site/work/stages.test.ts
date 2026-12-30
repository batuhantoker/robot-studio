/** The ready-made stages with the robots of the library that work on them: every one of them does its job, and runs into nothing. */
import { describe, expect, it } from 'vitest';
import { scrapes } from '@/app/collision/scenery';
import { StageCheck } from '@/app/collision/stage';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { problems } from '@/core/site/check/all';
import { stuck } from '@/core/site/check/stuck';
import { READY, siteOf } from '@/core/site/ready/all';
import { struckBy } from '@/core/site/robots/line/units';
import { Things } from '@/core/site/run/things';
import { fetchFromPack, pack, robots } from '../../../support/pack';

/** What each lays, or gets done of a part, in this many seconds at the least; a machine that takes its time is what keeps a robot waiting, or a pallet that is away. */
const SECONDS = 180;
const LEAST: Readonly<Record<string, readonly number[]>> = { machining: [9], packing: [12], sorting: [24], workshop: [9], storage: [9], finishing: [1, 2, 4], cars: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], batteries: [2, 2, 2, 2, 2], parcels: [10, 15, 16, 11, 10, 10, 10, 16, 6, 9, 8, 10, 7, 9] };
const CHOICES = Object.keys(LEAST).flatMap((id) => (READY.find((r) => r.id === id)!.seconds ? ['first', 'second'] : ['first']).map((choice): [id: string, choice: string] => [id, choice]));
/** For those with many robots (ms). */
const LONG = 150_000;

describe.skipIf(!pack)('the robots of a ready-made stage', () => {
  it.each(CHOICES)('do their jobs in %s, as the %s choice', async (id, choice) => {
    fetchFromPack();
    const { plant, crew, dispose } = await opened(siteOf(READY.find((r) => r.id === id)!, 'x', id, () => choice === 'first'), { robots } as Catalog);
    const all = crew.map(({ key, session, hand }) => ({ key, session, hand: hand!, worker: plant.team.worker(key)!, was: plant.tally.of(key).parts, begins: 0 }));
    const things = new Things(plant), hits = new Set<string>(), wrong = new Set<string>(), check = new StageCheck((key) => crew.find((c) => c.key === key)!.at);
    for (let i = 0; i < 60 * SECONDS; i++) {
      plant.advance(1 / 60);
      for (const one of all) if (one.worker.says.state === 'works') one.begins ||= plant.time;
      if (i % 12) continue;
      for (const { key, session, hand: { arm, whole, opens }, worker: { q, held, gap, cups } } of all) {
        opens(gap, cups);
        // Its own stand is a part of it.
        const near = things.all().filter((t) => t.id !== key && t.good?.id !== held?.good.id);
        for (const s of scrapes([{ key, session, q: whole(q), at: arm.base, body: null, running: false }], near)) hits.add(`${key}: ${s.part} in ${s.id.replace(/^g\d+$/, 'a good')}`);
        const unit = struckBy(plant, plant.team.worker(key)!);
        if (unit) hits.add(`${key} in a ${unit.what}: ${plant.team.says(key)!.text}`);
      }
      const stands = all.map(({ key, session, hand, worker }) => ({ key, session, q: hand.whole(worker.q), body: null, running: true }));
      for (const { contact: { a, b } } of all.length > 1 ? check.meetings(check.placed(stands)) : []) hits.add(`${a} touches ${b}`);
      for (const { words } of stuck(plant)) wrong.add(words.map((w) => (typeof w === 'string' ? w : w.id)).join(''));
    }
    check.dispose();
    dispose();
    expect([...hits, ...wrong, ...problems(plant.layout, new Map())]).toEqual([]);
    expect(all.map(({ key, was }, i) => plant.tally.of(key).parts - was >= LEAST[id][i])).toEqual(LEAST[id].map(() => true));
    // One of them has gone to where it waits, and then right to work.
    expect(Math.min(...all.map((one) => one.begins)) - (plant.time - SECONDS)).toBeLessThan(5);
  }, LONG);

  it.each(CHOICES)('get to work on empty belts, too, in %s, as the %s choice', async (id, choice) => {
    fetchFromPack();
    const { plant, dispose } = await opened(siteOf(READY.find((r) => r.id === id)!, 'x', id, () => choice === 'first'), { robots } as Catalog, { behind: 0 }), said = new Set<string>();
    for (let i = 0; i < 60 * SECONDS; i++) {
      plant.advance(1 / 60);
      if (i % 12 === 0) for (const { words } of stuck(plant)) said.add(words.map((w) => (typeof w === 'string' ? w : w.id)).join(''));
    }
    dispose();
    expect([[...said], plant.tally.of('main').parts > LEAST[id][0] / 3]).toEqual([[], true]);
  }, LONG);
});
