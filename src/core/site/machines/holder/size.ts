/** How a part holder is built, and where it holds a part: two posts, a tube between them, and the part held out from that to the front, leaning back. */
import type { Mat3 } from '../../../math/linear/mat3';
import type { Transform } from '../../../math/linear/transform';
import type { Vec3 } from '../../../math/linear/vec';
import { upon } from '../../frames';
import type { Solid } from '../../kind';
import { type Patch, patchOf } from '../../surface/patch';
import { SHAPES, type ShapeId } from '../../surface/shapes';

export interface HolderSet extends Record<string, number | string> {
  part: ShapeId;
  length: number;
  width: number;
  lean: number;
  low: number;
  every: number;
}

/** Its posts and the tube between them, how far that is behind the part, and the feet, from there to the front and to the back (m). */
export const RACK = { post: 0.1, tube: 0.09, behind: 0.1, foot: { wide: 0.12, high: 0.06, front: 0.3, back: 0.34 } };
/** The posts stand at this share of the part's length, no nearer to its middle than that (m). */
const AT = 0.3, LEAST = 0.18;
/** What of a part is so near to a post, to the side, has to be before it (m). */
const BESIDE = 0.13;
/** Boxes stand for the part, this far under its surface, no thinner than that, and no longer or wider than that (m). */
const UNDER = { gap: 0.02, thick: 0.02, long: 0.3, wide: 0.1 };

export interface Built {
  patch: Patch;
  /** Where the part's own frame is in the holder's. */
  to: Transform;
  /** How far the posts are to each side, and where the tube is. */
  side: number;
  tube: { x: number; z: number };
  solids: Solid[];
}

const THIRDS = [0, 0.5, 1];

/** An upright box under every piece of a surface. */
function boxes({ at, long, wide }: Patch): Solid[] {
  const cols = Math.ceil(long / UNDER.long), rows = Math.ceil(wide / UNDER.wide);
  return Array.from({ length: cols * rows }, (_, k): Solid => {
    const i = k % cols, j = Math.floor(k / cols), { p, n } = at((i + 0.5) / cols, (j + 0.5) / rows), all = THIRDS.flatMap((u) => THIRDS.map((v) => at((i + u) / cols, (j + v) / rows).p));
    const size = [0, 1, 2].map((a) => Math.max(UNDER.thick, Math.max(...all.map((q) => q[a])) - Math.min(...all.map((q) => q[a])))) as Vec3;
    // Where the surface falls away from its middle the box is deeper.
    const falls = Math.max(...all.map((q) => -q.reduce((sum, v, a) => sum + (v - p[a]) * n[a], 0))), by = UNDER.gap + falls + size.reduce((sum, s, a) => sum + (Math.abs(n[a]) * s) / 2, 0);
    return { part: 'part', shape: 'box', at: upon(p[2] - by * n[2] - size[2] / 2, p[0] - by * n[0], p[1] - by * n[1]), size };
  });
}

function build({ part, length, width, lean, low }: HolderSet): Built {
  const s = Math.sin((lean * Math.PI) / 180), c = Math.cos((lean * Math.PI) / 180), R: Mat3 = [0, -c, s, 1, 0, 0, 0, s, c], fine = Array.from({ length: 17 }, (_, i) => i / 16);
  const own = fine.flatMap((u) => fine.map((v) => SHAPES[part].at(u, v, length, width))), forth = ([, y, z]: Vec3) => s * z - c * y, up = ([, y, z]: Vec3) => s * y + c * z, xs = own.map(forth), zs = own.map(up);
  const p: Vec3 = [-(Math.min(...xs) + Math.max(...xs)) / 2, 0, low - Math.min(...zs)], to = { R, p }, side = Math.max(LEAST, AT * length);
  // Behind what hangs lowest between the posts.
  const deep = RACK.behind + Math.max(0, ...own.filter(([x, y]) => Math.abs(x) <= side + RACK.post && Math.abs(y) < 0.15 * width).map(([, , z]) => -z));
  const z = Math.max(p[2] - deep * c, RACK.foot.high + RACK.tube / 2), beside = own.filter((q) => Math.abs(Math.abs(q[0]) - side) < BESIDE && p[2] + up(q) < z + RACK.tube);
  const tube = { x: p[0] + Math.min(-deep * s, ...beside.map((q) => forth(q) - RACK.behind)), z }, { wide, high, front, back } = RACK.foot, patch = patchOf(part, length, width, to);
  const box = (name: string, x: number, y: number, z: number, size: Vec3): Solid => ({ part: name, shape: 'box', at: upon(z, x, y), size });
  return {
    patch, to, side, tube, solids: [
      ...[-side, side].flatMap((y) => [box('foot', tube.x + (front - back) / 2, y, 0, [front + back, wide, high]), box('post', tube.x, y, high, [RACK.post, RACK.post, tube.z + RACK.tube / 2 - high])]),
      box('tube', tube.x, 0, tube.z - RACK.tube / 2, [RACK.tube, 2 * side - RACK.post, RACK.tube]),
      ...boxes(patch),
    ],
  };
}

const cache = new Map<string, Built>();

/** The same one for the same part held the same way, as long as few others have been asked for. */
export function builtOf(set: HolderSet): Built {
  const key = keyOf(set), was = cache.get(key) ?? build(set);
  if (cache.size > 20) cache.clear();
  cache.set(key, was);
  return was;
}

export const keyOf = ({ part, length, width, lean, low }: HolderSet): string => [part, length, width, lean, low].join();
