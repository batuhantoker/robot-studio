/** What a worker hands over is the robot as it would have been compiled here, to the last digit. */
import { expect, it } from 'vitest';
import { compileRobots } from '@/app/robots/compile/open';
import { readGeoms, readMesh } from '@/physics/extract/geoms';
import type { ModelHandle } from '@/physics/model/handle';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';
import { inWorker, workerHere } from './in-worker';

workerHere();

const wedge = (x: number, y: number, z: number) => [[0, 0, 0], [x, 0, 0], [0, y, 0], [0, 0, z]].map((v) => `v ${v.join(' ')}`).join('\n') + '\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 1 4 3\n';
const robot = `<mujoco><compiler meshdir="parts"/><asset><mesh name="hull" file="hull.obj"/><mesh name="shell" file="shell.obj"/><mesh name="spare" file="shell.obj"/></asset><worldbody>
  <body name="upper" pos="0.1 0.2 0.3"><joint name="elbow" axis="0 1 0" range="-1.1 1.7"/>
    <geom name="cover" type="mesh" mesh="shell" pos="0 0.1 0" euler="20 0 5" rgba="0.2 0.4 0.6 1" contype="0" conaffinity="0" group="1"/><geom type="mesh" mesh="hull" group="3"/>
  </body></worldbody></mujoco>`;
const text = (s: string) => new TextEncoder().encode(s);
const files = (xml: string) => new Map([['one', new Map([['one.xml', text(xml)], ['parts/hull.obj', text(wedge(0.1, 0.2, 0.3))], ['parts/shell.obj', text(wedge(0.2, 0.3, 0.4))]])]]);
const both = async (xml: string) => [await compileRobots(files(xml), 'one/one.xml', { compile: inWorker }), await compileRobots(files(xml), 'one/one.xml', null)];

/** With the shapes themselves in place of their numbers. */
const seen = (h: ModelHandle) => readGeoms(h).map((g) => ({ ...g, mesh: g.mesh < 0 ? null : { name: h.name(OBJ.mesh, g.mesh), ...readMesh(h, g.mesh) } }));

it('is the same robot, with what is only looked at beside its model', async () => {
  const [there, here] = await both(robot), [a, b] = [there, here].map((h) => arrays(h.model));
  for (const k of ['nbody', 'njnt', 'ngeom', 'nq'] as const) expect(a[k], k).toBe(b[k]);
  for (const k of ['body_pos', 'body_mass', 'body_inertia', 'body_ipos', 'body_iquat', 'jnt_range', 'dof_M0', 'qpos0', 'geom_contype'] as const) expect(Array.from(a[k]), k).toEqual(Array.from(b[k]));
  expect([there.id(OBJ.joint, 'elbow'), there.name(OBJ.body, 1)]).toEqual([0, 'upper']);
  expect(seen(there)).toEqual(seen(here));
  expect(seen(there).map((g) => g.mesh?.name)).toEqual(['shell', 'hull']);
  expect([a.nmesh, b.nmesh]).toEqual([1, 3]);
  there.dispose();
  here.dispose();
});

it('weighs what it did, and the box that stands for a shape is as wide as that', async () => {
  const [there, here] = await both(robot), wide = (h: ModelHandle) => {
    const { geom_aabb: box, geom_size: size } = h.model as unknown as Record<string, Float64Array>, { vertices } = readMesh(here, 1);
    return h === there ? [...size.slice(0, 3)] : [...box.slice(3, 6)].map((v, k) => (expect(Math.max(...vertices.filter((_, i) => i % 3 === k))).toBeCloseTo(box[k] + v, 6), v));
  };
  expect(wide(there)).toEqual(wide(here));
  for (const h of [there, here]) {
    state(h.data).qpos[0] = 0.7;
    h.mj.mj_forward(h.model, h.data);
  }
  expect(Array.from(state(there.data).qfrc_bias)).toEqual(Array.from(state(here.data).qfrc_bias));
  there.dispose();
  here.dispose();
});

it('stays as it is with nothing to leave out', async () => {
  const [there, here] = await both(robot.replace('contype="0" conaffinity="0"', ''));
  expect([there.shown, arrays(there.model).nmesh, there.model.nbuffer]).toEqual([undefined, 3, here.model.nbuffer]);
  there.dispose();
  here.dispose();
});

it('says what MuJoCo has against a robot', async () => {
  await expect(compileRobots(files(robot.replace('hull.obj', 'none.obj')), 'one/one.xml', { compile: inWorker })).rejects.toThrow(/none\.obj/);
});

it('compiles here when no worker could', async () => {
  const h = await compileRobots(files(robot), 'one/one.xml', { compile: async () => null });
  expect(h.name(OBJ.body, 1)).toBe('upper');
  h.dispose();
});
