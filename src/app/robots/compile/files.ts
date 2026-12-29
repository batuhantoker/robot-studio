/**
 * Compiles robots from files that stay put in MuJoCo's file system. Its mesh cache is keyed on path and write time,
 * so refitting a tool rewrites only the XML: tens of milliseconds, and no second copy of every mesh on the heap.
 */
import type { MjModel } from '@mujoco/mujoco';
import type { MainModule } from '../../../physics/runtime/loader';

/** Files by catalog id, each robot's kept in a folder of that name; `entry` starts with one. */
export interface Robots {
  files: ReadonlyMap<string, ReadonlyMap<string, Uint8Array>>;
  entry: string;
}

/** Size of each asset already in place. A fetched-again copy is the same file, and rewriting it would drop it from the cache. */
const written = new Map<string, number>();

/** Writes what isn't there yet, and says where the robot's own file is. */
export function placed(mj: MainModule, { files, entry }: Robots): string {
  for (const [id, its] of files) {
    for (const [path, bytes] of its) {
      const full = `/catalog/${id}/${path}`;
      if (!path.endsWith('.xml') && written.get(full) === bytes.length) continue;
      mj.FS.mkdirTree(full.slice(0, full.lastIndexOf('/')), 0o777);
      mj.FS.writeFile(full, bytes);
      written.set(full, bytes.length);
    }
  }
  return `/catalog/${entry}`;
}

/** All in one go: another robot being opened writes to the same folders. */
export const modelOf = (mj: MainModule, robots: Robots): MjModel => mj.MjModel.from_xml_path(placed(mj, robots));
