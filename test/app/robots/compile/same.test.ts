/** Robots that are the same are compiled once, and one that differs in anything isn't taken for another. */
import { expect, it, vi } from 'vitest';
import type { Robots } from '@/app/robots/compile/files';
import { compileRobots } from '@/app/robots/compile/open';
import { Same } from '@/app/robots/compile/same';
import { shapeOf } from '@/cad/assembly/mjcf/geometry';
import { readGeoms } from '@/physics/extract/geoms';
import { inWorker, workerHere } from './in-worker';

workerHere();

const text = (s: string) => new TextEncoder().encode(s);
const robot = (xml = '<mujoco/>', id = 'one', part = 'v 0 0 0') => ({ files: new Map([[id, new Map([['one.xml', text(xml)], ['a.obj', text(part)]])]]), entry: `${id}/one.xml` });

it('makes robots that are asked for at once, or while the first is still there, from the same', async () => {
  const same = new Same<object>(), make = vi.fn(async () => ({}));
  const [a, b] = await Promise.all([same.of(robot(), make), same.of(robot(), make)]), c = await same.of(robot(), make);
  expect([a === b, a === c, make.mock.calls.length]).toEqual([true, true, 1]);
});

it.each<[string, Robots]>([
  ['another tool', robot('<mujoco><!-- gripper --></mujoco>')], ['another name', robot(undefined, 'two')], ['a part of another size', robot(undefined, undefined, 'v 0 0 0 0')], ['another base', { files: new Map([...robot().files, ...robot(undefined, 'two').files]), entry: 'one/one.xml' }],
])('makes a robot with %s for itself', async (_, other) => {
  const same = new Same<object>(), make = vi.fn(async () => ({}));
  expect(await same.of(robot(), make)).not.toBe(await same.of(other, make));
  expect(make).toHaveBeenCalledTimes(2);
});

it('tries again after one that failed, or that nobody could compile', async () => {
  const same = new Same<object>(), make = vi.fn<() => Promise<object | null>>().mockRejectedValueOnce(new Error('XML Error')).mockResolvedValueOnce(null).mockResolvedValueOnce({});
  await expect(same.of(robot(), make)).rejects.toThrow('XML Error');
  expect([await same.of(robot(), make), await same.of(robot(), make)]).toEqual([null, {}]);
});

it('gives two robots on a stage one shape, and each a model of its own', async () => {
  const obj = 'v 0 0 0\nv 0.1 0 0\nv 0 0.1 0\nv 0 0 0.1\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 1 4 3\n';
  const xml = '<mujoco><asset><mesh name="shell" file="a.obj"/></asset><worldbody><body><joint/><geom size="0.1"/><geom type="mesh" mesh="shell" contype="0" conaffinity="0" group="1"/></body></worldbody></mujoco>';
  const compile = vi.fn(inWorker), [a, b] = await Promise.all([0, 1].map(() => compileRobots(robot(xml, 'one', obj).files, 'one/one.xml', { compile })));
  const shape = (h: typeof a, crease?: number) => shapeOf(h, readGeoms(h)[1].mesh, crease);
  expect([compile.mock.calls.length, shape(a) === shape(b), shape(a) === shape(a, 1), a.model === b.model]).toEqual([1, true, false, false]);
  a.dispose();
  expect(shape(b).attributes.position.count).toBe(12);
  b.dispose();
});
