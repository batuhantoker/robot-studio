/** The ready-made stages with the robots of the library that work on them: every one of them does its job, and runs into nothing. */
import { describe, expect, it } from 'vitest';
import { scrapes } from '@/app/collision/scenery';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { stuck } from '@/core/site/check/stuck';
import { problems } from '@/core/site/check/all';
import { READY, siteOf } from '@/core/site/ready/all';
import { Things } from '@/core/site/run/things';
import { fetchFromPack, pack, robots } from '../../../support/pack';

/** Laid in this many seconds at the least; a machine that takes its time is what keeps a robot waiting. */
const SECONDS = 180;
const LEAST: Readonly<Record<string, number>> = { machining: 9, packing: 18, sorting: 24, workshop: 9, storage: 16 };

describe.skipIf(!pack)('the robot of a ready-made stage', () => {
  it.each(Object.keys(LEAST).flatMap((id) => [[id, 'first'], [id, 'second']]))('does its job in %s, as the %s choice', async (id, choice) => {
    fetchFromPack();
    const { plant, crew: [{ key, session, hand }] } = await opened(siteOf(READY.find((r) => r.id === id)!, 'x', id, () => choice === 'first'), { robots } as Catalog), { arm, whole } = hand!, worker = plant.team.worker(key)!;
    const things = new Things(plant), hits = new Set<string>(), wrong = new Set<string>(), was = plant.tally.of(key).parts;
    let begins = 0;
    for (let i = 0; i < 60 * SECONDS; i++) {
      plant.advance(1 / 60);
      if (worker.says.state === 'works') begins ||= plant.time;
      if (i % 12) continue;
      // Its own stand is a part of it.
      const near = things.all().filter((t) => t.id !== key && t.good?.id !== worker.held?.good.id);
      for (const s of scrapes([{ key, session, q: whole(worker.q), at: arm.base, body: null, running: false }], near)) hits.add(`${s.part} in ${s.id.replace(/^g\d+$/, 'a good')}`);
      for (const { words } of stuck(plant)) wrong.add(words.map((w) => (typeof w === 'string' ? w : w.id)).join(''));
    }
    expect([...hits, ...wrong, ...problems(plant.layout, new Map())]).toEqual([]);
    expect(plant.tally.of(key).parts - was).toBeGreaterThanOrEqual(LEAST[id]);
    // It has gone to where it waits, and then right to work.
    expect(begins - (plant.time - SECONDS)).toBeLessThan(5);
  });

  it.each(Object.keys(LEAST).flatMap((id) => [[id, 'first'], [id, 'second']]))('gets to work on empty belts, too, in %s, as the %s choice', async (id, choice) => {
    fetchFromPack();
    const { plant, dispose } = await opened(siteOf(READY.find((r) => r.id === id)!, 'x', id, () => choice === 'first'), { robots } as Catalog, { behind: 0 }), said = new Set<string>();
    for (let i = 0; i < 60 * SECONDS; i++) {
      plant.advance(1 / 60);
      if (i % 12 === 0) for (const { words } of stuck(plant)) said.add(words.map((w) => (typeof w === 'string' ? w : w.id)).join(''));
    }
    dispose();
    expect([[...said], plant.tally.of('main').parts > LEAST[id] / 3]).toEqual([[], true]);
  });
});
