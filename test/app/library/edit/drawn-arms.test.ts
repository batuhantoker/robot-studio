/** The studio's own arms on a stage: each with the tool of its place, which a robot that is changed under Build takes over. */
import { openStudio } from '../../../support/studio';
import { describe, expect, it, vi } from 'vitest';
import { sceneControls } from '@/app/stage/controls';
import { rawOf } from '@/ui/builder/edit';

async function arms(...ids: string[]) {
  const [first, ...others] = ids, all = await openStudio(first, ...others), { studio, store, settle } = all, controls = sceneControls(studio);
  store.set({ mode: 'stage' });
  /** What the robots wear, by the order they stand in. */
  const worn = async () => {
    await vi.waitFor(async () => {
      await vi.advanceTimersByTimeAsync(200);
      expect(store.state.scene.every((r) => !studio.loads(r.key))).toBe(true);
    }, { timeout: 30000, interval: 1 });
    await settle();
    return store.state.scene.map((r) => (r.key === studio.viewport.activeKey ? studio.session : studio.crew.session(r.key))?.spec?.effector);
  };
  const itself = () => store.state.library.find((e) => e.id === store.state.activeId)!;
  return { ...all, controls, worn, itself };
}

describe('an arm of the studio’s own', () => {
  it('is given another tool at its place, which comes and goes with a step, and stays as it is in the library', async () => {
    const { studio, store, controls, worn, itself } = await arms('puma560'), count = store.state.library.length;
    expect([await worn(), controls.skill('main')]).toEqual([['parallel'], { does: 'holds', tool: 'parallel', stands: true }]);
    controls.equip('main', 'scanner');
    expect([await worn(), controls.skill('main')]).toEqual([['scanner'], { does: 'covers', tool: 'scanner', stands: true }]);
    // Build shows it as it stands there.
    expect([store.state.draft!.effector, itself().spec!.effector, store.state.library.length]).toEqual(['scanner', 'parallel', count]);
    controls.equip('main', null);
    expect(await worn()).toEqual(['flange']);
    studio.site.undo();
    expect(await worn()).toEqual(['scanner']);
    studio.site.undo();
    expect(await worn()).toEqual(['parallel']);
  });

  it('can wear another one than its like beside it', async () => {
    const { controls, worn } = await arms('puma560', 'puma560');
    controls.equip('main', 'sander');
    controls.equip('r2', 'spray_gun');
    expect(await worn()).toEqual(['sander', 'spray_gun']);
  });

  it('has the tool of its place itself once it is changed under Build, where it can be given another', async () => {
    const { studio, store, controls, worn, itself } = await arms('puma560'), build = (more: object) => studio.commitDraft({ ...rawOf(store.state.draft!), ...more });
    controls.equip('main', 'scanner');
    await worn();
    build({ name: 'Mine' });
    expect([await worn(), itself().title, itself().spec!.effector, store.state.scene[0].set?.tool]).toEqual([['scanner'], 'Mine', 'scanner', undefined]);
    controls.equip('main', 'sander');
    expect([await worn(), itself().spec!.effector]).toEqual([['sander'], 'scanner']);
    build({ effector: 'spray_gun' });
    expect([await worn(), itself().spec!.effector, store.state.scene[0].set?.tool]).toEqual([['spray_gun'], 'spray_gun', undefined]);
  });
});
