/** An arm compiled onto a base: the base's own MJCF, with the arm's attached to the body its deck is on. */
import { type Transform, matToQuat } from '../../../core/math/linear/transform';
import { withXml } from './tool';

/** Goes before every name the arm has, so the two never clash and a joint still reads as the arm's. */
export const ARM = 'arm_';

export interface Attached {
  /** The arm's MJCF, as seen from the folder of the base's. */
  file: string;
  /** Its first body, and where the arm's own world goes in `onto`, a body of the base. */
  body: string;
  onto: string;
  at: Transform;
}

const list = (v: readonly number[]) => v.map((x) => +x.toFixed(9)).join(' ');

/** A copy of the base's files whose `main` has the arm on it. */
export function withArm(files: Map<string, Uint8Array>, main: string, { file, body, onto, at }: Attached): Map<string, Uint8Array> {
  const frame = `<frame pos="${list(at.p)}" quat="${list(matToQuat(at.R))}"><attach model="arm" body="${body}" prefix="${ARM}"/></frame>`;
  const out = withXml(files, main, [{ body: onto, xml: frame }]);
  const text = new TextDecoder().decode(out.get(main));
  const top = /<mujoco\b[^>]*>/.exec(text);
  if (!top) throw new Error(`${main} is not an MJCF model`);
  const end = top.index + top[0].length;
  return out.set(main, new TextEncoder().encode(`${text.slice(0, end)}<asset><model name="arm" file="${file}"/></asset>${text.slice(end)}`));
}
