/** Stages as files: read as one of the user's own or told what is wrong, and saved so that the same comes back. */
import { memory } from '../../../support/scene-store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialState } from '@/app/bootstrap/initial-state';
import type { Catalog, CatalogRobot } from '@/app/library/catalog';
import * as list from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import { loadMine } from '@/app/library/storage';
import { fileNamed, readStage, stageFile, stageIn, textIn } from '@/app/site/file/stage';
import { packed } from '@/app/site/link/text';
import { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import type { RobotBuild } from '@/core/build/recipe';
import type { SiteFile } from '@/core/site/file/write';
import { READY, siteOf } from '@/core/site/ready/all';
import type { Placement } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const robot = (id: string, title: string): CatalogRobot => ({ id, title, maker: '', dof: 6, description: '', xml: '', files: [], chain: null, license: { spdx: null, file: null, source: '' } });
const LIST = { robots: [robot('armor-husky', 'Clearpath Husky'), robot('ur5e', 'Universal Robots UR5e'), ...READY.flatMap((r) => [...(r.robots ?? []), ...(r.seconds ?? [])]).flatMap(({ entry }) => (entry?.startsWith('cad:') ? [robot(entry.slice(4), entry)] : []))] } as Catalog;
const file = (its: unknown, name = 'mine.json'): File => new File([typeof its === 'string' ? its : JSON.stringify(its)], name);
const ask = async (its: SiteFile | string, name = 'mine.json') => stageIn(typeof its === 'string' ? its : JSON.stringify(its), name, LIST);
const wrong = async (its: SiteFile | string) => (await ask(its)).wrong;

beforeEach(() => {
  memory.clear();
  vi.stubGlobal('location', { search: '' });
  vi.spyOn(list, 'catalog').mockReturnValue(LIST);
});

describe('a stage in a file', () => {
  it('is what somebody has written down, called after its file where it has no name', async () => {
    const belt = { 'belt-1': { place: [1, 2, 90], speed: 1 } } as const, packing = READY.find((r) => r.id === 'packing')!, its = packing.items.find((i) => i.kind === 'belt')!.id;
    const [one, two, three] = await Promise.all([ask({ things: belt }), ask({ name: 'Hall', things: belt }), ask({ stage: 'packing', things: { [its]: { speed: 1 } } }, 'fast.JSON')]);
    expect([one, two, three].flatMap((r) => r.wrong ?? [])).toEqual([]);
    expect([one.it!.name, two.it!.name, three.it!.name]).toEqual(['mine', 'Hall', 'fast']);
    expect(one.it!.items).toEqual([{ id: 'belt-1', kind: 'belt', at: { x: 1, y: 2, yaw: Math.PI / 2 }, set: { speed: 1 } }]);
    expect([three.it!.items.length, three.it!.items.find((i) => i.id === its)!.set.speed, three.it!.robots!.map((r) => r.entry)]).toEqual([packing.items.length, 1, ['cad:armor-kuka-kr16']]);
  });

  it('may have names in it that things had before', async () => {
    expect((await ask({ things: { 'carline-1': { place: [0, 0], car: 'roof' } } })).it!.items).toEqual([expect.objectContaining({ id: 'station-1', kind: 'station', set: { first: 'roof' } })]);
  });

  it('can start from a link', async () => {
    const link = `https://studio.example/#stage=${await packed({ ...site(item('belt-1')), name: 'Sent' })}`;
    expect((await ask({ stage: link, things: { 'belt-1': { speed: 1 } } })).it!.items[0].set).toEqual({ speed: 1 });
    expect(await wrong({ stage: 'https://studio.example/#stage=1abc' })).toEqual(['The link that it starts from is incomplete.']);
  });

  it('can’t start from another file, which a page can’t read', async () => {
    expect(await wrong({ stage: 'line.json' })).toEqual(['It starts from “line.json”, another file. In the studio one can start from a ready-made stage or a link.']);
  });

  it('is told all that is wrong with it, robots and things alike', async () => {
    expect(await wrong('{ "things": ')).toEqual([expect.stringMatching(/^mine\.json can’t be read as JSON: .+\.$/)]);
    expect(await wrong({ things: { 'belt-1': { place: [0, 0], speed: 99 } }, robots: { main: { robot: 'ur55', place: [0, 0] } } })).toEqual([expect.stringMatching(/^belt-1: speed goes from .+, not 99\.$/), expect.stringMatching(/^main: the library has no robot “ur55”\. It has .*ur5e/)]);
    expect(await wrong({ name: 'Nothing' })).toEqual(['There is nothing in it that stands on a stage.']);
    expect(await wrong({ products: { suv: { like: 'car', size: [4.4, 1.9, 1.6] } }, builds: 'suv' })).toEqual(['It has only what a line builds. Click a place of a line on the stage, and open it there.']);
  });

  it('says that the list of robots is missing where it is', async () => {
    const { wrong: all } = await stageIn(JSON.stringify({ robots: { main: { robot: 'ur5e', place: [0, 0] } } }), 'x.json', null);
    expect(all).toEqual(['main: the library has no robot “ur5e”. The list of robots didn’t load: check your connection, then press Refresh there.']);
  });
});

describe('a file from the disk', () => {
  const store = () => new Store<StudioState>({ ...initialState(LIST), library: buildEntries(LIST, []) });
  const builder: SiteFile = { robots: { main: { robot: 'build=armor-husky.ur5e.suction&name=Picker', place: [1, 1] } } };

  it('is one of the user’s, and so are the robots in it that were built from parts, once', async () => {
    const all = store(), one = await readStage(all, file(builder)), two = await readStage(all, file(builder));
    expect([one, two].map(({ it: its }) => its!.robots![0].entry)).toEqual([loadMine()[0].id, loadMine()[0].id]);
    expect([loadMine().length, all.state.library[0].title, one.it!.id === two.it!.id]).toEqual([1, 'Picker', false]);
  });

  it('is left alone when it is no stage, or can’t be read at all', async () => {
    const all = store(), { library } = all.state;
    expect((await readStage(all, file('[]'))).wrong).toEqual(['A stage is written down as { "things": { … }, "robots": { … } }.']);
    expect((await readStage(all, Object.assign(file(builder), { text: () => Promise.reject(new Error('gone')) }))).wrong).toEqual(['The browser can’t read it. Choose it once more.']);
    expect((await textIn({ size: 6e6 } as File, () => ({ it: 1 }))).wrong).toEqual(['It is larger than any stage can be.']);
    expect(all.state.library).toBe(library);
  });
});

describe('a stage that is saved as a file', () => {
  it.each(READY.filter((r) => r.items.length).map((r) => [r.id, r] as const))('comes back as it was: %s', async (id, ready) => {
    const was = siteOf(ready, 'x'), { name, text, without } = stageFile(was, buildEntries(LIST, [])), { it: now } = await stageIn(text, name, LIST);
    const placed = ({ robots = [] }: { robots?: readonly Placement[] }) => robots.filter((r) => r.entry).map(({ key, entry, at, set }) => ({ key, entry, at, on: set?.on, from: set?.from, tool: set?.tool }));
    expect([now!.name, now!.items, placed(now!), without]).toEqual([was.name, was.items, placed(was), []]);
    expect(name).toBe(fileNamed(was.name));
    expect(id).toBeTruthy();
  });

  it('has robots that were built from parts by the address of the builder, and says which it can’t have', () => {
    const own = [{ id: 'mine:a', title: 'Picker', build: { base: 'armor-husky', arm: 'ur5e', tool: 'suction', at: { x: 0, y: 0, yaw: 0 }, load: 0 } satisfies RobotBuild }], entries = buildEntries(LIST, own), edited = { ...entries.find((e) => e.id === 'preset:scara')!, id: 'mine:b', title: 'My arm', group: 'mine' as const };
    const { text, without } = stageFile({ ...site(item('belt-1')), robots: ['mine:a', 'mine:b'].map((entry, i) => ({ key: i ? 'r2' : 'main', entry, at: { x: i, y: 0, yaw: 0 } })) }, [...entries, edited]);
    expect(Object.values((JSON.parse(text) as SiteFile).robots!).map((r) => r!.robot)).toEqual(['build=armor-husky.ur5e.suction.0.0.0.0&name=Picker']);
    expect(without).toEqual(['My arm']);
  });

  it('is called after the stage, in letters of any language', () => {
    expect(['Car plant 2', ' Halle “Süd” ', 'Çelik hattı', '工厂', '--', ''].map(fileNamed)).toEqual(['car-plant-2.json', 'halle-süd.json', 'çelik-hattı.json', '工厂.json', 'stage.json', 'stage.json']);
  });
});
