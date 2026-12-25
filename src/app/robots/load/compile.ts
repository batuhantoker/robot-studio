/**
 * Compiles a catalog robot from files that stay put in MuJoCo's file system. Its mesh cache is keyed on path and
 * write time, so refitting a tool rewrites only the XML: tens of milliseconds, and no second copy of every mesh on the heap.
 */
import { ModelHandle } from '../../../physics/model/handle';
import { mujoco } from '../../../physics/runtime/loader';

/** Size of each asset already in place. A fetched-again copy is the same file, and rewriting it would drop it from the cache. */
const written = new Map<string, number>();

/** What MuJoCo says when its 2 GB don't hold the model. The heap never shrinks, so only a fresh page helps. */
const FULL = /bad_alloc|allocate/;

/** `robots` are files by catalog id, each kept in a folder of that name; `entry` starts with one. */
export async function compileRobots(robots: Map<string, Map<string, Uint8Array>>, entry: string): Promise<ModelHandle> {
  const mj = await mujoco();
  // From here to the compiled model nothing may wait: another robot being opened writes to the same folders.
  for (const [id, files] of robots) {
    for (const [path, bytes] of files) {
      const full = `/catalog/${id}/${path}`;
      if (!path.endsWith('.xml') && written.get(full) === bytes.length) continue;
      mj.FS.mkdirTree(full.slice(0, full.lastIndexOf('/')), 0o777);
      mj.FS.writeFile(full, bytes);
      written.set(full, bytes.length);
    }
  }
  try {
    const model = mj.MjModel.from_xml_path(`/catalog/${entry}`);
    // Short of memory it may also give null, whatever its types say.
    if (!model) throw new Error('bad_alloc');
    return new ModelHandle(mj, model, new mj.MjData(model));
  } catch (e) {
    throw FULL.test((e as Error).message) ? new Error('Not enough memory left to open this robot. Reload the page and try again.') : e;
  }
}

export const compileRobot = (id: string, files: Map<string, Uint8Array>, entry: string): Promise<ModelHandle> =>
  compileRobots(new Map([[id, files]]), `${id}/${entry}`);
