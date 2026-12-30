/** `--places` for robots that bring things: for whom places are looked for, and what is said of them. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '@/core/site/robots/spot/look';
import type { Placement } from '@/core/site/types';
import { placed } from '../../../scripts/stage/places';
import * as side from '../../../scripts/stage/side';
import { away, feed } from '../../support/site/arms';
import { item, site } from '../../support/site/made';

const robot = (key: string, x: number, set: Placement['set'] = { from: 'belt-1', to: 'belt-2' }): Placement => ({ key, entry: 'cad:armor-ur10e', at: { x, y: -3, yaw: 0 }, set });
const stage = { site: { ...site(...feed(8), ...away(2, 0.6, 0.5), item('holder-1', 0, 6)), name: 'Line', robots: [robot('main', 0), robot('r2', 1), robot('r3', 2), robot('r4', 3, { on: 'holder-1', tool: 'sander' }), robot('r5', 4, {})] }, minutes: 10 };
const to = (x: number): Place => ({ at: { x, y: 1, yaw: 0 }, stand: 0.3 });

afterEach(() => vi.restoreAllMocks());

/** What is asked for and said when these get stuck in the run, and that comes of looking for places. */
async function looked(seeks: string[], gives: Record<string, Place | string> | Error) {
  const asks = vi.spyOn(side, 'sideBySide').mockImplementation(async (_, [job]) => [('keys' in job ? gives : { seeks, robots: stage.site.robots.map(({ key }, i) => ({ id: key, name: `Arm ${i + 1}` })) }) as never]);
  const { stage: { site: { robots = [] } }, says } = await placed(stage, '', () => undefined), [, [, [asked]]] = asks.mock.calls;
  return { asked, says: says.trim(), stand: robots.map((r) => r.at.x) };
}

describe('places for robots that bring things', () => {
  it('are looked for where they get stuck in a run, and for all others that may get stuck later', async () => {
    const { asked, says, stand } = await looked(['r2'], { r2: to(11), main: to(10) });
    expect(asked).toEqual({ site: stage.site, keys: ['r2'], others: ['main', 'r3'] });
    expect(stand).toEqual([10, 11, 2, 3, 4]);
    expect(says.split('\n').map((s) => s.trim().split(/ {2,}/))).toEqual([['2 robots get to everything from their new places.'], [''], ['place', 'stand'], ['Arm 2', '[11, 1]', '0.3 m'], ['Arm 1', '[10, 1]', '0.3 m']]);
  });

  it('are none where nobody gets stuck, now or later', async () => {
    const { asked, says, stand } = await looked([], {});
    expect(asked).toMatchObject({ keys: [], others: ['main', 'r2', 'r3'] });
    expect([says, stand]).toEqual(['Robots that bring things get to everything from where they stand.', [0, 1, 2, 3, 4]]);
  });

  it('may not be there for one, which stays, or not be found out', async () => {
    const { says, stand } = await looked(['main'], { main: 'Can’t reach Belt' });
    expect([says, stand]).toEqual(['Found no place for Arm 1: can’t reach Belt.', [0, 1, 2, 3, 4]]);
    await expect(looked(['main'], new Error('It stopped with code 1.'))).rejects.toThrow('Better places couldn’t be looked for: It stopped with code 1.');
  });
});
