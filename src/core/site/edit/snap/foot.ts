/** The rectangles things take up on the floor: by them edges and middles are lined up, and what stands in a wall finds it. */
import { flat, into, out } from '../../frames';
import type { Solid } from '../../kind';
import { type Placed, solidsOn } from '../../layout';
import type { Standing } from '../../solids';
import type { Spot } from '../../types';

export interface Foot {
  /** Its middle. A wall, or a side of what is drawn by its corners, lies along x. */
  at: Spot;
  half: readonly [number, number];
  /** Only painted on the floor, so that others may stand on it. */
  mark: boolean;
}

const footOf = ({ at: { x, y, yaw }, size: [l, w], mark }: Solid): Foot => ({ at: { x, y, yaw }, half: [l / 2, w / 2], mark: !!mark });

/** How far one reaches from its middle along the axes of a frame it is turned against by `yaw`. */
export const reachOf = ([l, w]: Foot['half'], yaw: number): [number, number] => {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return [c * l + s * w, s * l + c * w];
};

/** The one round several, turned by `yaw`. */
export function round(yaw: number, feet: readonly Foot[]): Foot | null {
  if (!feet.length) return null;
  const spans = feet.map(({ at, half }) => {
    const { x, y, yaw: turn } = into(flat(0, 0, yaw), at), [dx, dy] = reachOf(half, turn);
    return [x - dx, x + dx, y - dy, y + dy];
  });
  const [x0, y0] = [0, 2].map((k) => Math.min(...spans.map((s) => s[k]))), [x1, y1] = [1, 3].map((k) => Math.max(...spans.map((s) => s[k])));
  return { at: out(flat(0, 0, yaw), flat((x0 + x1) / 2, (y0 + y1) / 2)), half: [(x1 - x0) / 2, (y1 - y0) / 2], mark: feet.every((f) => f.mark) };
}

/** The sides of what is drawn by its corners, as wide as what stands along them. */
const sidesOf = ({ item, it: { path }, solids }: Placed): Foot[] => path.slice(1).map(([x, y], i) => {
  const [u, v] = path[i], long = Math.hypot(x - u, y - v), at = out(item.at, flat((x + u) / 2, (y + v) / 2, Math.atan2(y - v, x - u)));
  const along = solids.filter((s) => {
    const p = into(at, s.at);
    return Math.abs(Math.sin(p.yaw)) < 0.01 && Math.abs(p.y) < 0.3 && Math.abs(p.x) < long / 2;
  });
  return { at, half: [long / 2, Math.max(0, ...along.map((s) => s.size[1])) / 2], mark: along.length > 0 && along.every((s) => s.mark) };
});

/** The walls of a hall as if nothing were open in them: what is long and thin, without the posts beside them. */
const wallsOf = ({ item, kind, it }: Placed): Foot[] =>
  solidsOn({ item, kind, it: { ...it, gaps: [] } }).map(footOf).filter(({ half: [l, w] }) => Math.max(l, w) > Math.max(0.5, 5 * Math.min(l, w)))
    .map((f) => (f.half[0] >= f.half[1] ? f : { ...f, at: out(f.at, flat(0, 0, Math.PI / 2)), half: [f.half[1], f.half[0]] }));

const kept = new WeakMap<Placed, readonly Foot[]>();

/** One round all of a thing, or for a wall and what is drawn by its corners one for each side. */
export function feetOf(p: Placed): readonly Foot[] {
  const { kind, item, it, solids } = p, one = () => round(item.at.yaw, solids.map(footOf));
  const feet = kept.get(p) ?? (it.path.length ? sidesOf(p) : kind.wall ? wallsOf(p) : [one()].filter((f) => f !== null));
  kept.set(p, feet);
  return feet;
}

export const footOn = ({ at, solids }: Standing): Foot | null => round(at.yaw, solids.map(footOf));
