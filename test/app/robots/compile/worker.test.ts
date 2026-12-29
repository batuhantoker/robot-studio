/** What a worker hands over is the robot as it would have been compiled here, to the last digit. */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { Robots } from '@/app/robots/compile/files';
import { compileRobots } from '@/app/robots/compile/open';
import type { Answer } from '@/app/robots/compile/worker';
import { OBJ, arrays } from '@/physics/runtime/arrays';

const box = [[0, 0, 0], [0.1, 0, 0], [0, 0.2, 0], [0, 0, 0.3]].map((v) => `v ${v.join(' ')}`).join('\n') + '\nf 1 3 2\nf 1 2 4\nf 2 3 4\nf 1 4 3\n';
const robot = `<mujoco><asset><mesh name="hull" file="parts/hull.obj"/></asset><worldbody><body name="upper" pos="0.1 0.2 0.3">
  <joint name="elbow" axis="0 1 0" range="-1.1 1.7"/><geom type="mesh" mesh="hull" rgba="0.2 0.4 0.6 1"/></body></worldbody></mujoco>`;
const text = (s: string) => new TextEncoder().encode(s);
const files = (xml: string) => new Map([['one', new Map([['one.xml', text(xml)], ['parts/hull.obj', text(box)]])]]);

const asked: { onmessage?: (e: { data: Robots }) => void; postMessage: (a: Answer) => void } = { postMessage: () => {} };
const inWorker = (robots: Robots) => new Promise<Uint8Array>((done, fail) => {
  asked.postMessage = (a) => ('fails' in a ? fail(new Error(a.fails)) : done(a.gives));
  asked.onmessage!({ data: robots });
});

beforeAll(async () => {
  vi.stubGlobal('self', asked);
  await import('@/app/robots/compile/worker');
});
afterAll(() => void vi.unstubAllGlobals());

it('is the same model', async () => {
  const [there, here] = [await compileRobots(files(robot), 'one/one.xml', { compile: inWorker }), await compileRobots(files(robot), 'one/one.xml', null)];
  const [a, b] = [there, here].map((h) => arrays(h.model));
  for (const k of ['nbody', 'njnt', 'ngeom', 'nmesh', 'nq'] as const) expect(a[k], k).toBe(b[k]);
  for (const k of ['body_pos', 'body_mass', 'body_inertia', 'geom_pos', 'geom_quat', 'geom_rgba', 'jnt_range', 'mesh_vert', 'mesh_face', 'qpos0'] as const) expect(Array.from(a[k]), k).toEqual(Array.from(b[k]));
  expect([there.id(OBJ.joint, 'elbow'), there.name(OBJ.body, 1), there.name(OBJ.mesh, 0)]).toEqual([0, 'upper', 'hull']);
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
