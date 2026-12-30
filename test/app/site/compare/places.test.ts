/** Better places for robots, on the real stage without a page: what goes to the workers, and what is done with their answers. */
import { deskOf } from '../../../support/site/desk';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import { wear } from '@/app/robots/tools/fitted';
import { Places } from '@/app/site/compare/places';
import type { SceneRobot } from '@/app/state/types';
import type { Gets } from '@/core/site/robots/gets';
import type { Found } from '@/core/site/robots/spot/line/station';
import type { Settings } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { chain } from '../../../support/site/made';

const catalog = { robots: ['armor-ur10e', 'armor-kuka-kr16'].map((id) => ({ id, title: id, files: [], license: {} })) } as unknown as Catalog;
const JOB = { from: 'belt-1', to: 'belt-2', stand: 0.6 }, THERE = { at: { x: 1.2, y: -0.5, yaw: Math.PI }, stand: 0.3 };
const settled = () => new Promise((r) => setTimeout(r));

/** A stage with a line, where these robots have these jobs. */
function begun(...jobs: Settings[]) {
  const { store, site } = deskOf([...feed(8), ...away(2, 0.6, 0.5), ...chain({ x: -10, y: 9, yaw: 0 }, ['station-1'], ['station-2'], ['station-3'], ['lineend-1'])]), answers: { done(gives: unknown): void; fail(e: Error): void }[] = [], tell = vi.fn();
  const ask = vi.fn((..._: unknown[]) => new Promise((done, fail) => void answers.push({ done, fail })));
  const scene = jobs.map((set, i): SceneRobot => ({ key: i ? `r${i + 1}` : 'main', entryId: 'cad:armor-ur10e', base: { x: 4 * i, y: 0, yaw: 0 }, parked: null, set }));
  store.set({ library: buildEntries(catalog, []), scene });
  const places = new Places(store, site, () => catalog, () => ({ ask }) as never, tell), gets = vi.spyOn(site.plant.team, 'gets').mockReturnValue([]);
  const answer = async (gives: unknown) => { const { done, fail } = answers.shift()!; if (gives instanceof Error) fail(gives); else done(gives); await settled(); };
  return { store, site, places, ask, tell, gets, answer, robot: (i = 0) => store.state.site.robots![i], long: (id: string) => site.plant.layout.items.get(id)!.it.set.length };
}
const share = (is: number): Gets[] => [{ does: 'weld', share: is, of: 80 }], better = (on: string, set: Settings = { length: 7 }, gets = 1): Found => ({ on, set, robots: {}, had: 0.8, gets }), same = (on: string, had = 0.8): Found => ({ on, set: {}, robots: {}, had, gets: had });
beforeEach(() => (wear('armor-ur10e', 'vacuum_pad'), wear('armor-kuka-kr16', null)));

describe('the best place for a robot', () => {
  it('is where it is put, unless it stands there or there is none', async () => {
    const { places, answer, ask, robot } = begun(JOB), first = places.place('main');
    expect([places.looking, places.isFor('main'), ask.mock.calls[0][0]]).toEqual([{ at: ['main'], through: 0 }, true, 'place']);
    await answer(THERE);
    expect([await first, places.looking, places.isFor('main'), robot()]).toMatchObject([{ moved: ['main'] }, null, false, { at: THERE.at, set: { ...JOB, stand: 0.3 } }]);
    const again = places.place('main');
    await answer(THERE);
    expect(await again).toEqual({ says: 'It stands at its best place already.', moved: [] });
    const none = places.place('main');
    await answer('Can’t reach Belt and Belt 2 from one place');
    expect(await none).toEqual({ says: 'Found no place for it: can’t reach Belt and Belt 2 from one place.', moved: [] });
    const wrong = places.place('main');
    await answer(new Error('Out of memory'));
    expect(await wrong).toEqual({ says: 'That didn’t work out: Out of memory.', moved: [] });
  });

  it('is looked for as long as is told', async () => {
    const { places, ask, tell, answer } = begun(JOB), asked = places.place('main');
    tell.mockClear();
    (ask.mock.calls[0][4] as (share: number) => void)(0.25);
    expect([places.looking, tell.mock.calls.length]).toEqual([{ at: ['main'], through: 0, share: 0.25 }, 1]);
    await answer(THERE);
    await asked;
  });

  it('is not taken once the stage has changed, or another arm has the job', async () => {
    for (const change of [(its: ReturnType<typeof begun>) => its.site.edit('belt-2', { set: { height: 0.9 } }), (its: ReturnType<typeof begun>) => its.site.change({ ...its.store.state.site, robots: [{ ...its.robot(), entry: 'cad:armor-kuka-kr16' }] })]) {
      wear('armor-kuka-kr16', 'vacuum_pad');
      const its = begun(JOB), asked = its.places.place('main');
      change(its);
      await its.answer(THERE);
      expect(await asked).toEqual({ says: 'The stage has changed meanwhile, so it stays where it is.', moved: [] });
      expect(its.robot().at).toMatchObject({ x: 0, y: 0 });
    }
  });

  it('is looked for together with all who work at the same place of a line', async () => {
    const { places, ask, answer } = begun({ on: 'station-2' }, { on: 'station-2' }, JOB), asked = places.place('main');
    expect([ask.mock.calls.length, ask.mock.calls[0]]).toEqual([1, ['line', { site: expect.objectContaining({ robots: expect.arrayContaining([expect.objectContaining({ set: { on: 'station-2', tool: 'vacuum_pad' } })]) }), on: 'station-2' }, expect.anything()]]);
    expect(['main', 'r2', 'r3'].map((key) => places.isFor(key))).toEqual([true, true, false]);
    await answer(better('station-2'));
    expect(await asked).toEqual({ says: 'All of a car gets done on Station 2 now. Station 2 is 1 m longer.', moved: ['station-2'] });
  });
});

describe('places for robots that don’t get to everything', () => {
  const TWO: Settings[] = [JOB, JOB, { from: 'belt-1', on: 'station-2' }, { on: 'holder-1' }], OTHER = { at: { x: 5, y: 0.5, yaw: 0 }, stand: 0 };

  it('are looked for together, for all that bring things', () => {
    const { places } = begun(...TWO, {});
    expect([places.alongWith('r2', ['main', 'r2', 'r3', 'r4', 'r5']), places.alongWith('r3', ['main', 'r3']), places.alongWith('r4', ['main', 'r4'])]).toEqual([['main', 'r2'], [], []]);
  });

  it('are taken in one step that can be undone', async () => {
    const { places, site, store, ask, answer, tell, robot } = begun(...TWO), was = store.state.site, asked = places.free('main', 'r2');
    expect([ask.mock.calls[0].slice(0, 2), places.looking]).toEqual([['places', { site: expect.objectContaining({ id: was.id }), keys: ['main', 'r2'], others: [] }], { at: ['main', 'r2'], through: 0, share: 0 }]);
    tell.mockClear();
    (ask.mock.calls[0][4] as (share: number) => void)(0.4);
    expect([places.looking, places.isFor('r2'), places.isFor('r3'), tell.mock.calls.length]).toEqual([{ at: ['main', 'r2'], through: 0, share: 0.4 }, true, false, 1]);
    await answer({ main: THERE, r2: OTHER });
    expect([await asked, places.looking]).toEqual([{ says: '2 robots get to everything from their new places.', moved: ['main', 'r2'] }, null]);
    expect([robot(), robot(1), robot(2)]).toMatchObject([{ at: THERE.at, set: { ...JOB, stand: 0.3 } }, { at: OTHER.at, set: { ...JOB, stand: 0 } }, was.robots![2]]);
    site.undo();
    expect(store.state.site.robots).toEqual(was.robots);
  });

  it('are taken too for others that would get stuck later, unless one that stays has been moved meanwhile', async () => {
    for (const [dragged, says] of [['r2', 'The stage has changed meanwhile, so everyone stays where they are.'], ['r3', '2 robots get to everything from their new places.']]) {
      const { places, site, store, ask, answer, robot } = begun(JOB, JOB, JOB, { on: 'holder-1' }), asked = places.free('main'), at = { x: 9, y: 9, yaw: 0 };
      expect(ask.mock.calls[0][1]).toMatchObject({ keys: ['main'], others: ['r2', 'r3'] });
      site.change({ ...store.state.site, robots: store.state.site.robots!.map((r) => (r.key === dragged ? { ...r, at } : r)) });
      await answer({ main: THERE, r3: OTHER });
      expect((await asked).says).toBe(says);
      expect([robot().at, robot(1).at, robot(2).at]).toMatchObject(dragged === 'r2' ? [{ x: 0 }, at, { x: 8 }] : [THERE.at, { x: 4 }, OTHER.at]);
    }
  });

  it('are taken for those that have one, and it is said of the others why they have none', async () => {
    const { places, site, store, answer, robot } = begun(...TWO), was = store.state.site, asked = places.free('main', 'r2');
    await answer({ main: 'Can’t reach Belt', r2: OTHER });
    expect([await asked, robot(), robot(1).at]).toEqual([{ says: 'armor-ur10e (2) gets to everything from its new place. Found no place for armor-ur10e: can’t reach Belt.', moved: ['r2'] }, was.robots![0], OTHER.at]);
    const change = vi.spyOn(site, 'change'), none = places.free('main');
    await answer({ main: 'Can’t reach Belt' });
    expect([await none, change.mock.calls]).toEqual([{ says: 'Found no place for armor-ur10e: can’t reach Belt.', moved: [] }, []]);
  });

  it('are left once the stage has changed or an arm is another one, or if it can’t be worked out', async () => {
    wear('armor-kuka-kr16', 'vacuum_pad');
    // Another arm goes to the end of the list, where this one is already.
    const { places, site, store, answer } = begun(JOB, JOB);
    for (const change of [() => site.edit('belt-2', { set: { height: 0.9 } }), () => site.change({ ...store.state.site, robots: store.state.site.robots!.map((r) => (r.key === 'r2' ? { ...r, entry: 'cad:armor-kuka-kr16' } : r)) })]) {
      const asked = places.free('main', 'r2');
      change();
      const now = store.state.site;
      await answer({ main: THERE, r2: OTHER });
      expect([await asked, store.state.site]).toEqual([{ says: 'The stage has changed meanwhile, so everyone stays where they are.', moved: [] }, now]);
    }
    const wrong = places.free('main');
    await answer(new Error('Out of memory'));
    expect([await wrong, places.looking]).toEqual([{ says: 'That didn’t work out: Out of memory.', moved: [] }, null]);
  });
});

describe('places of a line where robots leave something out', () => {
  const LINE = [{ on: 'station-1' }, { on: 'station-2' }, { on: 'station-2' }, JOB];

  it('are worth a look where robots work, unless all gets done there', () => {
    const { places, gets } = begun(...LINE);
    expect(places.worth).toEqual(['station-1', 'station-2']);
    gets.mockImplementation((on) => share(on === 'station-1' ? 1 : 0.9));
    expect(places.worth).toEqual(['station-2']);
  });

  it('get better all at once, in one step that can be undone', async () => {
    const { places, site, store, answer, tell, long } = begun(...LINE), was = store.state.site, asked = places.ease(...places.worth);
    expect(places.looking).toEqual({ at: ['station-1', 'station-2'], through: 0 });
    tell.mockClear();
    await answer(better('station-1'));
    expect([places.looking, tell.mock.calls.length, store.state.site]).toEqual([{ at: ['station-1', 'station-2'], through: 1 }, 1, was]);
    await answer(better('station-2', { stops: '2', apart: 2 }, 0.9));
    expect(await asked).toEqual({ says: 'More of a car gets done on Station and Station 2 now. Each one stops twice on Station 2 and Station is 1 m longer.', moved: ['station-1', 'station-2'] });
    expect([places.looking, long('station-1')]).toEqual([null, 7]);
    site.undo();
    expect(store.state.site.items).toEqual(was.items);
  });

  it('stay as they are if nothing better is found, and aren’t looked at again until the stage changes', async () => {
    const { places, site, store, answer } = begun(...LINE), was = store.state.site, asked = places.ease(...places.worth);
    await answer(same('station-1'));
    await answer(same('station-2'));
    expect([await asked, store.state.site, places.worth]).toEqual([{ says: 'Found no better places for them.', moved: [] }, was, []]);
    site.edit('belt-2', { set: { height: 0.9 } });
    expect(places.worth).toEqual(['station-1', 'station-2']);
    const some = places.ease(...places.worth);
    await answer(same('station-1'));
    await answer(better('station-2', { length: 7 }, 0.9));
    await some;
    // The one that got better may get better still.
    expect(places.worth).toEqual(['station-2']);
  });

  it('aren’t looked for at all where everything gets done', async () => {
    const { places, ask, gets } = begun(...LINE);
    gets.mockReturnValue(share(1));
    expect([await places.ease('station-1', 'station-2'), ask.mock.calls.length]).toEqual([{ says: 'All of a car gets done on Station and Station 2 already.', moved: [] }, 0]);
  });

  it('stay as they are once the stage has changed, or if it can’t be worked out', async () => {
    const { places, site, store, answer } = begun(...LINE), asked = places.ease('station-1');
    site.edit('belt-2', { set: { height: 0.9 } });
    const now = store.state.site;
    await answer(better('station-1'));
    expect([await asked, store.state.site]).toEqual([{ says: 'The stage has changed meanwhile, so everyone stays where they are.', moved: [] }, now]);
    const wrong = places.ease('station-1');
    await answer(new Error('Out of memory'));
    expect([await wrong, store.state.site, places.worth]).toEqual([{ says: 'That didn’t work out: Out of memory.', moved: [] }, now, ['station-1', 'station-2']]);
  });

  it('keep what would bring another problem to the stage', async () => {
    const { places, site, answer, long } = begun(...LINE), { site: now, items } = site.plant.layout, end = Math.max(...items.get('lineend-1')!.solids.map((s) => s.at.x + s.size[0] / 2));
    // The line may not end in the wall behind it.
    site.change({ ...now, items: [...now.items, { id: 'hall-1', kind: 'hall', at: { x: end + 1 - 30, y: 0, yaw: 0 }, set: { length: 60, width: 30 } }] });
    const asked = places.ease('station-1');
    await answer(better('station-1', { length: 7 }));
    expect([await asked, long('station-1')]).toEqual([{ says: 'Found no better places for them.', moved: [] }, 6]);
  });
});
