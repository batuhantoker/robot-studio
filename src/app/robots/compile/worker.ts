/** Compiles robots off the main thread, and answers with the model as MuJoCo saves it. */
import { mujoco } from '../../../physics/runtime/loader';
import { type Robots, modelOf } from './files';

export type Answer = { gives: Uint8Array } | { fails: string };

const OUT = '/model.mjb';

const scope = self as unknown as { onmessage: ((e: MessageEvent<Robots>) => void) | null; postMessage(answer: Answer, hands?: Transferable[]): void };
scope.onmessage = ({ data }) => void mujoco().then((mj) => {
  const model = modelOf(mj, data);
  // Short of memory it may give null, whatever its types say.
  if (!model) throw new Error('bad_alloc');
  mj.mj_saveModel(model, OUT, null);
  model.delete();
  const gives: Uint8Array<ArrayBuffer> = mj.FS.readFile(OUT);
  mj.FS.unlink(OUT);
  scope.postMessage({ gives }, [gives.buffer]);
}).catch((e: Error) => scope.postMessage({ fails: e.message }));
