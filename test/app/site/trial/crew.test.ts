/** Who of a stage that isn’t shown comes, and whom somebody stands in for. Only where the pack is. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { trial } from '@/app/site/trial/run';
import type { Site } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { runs } from '../../../support/site/arms';
import { chain, item, site } from '../../../support/site/made';

const LOW = { width: 0.3, height: 0.65 }, catalog = { robots } as Catalog;
/** Three times the same: a belt that brings metal blocks, one that takes them away, and an arm between them. The second arm stands next to the first one, the third one far off and in a bollard. */
const three: Site = {
  ...site(...[0, 3, 14].flatMap((x, i) => [
    ...chain({ x: x - 1.6, y: 0.5, yaw: 0 }, [`infeed-${i + 1}`, { ...LOW, what: 'blank', every: 6 }], [`belt-${2 * i + 1}`, { ...LOW, length: 1.2 }]),
    ...chain({ x: x + 0.35, y: -0.6, yaw: -Math.PI / 2 }, [`belt-${2 * i + 2}`, { ...LOW, length: 1 }], [`outfeed-${i + 1}`, LOW]),
  ]), item('bollard-1', 14, 0)),
  robots: [0, 3, 14].map((x, i) => ({ key: i ? `r${i + 1}` : 'main', entry: 'cad:armor-ur10e', at: { x, y: 0, yaw: 0 }, set: { tool: 'parallel', stand: 0.4, from: `belt-${2 * i + 1}`, to: `belt-${2 * i + 2}` } })),
};

describe.skipIf(!pack)('where one robot is tried out', () => {
  it('those come that may meet it, and somebody stands in for the others', async () => {
    fetchFromPack();
    const all = await opened(three, catalog, { behind: 0 }), some = await opened(three, catalog, { behind: 0, only: ['main'] });
    expect([all, some].map((o) => o.crew.map((c) => c.key))).toEqual([['main', 'r2', 'r3'], ['main', 'r2']]);
    runs(some.plant, 60);
    expect(some.plant.team.worker('r3')).toBeUndefined();
    expect(['main', 'r2', 'r3'].map((key) => some.plant.tally.of(key).parts > 3)).toEqual([true, true, true]);
    [all, some].forEach((o) => o.dispose());
    // Of several each brings its own along.
    for (const [only, come] of [[['r3', 'main'], ['main', 'r2', 'r3']], [['r3', 'none'], ['r3']], [['none'], ['main', 'r2', 'r3']]]) {
      const { crew, dispose } = await opened(three, catalog, { behind: 0, only });
      expect(crew.map((c) => c.key)).toEqual(come);
      dispose();
    }
  });

  it('only what they touch is told', async () => {
    fetchFromPack();
    const [all, some] = await Promise.all([undefined, ['main']].map((only) => trial(three, catalog, { minutes: 1, only })));
    expect([all, some].map((r) => r.touches.map((t) => t.touches))).toEqual([['Bollard'], []]);
    expect(some.robots.map((r) => r.id)).toEqual(['main', 'r2', 'r3']);
  });
});
