/** What the library makes of the robot that is picked. */
import fs from 'node:fs';
import { expect, it, vi } from 'vitest';
import { libraryActions } from '@/app/library/edit/actions';
import { buildEntries } from '@/app/library/entries';
import { loadMine } from '@/app/library/storage';
import { sessionFromSpec } from '@/app/robots/load/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import type { RobotBuild } from '@/core/build/recipe';
import { parseRobot } from '@/core/robot/schema/parse';

vi.mock('@/app/library/catalog', async (original) => ({ ...(await original<object>()), loadCatalog: async () => null }));

it('takes in a robot another tab has saved, also when one was deleted there', async () => {
  const build: RobotBuild = { base: 'a', arm: 'b', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 }, robot = (id: string) => ({ id, title: id, build });
  let kept = JSON.stringify([robot('one'), robot('two')]);
  vi.stubGlobal('localStorage', { getItem: () => kept, setItem() {} });
  const store = new Store({ library: buildEntries(null, loadMine()) } as unknown as StudioState), mine = () => store.state.library.filter((e) => e.group === 'mine').map((e) => e.id);
  const { refreshCatalog } = libraryActions(store, vi.fn(), () => null), { library } = store.state;
  await refreshCatalog();
  expect(store.state.library).toBe(library);
  kept = JSON.stringify([robot('new'), robot('two')]);
  await refreshCatalog();
  expect(mine()).toEqual(['new', 'two']);
});

it('makes a robot editable once it has loaded, not the one that stands there until then', async () => {
  vi.stubGlobal('localStorage', { setItem() {} });
  const spec = parseRobot(JSON.parse(fs.readFileSync(new URL('../../../../presets/studio/planar_3r.json', import.meta.url), 'utf8')));
  const before: RobotSession = { ...(await sessionFromSpec('planar', 'Planar', spec)), source: 'cad' }, picked: RobotSession = { ...before, id: 'other' };
  const store = new Store({ library: [{ id: 'cad:other', catalogId: 'other', title: 'Other' } as LibraryEntry], activeId: 'cad:other', activeKey: 'main', scene: [], focus: 0 } as unknown as StudioState);
  const said = vi.fn();
  libraryActions(store, said, () => before).makeEditable();
  expect(said).toHaveBeenCalledOnce();
  expect(store.state.library).toHaveLength(1);
  libraryActions(store, said, () => picked).makeEditable();
  expect(said).toHaveBeenCalledOnce();
  expect(store.state.library[0]).toMatchObject({ title: 'Other (editable)', twin: { catalogId: 'other' } });
  before.dispose();
});
