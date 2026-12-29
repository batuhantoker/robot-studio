/** What a robot that MuJoCo can’t open says, whatever MuJoCo calls it. */
import { expect, it, vi } from 'vitest';
import { compileRobot } from '@/app/robots/compile/open';

let says: string | null = '';
vi.mock('@/physics/runtime/loader', () => ({
  mujoco: async () => ({ FS: { mkdirTree() {}, writeFile() {} }, MjModel: { from_xml_path: () => { if (says === null) return null; throw new Error(says); } }, MjData: class {} }),
}));
const open = () => compileRobot('x', new Map(), 'x.xml');

it.each(['std::bad_alloc', 'Could not allocate memory'])('puts "%s" in plain words', async (e) => {
  says = e;
  await expect(open()).rejects.toThrow('Not enough memory left to open this robot. Reload the page and try again.');
});

it('says the same when it gives no model at all', async () => {
  says = null;
  await expect(open()).rejects.toThrow('Not enough memory left to open this robot.');
});

it('leaves every other error as it is', async () => {
  says = 'XML parse error 3';
  await expect(open()).rejects.toThrow('XML parse error 3');
});
