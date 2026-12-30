/** Better places at several places of a line, put together. */
import { describe, expect, it, vi } from 'vitest';
import { type Asks, easedAt } from '@/app/site/compare/easing';
import { layout } from '@/core/site/layout';
import type { Found } from '@/core/site/robots/spot/line/station';
import type { Site } from '@/core/site/types';
import { chain, site } from '../../../support/site/made';

const LINE = site(...chain({ x: 0, y: 0, yaw: 0 }, ['station-1'], ['station-2'], ['station-3'])), ONS = ['station-1', 'station-2', 'station-3'];
const longs = ({ items }: Site) => items.map((i) => i.set.length ?? 6), long = (s: Site) => longs(s).reduce<number>((n, l) => n + Number(l), 0);
/** Asks for each of them by itself. */
const asks = (one: (now: Site, on: string) => Found | Error | null): Asks => async (now, ons, through) => ons.map((on) => { through(); return one(now, on); });
/** A place that is better when it is so much longer. */
const longer = (on: string, by: number, gets = 1): Found => ({ on, set: { length: 6 + by }, robots: {}, had: 0.5, gets }), same = (on: string, had = 1): Found => ({ on, set: {}, robots: {}, had, gets: had });

describe('better places that were found side by side', () => {
  it('are put together, and it is said for how many that is settled', async () => {
    const through = vi.fn(), ask = vi.fn((_: Site, on: string) => (on === 'station-2' ? same(on) : longer(on, 1))), { site: to, taken, best, isAll } = await easedAt(LINE, ONS, asks(ask), () => true, through);
    expect([longs(to), taken.map((f) => f.on), best, isAll]).toEqual([[7, 6, 7], ['station-1', 'station-3'], [same('station-2')], true]);
    expect([ask.mock.calls.map(([, on]) => on), through.mock.calls.flat()]).toEqual([ONS, [1, 2, 3]]);
    // What comes after a longer place has gone along.
    expect(layout(to).items.get('station-3')!.item.at.x).toBeCloseTo(layout(LINE).items.get('station-3')!.item.at.x + 1.5, 6);
  });

  it('are looked for again where they don’t fit together, with the others as they are then', async () => {
    const through = vi.fn(), ask = vi.fn((now: Site, on: string) => longer(on, long(now) > 18 ? 0.5 : 2, long(now) > 18 ? 0.9 : 1));
    const { site: to, taken, best, isAll } = await easedAt(LINE, ONS.slice(0, 2), asks(ask), (s) => long(s) <= 20.5, through);
    expect([longs(to), taken.map((f) => f.on), best, isAll]).toEqual([[8, 6.5, 6], ['station-1', 'station-2'], [], false]);
    expect([ask.mock.calls.map(([now, on]) => [on, long(now)]), through.mock.calls.flat()]).toEqual([[['station-1', 18], ['station-2', 18], ['station-2', 20]], [1, 2, 2]]);
  });

  it('count as they are once they fit, whatever was found for them before', async () => {
    const ask = (now: Site, on: string) => longer(on, long(now) > 18 ? 0.5 : 2, on === 'station-1' || long(now) > 18 ? 1 : 0.9);
    expect(await easedAt(LINE, ONS.slice(0, 2), asks(ask), (s) => long(s) <= 20.5)).toMatchObject({ best: [], isAll: true });
  });

  it('aren’t looked for any more once that changes nothing', async () => {
    const ask = vi.fn((_: Site, on: string) => longer(on, 2)), { site: to, taken, best, isAll } = await easedAt(LINE, ONS, asks(ask), (s) => long(s) <= 20);
    expect([longs(to), taken.length, best, isAll]).toEqual([[8, 6, 6], 1, [same('station-2', 0.5), same('station-3', 0.5)], false]);
    expect(ask).toHaveBeenCalledTimes(5);
  });

  it('are found at the other places if one fails, or has nobody who can do anything', async () => {
    const ask = (_: Site, on: string) => (on === 'station-1' ? new Error('Out of memory') : on === 'station-2' ? null : longer(on, 1));
    const { site: to, best, isAll, wrong } = await easedAt(LINE, ONS, asks(ask), () => true);
    expect([longs(to), best, isAll, wrong!.message]).toEqual([[6, 6, 7], [], false, 'Out of memory']);
  });

  it('leave the stage as it is where nothing is better', async () => {
    const its = await easedAt(LINE, ONS, asks((_, on) => same(on, 0.8)), () => true);
    expect(its).toEqual({ site: LINE, taken: [], best: ONS.map((on) => same(on, 0.8)), isAll: false });
  });
});
