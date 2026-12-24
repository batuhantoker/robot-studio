/** An arm compiled onto a base: the base's own MJCF, with the arm's attached to the body its deck is on. */
import type { Plate } from '../../../core/build/mount';
import { type Transform, matToQuat } from '../../../core/math/linear/transform';
import { withXml } from './tool';

/** Goes before every name the arm has, so the two never clash and a joint still reads as the arm's. */
export const ARM = 'arm_';
/** The body an arm stands on where the base has only rails for it. */
export const PLATE = 'mount_plate';

export interface Attached {
  /** The arm's MJCF, as seen from the folder of the base's. */
  file: string;
  /** Its first body, and where the arm's own world goes in `onto`, a body of the base. */
  body: string;
  onto: string;
  at: Transform;
  plate?: Plate | null;
}

const list = (v: readonly number[]) => v.map((x) => +x.toFixed(9)).join(' ');
const placed = ({ p, R }: Transform) => `pos="${list(p)}" quat="${list(matToQuat(R))}"`;

/** Aluminium, and only to look at: the rails either side already stop what comes down on it. */
function plateBody({ at, half: [x, y, z] }: Plate): string {
  const mass = 2700 * 8 * x * y * z, inertia = [y * y + z * z, x * x + z * z, x * x + y * y].map((v) => (mass / 3) * v);
  return `<body name="${PLATE}" ${placed(at)}><inertial pos="0 0 0" mass="${mass.toFixed(6)}" diaginertia="${list(inertia)}"/>`
    + `<geom type="box" size="${list([x, y, z])}" contype="0" conaffinity="0" group="1" rgba="0.2 0.21 0.23 1"/></body>`;
}

/** A copy of the base's files whose `main` has the arm on it. */
export function withArm(files: Map<string, Uint8Array>, main: string, { file, body, onto, at, plate }: Attached): Map<string, Uint8Array> {
  const frame = `<frame ${placed(at)}><attach model="arm" body="${body}" prefix="${ARM}"/></frame>`;
  const out = withXml(files, main, [{ body: onto, xml: frame + (plate ? plateBody(plate) : '') }]);
  const text = new TextDecoder().decode(out.get(main));
  const top = /<mujoco\b[^>]*>/.exec(text);
  if (!top) throw new Error(`${main} is not an MJCF model`);
  const end = top.index + top[0].length;
  return out.set(main, new TextEncoder().encode(`${text.slice(0, end)}<asset><model name="arm" file="${file}"/></asset>${text.slice(end)}`));
}
