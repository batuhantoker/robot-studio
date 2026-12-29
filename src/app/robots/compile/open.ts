/** A robot of the library as MuJoCo runs it: compiled beside the page, which only takes in what comes of it. */
import type { MjModel } from '@mujoco/mujoco';
import { ModelHandle } from '../../../physics/model/handle';
import { type MainModule, mujoco } from '../../../physics/runtime/loader';
import { Beside } from './beside';
import { modelOf } from './files';
import { Same } from './same';
import type { Compiled } from './worker';

/** What MuJoCo says when its 2 GB don't hold the model. The heap never shrinks, so only a fresh page helps. */
const FULL = /bad_alloc|allocate/;
const IN = '/model.mjb';

/** A program without a page, and a worker that ends with its answer, have nobody to spare. */
const helper = typeof document === 'undefined' || typeof Worker === 'undefined' ? null : new Beside();

const same = new Same<Compiled>();
/** What each robot that is there was made from: the next one like it is made from that too. */
const made = new WeakMap<ModelHandle, Compiled>();

function fromBytes(mj: MainModule, bytes: Uint8Array): MjModel {
  const none = new mj.MjVFS();
  mj.FS.writeFile(IN, bytes, { canOwn: true });
  try {
    return mj.MjModel.from_binary_path(IN, none);
  } finally {
    mj.FS.unlink(IN);
    none.delete();
  }
}

/** `files` by catalog id, each robot's kept in a folder of that name; `entry` starts with one. */
export async function compileRobots(files: Map<string, Map<string, Uint8Array>>, entry: string, beside: Pick<Beside, 'compile'> | null = helper): Promise<ModelHandle> {
  try {
    const [mj, robot] = await Promise.all([mujoco(), beside && same.of({ files, entry }, () => beside.compile({ files, entry }))]);
    const model = robot ? fromBytes(mj, robot.bytes) : modelOf(mj, { files, entry });
    // Short of memory it may also give null, whatever its types say.
    if (!model) throw new Error('bad_alloc');
    const handle = new ModelHandle(mj, model, new mj.MjData(model), robot?.shown);
    if (robot) made.set(handle, robot);
    return handle;
  } catch (e) {
    throw FULL.test((e as Error).message) ? new Error('Not enough memory left to open this robot. Reload the page and try again.') : e;
  }
}

export const compileRobot = (id: string, files: Map<string, Uint8Array>, entry: string): Promise<ModelHandle> =>
  compileRobots(new Map([[id, files]]), `${id}/${entry}`);
