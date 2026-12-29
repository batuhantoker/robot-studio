/** What the panels have tried out, on the real stage without a page: what goes to the workers, and what is done with their answers. */
import { deskOf } from '../../../support/site/desk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import type { Able } from '@/app/site/compare/tried';
import { Trials } from '@/app/site/compare/trials';
import { fittedTool, wear } from '@/app/robots/tools/fitted';
import type { LibraryEntry } from '@/app/state/types';
import type { Settings } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { item } from '../../../support/site/made';

const catalog = { robots: ['armor-ur10e', 'armor-kuka-kr16'].map((id) => ({ id, title: id, files: [], license: {} })) } as unknown as Catalog;
const MINE: LibraryEntry = { id: 'mine:1', title: 'Mine', group: 'mine', build: { base: 'armor-husky', arm: 'armor-ur10e', tool: 'suction' } } as unknown as LibraryEntry;
const OTHER = { ...MINE, id: 'mine:2', build: { ...MINE.build, arm: 'armor-kuka-kr16' } } as LibraryEntry;
const JOB = { from: 'belt-1', to: 'belt-2', stand: 0.6 }, THERE = { at: { x: 1.2, y: -0.5, yaw: Math.PI }, stand: 0.3 };
const able = (arm: string): Able => ({ arm, title: arm, place: THERE, rate: 100, works: 0.4, verdict: '', parts: [], cost: { low: 1, high: 2, estimate: false, unpriced: 0 } });
const settled = () => new Promise((r) => setTimeout(r));

function begun(entry = 'cad:armor-ur10e', set: Settings = JOB) {
  const { store, site } = deskOf([...feed(8), ...away(2, 0.6, 0.5), item('carline-1', 0, 9)]), answers: ((gives: unknown) => void)[] = [], stop = vi.fn();
  const ask = vi.fn((..._: unknown[]) => new Promise((done) => void answers.push(done)));
  store.set({ library: [...buildEntries(catalog, []), MINE, OTHER], scene: [{ key: 'main', entryId: entry, base: { x: 0, y: 0, yaw: 0 }, parked: null, set }] });
  const trials = new Trials(store, site, () => catalog, false, () => ({ ask, stop }) as never), changed = vi.fn();
  trials.onChange(changed);
  return { store, site, trials, ask, stop, changed, says: async (gives: unknown) => { answers.shift()!(gives); await settled(); } };
}
const robotOf = ({ store }: Pick<ReturnType<typeof begun>, 'store'>) => store.state.site.robots![0];
beforeEach(() => (wear('armor-ur10e', 'vacuum_pad'), wear('armor-kuka-kr16', null)));

it('is offered for a job that parts are brought to or taken from, and not yet for one at a line of cars', () => {
  expect(begun().trials.can('main')).toBe(true);
  expect(begun(undefined, { on: 'carline-1' }).trials.can('main')).toBe(false);
});

describe('a comparison of arms', () => {
  it('goes out with what the arm wears, and with robots that only this browser has', () => {
    const { trials, ask } = begun();
    expect([trials.can('main'), trials.can('r2'), trials.armAt('main')]).toEqual([true, false, 'armor-ur10e']);
    trials.compare('main');
    expect(ask.mock.calls[0]).toMatchObject(['job', { key: 'main', tool: 'vacuum_pad', site: { robots: [{ entry: 'cad:armor-ur10e', set: { ...JOB, tool: 'vacuum_pad' } }] } }, { robots: catalog.robots, own: [] }]);
  });

  it('begins with the arm that is there, also with one in a robot built from parts, which is another robot than that arm alone', async () => {
    for (const [entry, first, there] of [['cad:armor-ur10e', 'armor-ur10e', 'armor-ur10e'], ['cad:armor-kuka-kr16', 'armor-kuka-kr16', 'armor-kuka-kr16'], ['mine:1', 'armor-ur10e', null], ['mine:2', 'armor-kuka-kr16', null]] as const) {
      const { trials, ask, says } = begun(entry), own = entry.startsWith('mine') ? [expect.objectContaining({ id: entry })] : [];
      trials.compare('main');
      expect(ask.mock.calls[0]).toMatchObject(['job', { site: { robots: [{ entry: expect.stringContaining(entry) }] } }, { own }]);
      if (own.length) expect(ask.mock.calls[0][1]).toMatchObject({ tool: 'suction' });
      await says({ needs: [{}], out: {} });
      const [what, of] = ask.mock.calls[1] as [string, { arm: string }];
      expect([what, of.arm, trials.armAt('main')]).toEqual(['arm', first, there]);
    }
  });

  it('is told apart from the stage as it is now', () => {
    const { trials, site, changed } = begun();
    trials.compare('main');
    changed.mockClear();
    wear('armor-kuka-kr16', 'vacuum_pad');
    site.change({ ...site.plant.layout.site, robots: [{ key: 'main', entry: 'cad:armor-kuka-kr16', at: { x: 1, y: 1, yaw: 1 }, set: { ...JOB, stand: 0 } }] });
    // Another arm at another place still has the same job.
    expect([trials.stale, changed.mock.calls.length > 0]).toEqual([false, true]);
    site.edit('belt-2', { set: { height: 0.9 } });
    expect(trials.stale).toBe(true);
    site.undo();
    expect(trials.stale).toBe(false);
    // With another tool in its hand it is another comparison.
    wear('armor-kuka-kr16', 'magnet');
    expect(trials.stale).toBe(true);
  });

  it('is over once the robot has gone, or another stage is open', () => {
    const [gone, other] = [begun(), begun()];
    gone.trials.compare('main');
    gone.store.set({ scene: [] });
    other.trials.compare('main');
    other.site.open({ ...other.store.state.site, id: 'other' });
    expect([gone.trials.comparison.now, other.trials.comparison.now]).toEqual([null, null]);
  });

  it('puts an arm where it did best, with the tool it had then, and can be undone', () => {
    const its = begun(), { trials, site } = its;
    trials.compare('main');
    expect(trials.isThere(able('armor-ur10e'))).toBe(false);
    trials.put(able('armor-kuka-kr16'));
    expect(robotOf(its)).toEqual({ key: 'main', entry: 'cad:armor-kuka-kr16', at: THERE.at, set: { ...JOB, tool: 'vacuum_pad', stand: 0.3 } });
    // Those like it elsewhere keep what they wear.
    expect([fittedTool('armor-kuka-kr16'), trials.armAt('main'), trials.isThere(able('armor-kuka-kr16')), trials.isThere(able('armor-ur10e'))]).toEqual([null, 'armor-kuka-kr16', true, false]);
    expect(trials.stale).toBe(false);
    site.undo();
    expect(robotOf(its)).toEqual({ key: 'main', entry: 'cad:armor-ur10e', at: { x: 0, y: 0, yaw: 0 }, set: JOB });
  });
});

describe('the best place for a robot', () => {
  it('is where it is put, unless it stands there or there is none', async () => {
    const its = begun(), { trials, says, ask } = its, first = trials.place('main');
    expect([trials.looking, ask.mock.calls[0][0]]).toEqual(['main', 'place']);
    await says(THERE);
    expect([await first, trials.looking, robotOf(its)]).toMatchObject([{ moved: true }, null, { at: THERE.at, set: { ...JOB, stand: 0.3 } }]);
    const again = trials.place('main');
    await says(THERE);
    expect(await again).toEqual({ says: 'It stands at its best place already.', moved: false });
    const none = trials.place('main');
    await says('Can’t reach Belt and Belt 2 from one place');
    expect(await none).toEqual({ says: 'Found no place for it: can’t reach Belt and Belt 2 from one place.', moved: false });
  });

  it('is not taken once the stage has changed, or another arm has the job', async () => {
    for (const change of [(its: ReturnType<typeof begun>) => its.site.edit('belt-2', { set: { height: 0.9 } }), (its: ReturnType<typeof begun>) => its.site.change({ ...its.store.state.site, robots: [{ ...robotOf(its), entry: 'cad:armor-kuka-kr16' }] })]) {
      wear('armor-kuka-kr16', 'vacuum_pad');
      const its = begun(), asked = its.trials.place('main');
      change(its);
      await its.says(THERE);
      expect(await asked).toEqual({ says: 'The stage has changed meanwhile, so it stays where it is.', moved: false });
      expect(robotOf(its).at).toMatchObject({ x: 0, y: 0 });
    }
  });
});
