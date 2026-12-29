/** Compiles robots off the main thread, and answers with the model as MuJoCo saves it and the shapes that aren't in it. */
import type { Shown } from '../../../physics/model/shown';
import { type MainModule, mujoco } from '../../../physics/runtime/loader';
import { type Robots, placed } from './files';
import { type Lean, leanOf } from './lean';

export interface Compiled {
  bytes: Uint8Array;
  shown?: Shown;
}

export type Answer = { gives: Compiled } | { fails: string };

const OUT = '/model.mjb';

const scope = self as unknown as { onmessage: ((e: MessageEvent<Robots>) => void) | null; postMessage(answer: Answer, hands?: Transferable[]): void };
// MuJoCo warns of settings that differ between an arm's file and its base's, where the base's always count.
console.warn = () => {};

scope.onmessage = ({ data }) => void mujoco().then((mj) => {
  const { model, shown } = compile(mj, data);
  mj.mj_saveModel(model, OUT, null);
  model.delete();
  const bytes: Uint8Array<ArrayBuffer> = mj.FS.readFile(OUT);
  mj.FS.unlink(OUT);
  scope.postMessage({ gives: { bytes, shown } }, [bytes, ...shown?.meshes.flatMap((m) => [m.vertices, m.faces]) ?? []].map((a) => a.buffer as ArrayBuffer));
}).catch((e: Error) => scope.postMessage({ fails: e.message }));

function compile(mj: MainModule, robots: Robots): Lean {
  const file = placed(mj, robots), folder = file.slice(0, file.lastIndexOf('/'));
  // What the file includes is looked for from here, its meshes from the folder it is told.
  mj.FS.chdir(folder);
  const spec = mj.parseXMLString(mj.FS.readFile(file, { encoding: 'utf8' }));
  spec.modelfiledir = folder;
  try {
    const model = mj.mj_compile(spec);
    // Short of memory it may give null, whatever its types say.
    if (!model) throw new Error('bad_alloc');
    return leanOf(mj, spec, model);
  } finally {
    spec.delete();
  }
}
