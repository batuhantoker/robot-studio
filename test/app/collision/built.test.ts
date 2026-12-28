/** A robot on a path beside things on the stage that is built. */
import { openStudio } from '../../support/studio';
import { expect, it } from 'vitest';
import { onTheStage } from '@/app/collision/built';
import { stageGuard } from '@/app/collision/playback';
import type { StageCheck } from '@/app/collision/stage';
import type { Mode } from '@/app/state/types';
import { robot, stand } from '../../support/line-robots';
import { item, site } from '../../support/site/made';

/** A wave of all joints right beside a bench. */
async function beside(mode: Mode) {
  const all = await openStudio('iiwa14'), { studio, store, play } = all;
  store.set({ surroundings: { ...store.state.surroundings, environment: 'built', motion: true } });
  studio.viewport.setSurroundings(store.state.surroundings);
  studio.site.open({ ...site(item('bench-1', 0.75, 0, 0, { height: 1.2 }), item('bench-2', 0, 9)), robots: [{ key: 'main', entry: 'preset:iiwa14', at: { x: 0, y: 0, yaw: 0 } }] });
  await all.settle();
  play(1);
  store.set({ mode, playing: true, time: 0, motion: { ...store.state.motion, preset: 'wave-joints', size: 1.6 } });
  let far = 0;
  for (; far < 64 * 20 && !store.state.stopped; far++) play(1);
  const { session, bus: { latest } } = studio, touches = (q: number[]) => onTheStage(studio, studio.check.placed([{ key: 'main', session: session!, q, body: null, running: true }])[0]);
  return { ...all, far, touches, q: latest!.q };
}

it('stops before the first of them, says which, and is not in it', async () => {
  const { store, touches, q, studio } = await beside('motion');
  expect(store.state.stopped).toMatchObject({ robots: ['main'], thing: 'bench-1', contact: { b: 'Workbench' } });
  expect(store.state.playing).toBe(false);
  expect(touches(q)).toEqual([]);
  // Where another setting is shown nothing of it is there.
  studio.viewport.site.visible = false;
  const reach = q.map((v, i) => (i === 1 ? 1.5 : v));
  expect(touches(reach)).toEqual([]);
  studio.viewport.site.visible = true;
  expect(touches(reach)).toMatchObject([{ robot: 'bench-1', b: 'Workbench' }]);
});

it('goes on in the stage builder, where that is told as a problem', async () => {
  const { store, far } = await beside('stage');
  expect([store.state.stopped, far]).toEqual([null, 64 * 20]);
});

it('the guard stops one on its way before it runs into a thing, unless it began in that, and only once what the simulation moves', () => {
  const a = robot(), b = robot(), things = [{ id: 'mill-1', at: 0.5 }, { id: 'bench-1', at: 0.05 }], seen = new Set<string>();
  const g = stageGuard({ meetings: () => [] } as unknown as StageCheck, (key) => key, ({ key, q: [x] }) => {
    seen.add(key);
    return things.filter(({ at }) => Math.abs(x - at) < 0.1).map(({ id }) => ({ a: 'wrist', b: 'CNC mill', robot: id, dist: -Infinity }));
  });
  let x = 0;
  const run = (name: string | null, step = 0.05, more = {}) => {
    const from = x, r = g((u) => [stand('a', a, from + u * step, more), stand('b', b, 9, { running: false })], 1 / 60, name);
    x = from + r.u * (name ? step : 0);
    return r.stop;
  };
  let stop = run('one');
  for (; !stop; stop = run('one')) expect(x).toBeLessThan(1);
  expect(stop).toEqual({ robots: ['a'], contact: { a: 'wrist', b: 'CNC mill' }, thing: 'mill-1' });
  expect([x > 0.39, x <= 0.4, [...seen]]).toEqual([true, true, ['a']]);
  run(null);
  const simulated = { running: false, simulated: true }, at = (to: number) => { x = to; return run('two', 0, simulated); };
  expect([at(0.2), at(0.42), at(0.44)]).toEqual([null, { robots: ['a'], contact: { a: 'wrist', b: 'CNC mill' }, thing: 'mill-1' }, null]);
});
