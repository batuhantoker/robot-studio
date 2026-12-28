/** A stage that is only worked out, against the same one in the studio: every part, person and joint is where it is there. Only where the pack is. */
import { FRAME, openStudio } from '../../../support/studio';
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import { startSite } from '@/app/site/start';
import { opened } from '@/app/site/trial/open';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Plant } from '@/core/site/run/plant';
import { solidsNow } from '@/core/site/run/shape';
import { fetchFromPack, pack, robots } from '../../../support/pack';

const catalog = { robots } as Catalog, SECONDS = 60;

/** To a tenth of a millimetre: a robot's place on the stage is worked out in two ways. */
const near = (v: number) => Math.round(v * 1e4) / 1e4 + 0;

const state = (plant: Plant) => ({
  time: near(plant.time), counts: [plant.tally.came, plant.tally.went, plant.tally.turned, near(plant.tally.rate)],
  goods: [...plant.goods.values()].map((g) => [g.id, g.on, g.by, ...(({ x, y, z }) => [x, y, z].map(near))(plant.poseOf(g))]),
  people: [...plant.layout.items].flatMap(([id, p]) => (p.kind.group === 'people' ? [[id, ...(({ x, y }) => [x, y].map(near))(solidsNow(plant, id)[0].at)]] : [])),
  arms: (plant.layout.site.robots ?? []).map(({ key }) => plant.team.worker(key)?.q.map(near)),
  parts: [...plant.layout.items.keys()].map((id) => (plant.memory(id) as { done?: object } | undefined)?.done),
});

describe.skipIf(!pack)('a stage that isn’t shown', () => {
  it.each(['machining', 'packing', 'sorting', 'workshop', 'storage', 'finishing'])('does the same as in the studio: %s', async (id) => {
    fetchFromPack();
    const site = siteOf(READY.find((r) => r.id === id)!, 'mine'), { studio, store, play } = await openStudio('planar_3r'), { site: { plant } } = studio;
    store.set({ library: buildEntries(catalog, []), surroundings: { ...store.state.surroundings, environment: 'built', motion: false }, mode: 'stage' });
    studio.viewport.setSurroundings(store.state.surroundings);
    startSite(studio, site);
    const isHere = ({ key, entryId }: (typeof store.state.scene)[number]) => entryId.endsWith((key === store.state.activeKey ? studio.session : studio.crew.session(key))?.id ?? '-');
    while (!store.state.scene.every(isHere)) await new Promise((done) => setImmediate(done));
    const alone = await opened(site, catalog);
    expect(alone.plant.time).toBe(plant.time);
    play(SECONDS / FRAME);
    for (let i = 0; i < SECONDS / FRAME; i++) alone.plant.advance(FRAME);
    expect(state(alone.plant)).toEqual(state(plant));
    expect(plant.tally.of('main').parts).toBeGreaterThan(0);
    alone.dispose();
  });
});
