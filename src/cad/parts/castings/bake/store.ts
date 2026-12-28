/**
 * Castings meshed ahead of time. Meshing is what makes a preset slow to open, so the build stores its results, keyed by the
 * generator and the spec: a file for anything else simply is not there, and the casting meshes live as it always did.
 */
import type { RobotSpec } from '../../../../core/robot/schema/types';
import type { Surface } from '../net';
import { type Bake, type BakedCasting, decodeBake } from './file';

/** Hash of the generator's sources, set by the bundler; absent where nothing was built. */
declare const __CASTINGS__: string | undefined;

export interface BakeSlot {
  use?: BakedCasting;
  keep?: (b: BakedCasting) => void;
}

/** cyrb53: enough to tell specs apart, and the same in the browser as in the build. The castings are the same with any tool. */
export function specKey({ effector: _, ...spec }: RobotSpec): string {
  const text = JSON.stringify(spec);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const copy = (s: Surface): Surface => ({ position: s.position.slice(), normal: s.normal.slice(), index: s.index });
export const copyBaked = (b: BakedCasting): BakedCasting => ({ ...b, body: copy(b.body), panels: b.panels.map(copy), inside: copy(b.inside), backs: b.backs.map(copy) });

const loaded = new Map<string, Bake>(), coming = new Map<string, Promise<boolean>>();
let recording: { key: string; bake: Bake } | null = null;

export function bakeSlot(spec: RobotSpec, k: number): BakeSlot {
  const key = specKey(spec);
  const found = loaded.get(key)?.get(k);
  // Building moves these arrays into the body's frame, so each build gets its own.
  return { use: found && copyBaked(found), keep: recording?.key === key ? (b) => recording!.bake.set(k, copyBaked(b)) : undefined };
}

/** What `build` meshes for `spec`. */
export function recordBake(spec: RobotSpec, build: () => void): Bake {
  const bake: Bake = new Map();
  recording = { key: specKey(spec), bake };
  try {
    build();
  } finally {
    recording = null;
  }
  return bake;
}

export const installBake = (spec: RobotSpec, bake: Bake) => void loaded.set(specKey(spec), bake);
export const forgetBakes = () => loaded.clear();

/** Anything going wrong here only means meshing live. */
async function fetched(key: string): Promise<boolean> {
  try {
    const answer = await fetch(`${import.meta.env?.BASE_URL ?? '/'}bake/${__CASTINGS__}/${key}.bin`);
    if (!answer.ok || !answer.body) return false;
    const bake = decodeBake(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (bake) loaded.set(key, bake);
    return !!bake;
  } catch {
    return false;
  }
}

/** Fetches a preset's bake if the build made one, once for all who ask meanwhile. */
export async function preloadBake(spec: RobotSpec): Promise<boolean> {
  if (!spec.design || typeof __CASTINGS__ === 'undefined') return false;
  const key = specKey(spec);
  if (loaded.has(key)) return true;
  const comes = coming.get(key) ?? fetched(key).finally(() => coming.delete(key));
  coming.set(key, comes);
  return comes;
}
