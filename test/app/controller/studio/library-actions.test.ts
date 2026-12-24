/** What the library makes of the robot that is picked. */
import fs from 'node:fs';
import { expect, it, vi } from 'vitest';
import { libraryActions } from '@/app/controller/studio/library-actions';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { Store } from '@/app/state/store';
import type { LibraryEntry, StudioState } from '@/app/state/types';
import { parseRobot } from '@/core/robot/schema/parse';

it('makes a robot editable once it has loaded, not the one that stands there until then', async () => {
  vi.stubGlobal('localStorage', { setItem() {} });
  const spec = parseRobot(JSON.parse(fs.readFileSync(new URL('../../../../presets/studio/planar_3r.json', import.meta.url), 'utf8')));
  const before: RobotSession = { ...(await sessionFromSpec('planar', 'Planar', spec)), source: 'cad' }, picked: RobotSession = { ...before, id: 'other' };
  const store = new Store({ library: [{ id: 'cad:other', catalogId: 'other', title: 'Other' } as LibraryEntry], activeId: 'cad:other', focus: 0 } as unknown as StudioState);
  const said = vi.fn();
  libraryActions(store, said, () => before).makeEditable();
  expect(said).toHaveBeenCalledOnce();
  expect(store.state.library).toHaveLength(1);
  libraryActions(store, said, () => picked).makeEditable();
  expect(said).toHaveBeenCalledOnce();
  expect(store.state.library[0]).toMatchObject({ title: 'Other (editable)', twin: { catalogId: 'other' } });
  before.dispose();
});
