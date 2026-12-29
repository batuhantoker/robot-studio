/** A robot that goes over a part on the stage of the real studio, with its tool running. */
import { openStudio } from '../../../support/studio';
import { Mesh, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { takes } from '@/app/site/work/duty';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { matVec } from '@/core/math/linear/mat3';
import { applyTransform } from '@/core/math/linear/transform';
import type { EffectorKind } from '@/core/robot/schema/types';
import { pointsAt } from '@/core/site/robots/arm/aim';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import type { Work } from '@/core/site/surface/work';
import { item, site } from '../../../support/site/made';

const PART = { part: 'panel', length: 0.5, width: 0.3, lean: 45, low: 0.6, every: 5 };

/** An arm with that tool at its end before a part holder; nothing has happened yet. */
async function bench(effector: EffectorKind) {
  const all = await openStudio('iiwa14'), { studio, store } = all, { site: desk, site: { plant } } = studio, own = store.state.library.find((e) => e.id === 'preset:iiwa14')!;
  store.set({ library: [...store.state.library, { ...own, id: 'mine:finisher', group: 'mine', spec: { ...own.spec!, effector } }], surroundings: { ...store.state.surroundings, environment: 'built', motion: true }, mode: 'stage' });
  studio.viewport.setSurroundings(store.state.surroundings);
  desk.open({ ...site(item('holder-1', 0, 0, 0, PART)), robots: [{ key: 'main', entry: 'mine:finisher', at: { x: 0.7, y: 0, yaw: Math.PI }, set: { on: 'holder-1', stand: 0.5 } }] });
  const crew = plant.team.crew('holder-1');
  await all.settle();
  const until = (is: () => boolean, most = 40) => { for (let i = 0; i < 64 * most && !is(); i++) all.play(1); return is(); };
  return { ...all, plant, crew, until, part: () => plant.memory('holder-1') as Work, robot: () => plant.team.worker('main') as Finisher | undefined };
}

it('is known by its tool before it has come, sands with that running, and has it still again once somebody takes it over', async () => {
  const { crew, studio, store, play, plant, part, robot, until } = await bench('sander');
  expect(crew).toEqual([{ does: 'sand', gets: true, through: 0, clear: true }]);
  const run = studio.session!.rigs[0]!.run!, set = vi.spyOn(run, 'set');
  expect(until(() => (part().done.sand ?? 0) > 100)).toBe(true);
  expect(plant.team.says('main')!.text).toBe('Sands the part');
  // It can stand in other ways as well, in which it touches nothing of its own.
  const { arm } = robot()!;
  expect(arm.others!.length).toBeGreaterThan(0);
  expect(arm.others!.some((q) => arm.touches(q, [], 0))).toBe(false);
  expect(set).toHaveBeenLastCalledWith(1, expect.any(Number), 0);
  // Its pad turns with the time of the stage, whatever that does.
  const t = set.mock.lastCall![1];
  play(32);
  expect(set.mock.lastCall![1] - t).toBeCloseTo(0.5, 6);
  store.set({ mode: 'pose' });
  play(32);
  expect(set.mock.lastCall![0]).toBe(1);
  takes(store);
  play(32);
  expect([robot()!.isLed, set.mock.lastCall![0]]).toEqual([true, 0]);
});

it('scans with its light on the part, turned as the tool is, and only while it is at it', async () => {
  const { studio, store, play, robot, until } = await bench('scanner'), { run, tool } = studio.session!.rigs[0]!, set = vi.spyOn(run!, 'set'), lines: Mesh[] = [];
  studio.viewport.site.seeThrough.traverse((o) => { if (o instanceof Mesh && o.name === 'scan lines') lines.push(o); });
  expect(lines.map((o) => o.visible)).toEqual([false]);
  // The part shows itself where light falls on it.
  expect(until(() => !!robot()?.hits && set.mock.lastCall![0] === 1)).toBe(true);
  expect(set).toHaveBeenLastCalledWith(1, expect.any(Number), Infinity);
  expect(lines[0].visible).toBe(true);
  const { arm, q } = robot()!, side = matVec(arm.base.R, matVec(chainFrames(arm.chain, q).tip.R, tool.side));
  expect(new Vector3(1, 0, 0).applyQuaternion(run!.glow!.quaternion).distanceTo(new Vector3(...side))).toBeLessThan(1e-9);
  takes(store);
  play(32);
  expect(lines[0].visible).toBe(false);
});

it('paints from as far off as it should, its mist where the tip of the gun is', async () => {
  const { studio, store, play, robot, until } = await bench('spray_gun'), { glow } = studio.session!.rigs[0]!.run!, mists = studio.viewport.site.seeThrough;
  expect(glow!.parent).toBeNull();
  expect(until(() => !!robot()?.hits)).toBe(true);
  play(40);
  const { arm, q } = robot()!, tip = applyTransform(arm.base, pointsAt(arm, q).p);
  expect(glow!.parent).toBe(mists);
  expect(glow!.position.distanceTo(new Vector3(...tip))).toBeLessThan(1e-9);
  const ahead = new Vector3(0, 1, 0).applyQuaternion(glow!.quaternion);
  expect(ahead.dot(new Vector3(-Math.SQRT1_2, 0, -Math.SQRT1_2))).toBeGreaterThan(0.999);
  takes(store);
  play(32);
  expect(glow!.parent).toBeNull();
});
