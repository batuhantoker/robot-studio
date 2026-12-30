/** A real robot with six cups at a line for cars, in the real studio: each cup follows the panel it is at, and stands out like the rest once it is at none. */
import { stageFromLibrary } from '../../../support/built';
import { describe, expect, it, vi } from 'vitest';
import type { Fitter } from '@/core/site/robots/line/fit/fitter';
import { pack } from '../../../support/pack';
import { chain, item, site } from '../../../support/site/made';

const LINE = chain({ x: -9, y: 0, yaw: 0 }, ['linestart-1', { what: 'welded' }], ['station-1', {}], ['lineend-1', {}]), X = LINE.find((i) => i.id === 'station-1')!.at.x, YAW = -Math.PI / 2;
const ROBOT = { key: 'main', entry: 'cad:armor-abb-irb6640', at: { x: X + 2, y: 2.2, yaw: YAW }, set: { tool: 'panel_gripper', stand: 0.4, from: 'hangers-1', on: 'station-1' } };

async function plant() {
  const all = await stageFromLibrary('armor-abb-irb6640'), { studio, store, settle, play } = all, grip = () => studio.session?.rigs.find((r) => r?.kind === 'panel_gripper')?.grip;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  studio.site.open({ ...site(...LINE, item('hangers-1', X - 0.2, 4, YAW, { brings: 'left' })), robots: [ROBOT] });
  while (!grip()) await new Promise((done) => setImmediate(done));
  await settle();
  const { team } = studio.site.plant, follows = vi.spyOn(grip()!, 'follows'), worker = () => team.worker('main') as Fitter;
  const until = (is: () => boolean, most = 60) => { for (let i = 0; i < 64 * most && !is(); i++) play(1); };
  return { team, follows, worker, until, play };
}

describe.skipIf(!pack)('the cups of a robot that puts panels on', () => {
  it('follow the panel it takes and carries, each as deep as the sheet has it, and stand out alike at none', async () => {
    const { team, follows, worker, until, play } = await plant();
    until(() => !!worker()?.held);
    const deep = follows.mock.lastCall![0]!;
    expect([deep.length, Math.max(...deep) - Math.min(...deep) > 0.0005, deep]).toEqual([6, true, worker().cups]);
    until(() => !worker().held, 40);
    // It draws back from the panel, which each of them stays at for as long as it can.
    play(30);
    expect(Math.min(...follows.mock.lastCall![0]!)).toBeGreaterThan(Math.min(...deep));
    team.dismiss('main');
    play(1);
    expect(follows).toHaveBeenLastCalledWith(undefined);
  });
});
