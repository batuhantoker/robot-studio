/** How robots of the library get on where they are put, several at a time. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { BEHIND } from '@/app/site/start';
import { loaded, manned } from '@/app/site/trial/open';
import { paces } from '@/app/site/trial/pace';
import type { Item, Placement } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { chain, item, site } from '../../../support/site/made';

const catalog = { robots } as Catalog, WAY = { width: 0.5, height: 0.7 };
const arm = (key: string, x: number, y: number, set: Placement['set'], tool = 'parallel'): Placement => ({ key, entry: 'cad:armor-ur10e', at: { x, y, yaw: 0 }, set: { tool, stand: 0.6, ...set } });

/** How those with these keys get on in so many seconds. */
async function on(items: Item[], team: Placement[], seconds: number, each?: () => void) {
  fetchFromPack();
  const came = manned({ ...site(...items), robots: team }, catalog), sessions = await loaded(came, catalog);
  try {
    return await paces(came.site, team.map((r) => r.key), catalog, sessions, seconds, each);
  } finally {
    sessions.forEach((s) => s.dispose());
  }
}

describe.skipIf(!pack)('how robots get on', () => {
  it('is told for each of them, and why one doesn’t while the others go on', async () => {
    const ACROSS = { from: 'belt-1', to: 'belt-2' }, more = [...feed(8), ...away(2, 0.6, 0.5)].map((i): Item => ({ ...i, id: i.id.replace(/\d/, (n) => `${Number(n) + 2}`), at: { ...i.at, y: 6 } }));
    let seconds = 0;
    const is = await on([...feed(8), ...away(2, 0.6, 0.5), ...more], [arm('main', 0, -0.2, ACROSS), arm('r2', 9, 5, { from: 'belt-3', to: 'belt-4' })], 150, () => void seconds++);
    expect(is).toEqual(new Map<string, unknown>([['r2', 'Can’t reach Belt 3'], ['main', expect.closeTo(8, -1)]]));
    expect(seconds).toBe(BEHIND + 150);
  });

  it('is known at once of one that something keeps from it', async () => {
    let seconds = 0;
    const fence = item('fence-1', 0, 0.15, 0, { height: 2.2 }, [[0.1, 1.2], [0.1, 0], [2.5, 0]]), [why] = (await on([...feed(8), ...away(2, 0.6, 0.5), fence], [arm('main', 0, -0.4, { from: 'belt-1', to: 'belt-2' })], 150, () => void seconds++)).values();
    expect([why, seconds < BEHIND + 60]).toEqual(['Can’t reach Belt 2', true]);
  });

  it('isn’t held against one that has to wait for others', async () => {
    // The pallet is full by the time it comes, and nobody fetches it.
    const items = [...chain({ x: -2.6, y: 0.7, yaw: 0 }, ['infeed-1', { ...WAY, what: 'carton', every: 5 }], ['belt-1', { ...WAY, length: 2 }]), item('pallet-1', 0.9, -0.2, 0, { load: 'none', high: 0.6 })];
    const [one] = (await on(items, [arm('main', 0.1, -0.2, { from: 'belt-1', to: 'pallet-1' }, 'vacuum_pad')], 150)).values();
    expect(one).toBe(Infinity);
  });
});
