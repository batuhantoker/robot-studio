/** The cards behind "What is it for?". */
import { describe, expect, it } from 'vitest';
import { robotsFor } from '@/app/library/builder/robots-for';
import type { Catalog } from '@/app/library/catalog';
import { PURPOSES, PURPOSE_IDS } from '@/core/purpose/table';
import { pack, robots } from '../../../support/pack';

const catalog = { robots } as Catalog, cards = PURPOSE_IDS.flatMap((id) => robotsFor(id, catalog));
const figures = (id: (typeof PURPOSE_IDS)[number]) => robotsFor(id, catalog).map((c) => c.figures);

describe.skipIf(!pack)('the robots for a purpose', () => {
  it('are all there, two to four of them', () => {
    for (const id of PURPOSE_IDS) if (!PURPOSES[id].missing) expect([2, 3, 4], id).toContain(robotsFor(id, catalog).length);
    expect(new Set(cards.map((c) => c.says)).size, 'no two say the same').toBe(cards.length);
  });

  it('say what they do in the figures of the work', () => {
    expect(figures('sand')[0]).toEqual(['Pushes 20 N', 'Reaches 0.97 m']);
    for (const [lifts, reach] of figures('pick')) expect([lifts, reach]).toEqual([expect.stringMatching(/^Lifts [\d.]+ kg$/), expect.stringMatching(/^Reaches \d\.\d\d m$/)]);
    for (const [reach, top] of figures('paint')) expect([reach, top]).toEqual([expect.stringMatching(/^Reaches \d\.\d\d m$/), expect.stringMatching(/^\d\.\d m high$/)]);
  });

  it('take the figures of one that comes complete from its maker', () => {
    expect(robotsFor('carry', catalog)[0]).toMatchObject({ id: 'cad:armor-hello-robot-stretch-3', name: 'Stretch 3', detail: 'Comes complete', figures: ['Lifts 2 kg', 'Reaches 0.52 m'], build: null });
  });
});

it('leaves out what a library doesn’t have', () => {
  const without = (...gone: string[]) => ({ robots: robots.filter((r) => !gone.includes(r.id)) }) as Catalog;
  expect(robotsFor('sand', null)).toEqual([]);
  expect(robotsFor('sand', without('armor-husky')).filter((c) => c.build!.base === 'armor-husky')).toEqual([]);
  if (pack) expect(robotsFor('carry', without('armor-hello-robot-stretch-3', 'armor-unitree-b2')).map((c) => c.name)).not.toEqual(expect.arrayContaining(['Stretch 3']));
});
