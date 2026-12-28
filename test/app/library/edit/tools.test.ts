/** Arms of the library on a stage, each with the tool of its place. */
import { openStudio } from '../../../support/studio';
import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { fitTool } from '@/app/library/edit/tools';
import { buildEntries } from '@/app/library/entries';
import { fittedTool } from '@/app/robots/tools/fitted';
import { sceneControls } from '@/app/stage/controls';
import type { Placement } from '@/core/site/types';
import { fetchFromPack, pack, robots } from '../../../support/pack';
import { item, site } from '../../../support/site/made';

const ARM = 'armor-ur5e';

describe.skipIf(!pack)('two arms of one kind', () => {
  /** One that sands and one that scans, on both sides of a part. */
  async function two() {
    fetchFromPack();
    const all = await openStudio('planar_3r'), { studio, store } = all, controls = sceneControls(studio);
    vi.stubGlobal('history', { replaceState() {} });
    store.set({ library: buildEntries({ robots } as Catalog, []) });
    const there = (key: string, tool: string, x: number, yaw: number): Placement => ({ key, entry: `cad:${ARM}`, at: { x, y: 0, yaw }, set: { tool, on: 'holder-1', stand: 0.6 } });
    studio.site.open({ ...site(item('holder-1', 0, 0)), robots: [there('main', 'sander', 0.9, Math.PI), there('r2', 'scanner', -0.9, 0)] });
    const session = (key: string) => (key === studio.viewport.activeKey ? studio.session : studio.crew.session(key));
    /** What they wear, once they do. */
    const wearing = async (...tools: (string | null)[]) => vi.waitFor(async () => {
      await new Promise((done) => setImmediate(done));
      expect(['main', 'r2'].map((key) => session(key)?.fitted)).toEqual(tools);
    }, { timeout: 30000, interval: 1 });
    await wearing('sander', 'scanner');
    return { ...all, controls, session, wearing };
  }

  it('wear different tools, which come and go with a step of their own, and none of it stays with their kind', async () => {
    const { studio, controls, session, wearing } = await two(), { site: desk } = studio, sands = session('main');
    expect(['main', 'r2'].map((key) => controls.skill(key))).toEqual([{ does: 'covers', stands: true, tool: 'sander' }, { does: 'covers', stands: true, tool: 'scanner' }]);
    controls.equip('r2', 'spray_gun');
    await wearing('sander', 'spray_gun');
    controls.equip('r2', null);
    await wearing('sander', null);
    desk.undo();
    await wearing('sander', 'spray_gun');
    desk.undo();
    await wearing('sander', 'scanner');
    expect([session('main') === sands, fittedTool(ARM)]).toEqual([true, null]);
  });

  it('are as they were after one takes over from the other, and the one in control can be given another under Build', async () => {
    const { studio, store, settle, session, wearing } = await two(), [sands, scans] = ['main', 'r2'].map(session);
    studio.take('r2');
    await settle();
    expect([session('main') === sands, session('r2') === scans, store.state.activeKey]).toEqual([true, true, 'r2']);
    fitTool(store, 'spray_gun');
    await wearing('sander', 'spray_gun');
    expect([session('main') === sands, fittedTool(ARM), store.state.site.robots!.map((r) => r.set!.tool)]).toEqual([true, null, ['sander', 'spray_gun']]);
    studio.site.undo();
    await wearing('sander', 'scanner');
  });
});
