/** What lies under all of a wide tool, or of the part it carries: they reach further than the tool's middle does. */
import * as THREE from 'three';
import { matVec } from '../../../../../core/math/linear/mat3';
import { type Vec3, add, cross, scale } from '../../../../../core/math/linear/vec';
import { toolProduct } from '../../../../../core/robot/effectors/products';
import type { Prop } from '../../../../../scene/stage/environment';
import type { Viewport } from '../../../../../scene/viewport/viewport';
import type { ArmTool } from '../tool';
import { ownBox } from './fit';

/** A cup this near a part holds it (m), and what stands this much higher than an outline is still under it. */
const TOUCH = 0.015;
const OVER = 0.003;
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const GRID = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i, j]));

/** Four corners, in order round. */
type Outline = THREE.Vector3[];

/** With the arm posed at `q`, where the point `x` along the jaw axis and `z` across it, from the tool's middle, is in the world. */
function placer(tool: ArmTool, q: number[]): (x: number, z: number) => THREE.Vector3 {
  const { side, approach } = tool.rig!.tool, across = cross(side, approach), { p, R } = tool.at(q);
  return (x, z) => tool.toWorld(add(p, matVec(R, add(scale(side, x), scale(across, z)))));
}

const cupsOf = ({ rig }: ArmTool): [number, number, number][] => rig!.grip?.cups ?? [[0, 0, rig!.run?.foot ?? 0]];

/** The cups or poles in the world: the middle of each, and the square it takes up. */
function cupsAt(tool: ArmTool, q: number[]): { middle: THREE.Vector3; outline: Outline }[] {
  const at = placer(tool, q);
  return cupsOf(tool).map(([x, z, r]) => ({ middle: at(x, z), outline: CORNERS.map(([i, j]) => at(x + i * r, z + j * r)) }));
}

/** Points all over what the tool comes down with: its cups, its round foot or the part it carries. */
function footprint(tool: ArmTool, q: number[], carried: Prop | null): THREE.Vector3[] {
  if (carried) {
    const [a, b, , d] = faceOf(carried.object), along = b.clone().sub(a), across = d.clone().sub(a);
    return GRID.map(([i, j]) => a.clone().addScaledVector(along, (i + 1) / 2).addScaledVector(across, (j + 1) / 2));
  }
  const at = placer(tool, q), cups = cupsOf(tool), foot = tool.rig!.run?.foot;
  if (foot) return GRID.map(([i, j]) => at(...([i, j].map((v) => (v * foot) / Math.max(1, Math.hypot(i, j))) as [number, number])));
  const [xs, zs] = [0, 1].map((k) => cups.flatMap((c) => [c[k] - c[2], c[k] + c[2]])).map((v) => [Math.min(...v), Math.max(...v)]);
  return GRID.map(([i, j]) => at(xs[0] + ((i + 1) / 2) * (xs[1] - xs[0]), zs[0] + ((j + 1) / 2) * (zs[1] - zs[0])));
}

/** A part's foot or, `up`, its top. */
function faceOf(o: THREE.Object3D, up = false): Outline {
  const { min, max } = ownBox(o);
  return CORNERS.map(([i, j]) => o.localToWorld(new THREE.Vector3(i < 0 ? min.x : max.x, j < 0 ? min.y : max.y, up ? max.z : min.z)));
}

/** Whether two outlines overlap, seen from above: no edge of either has them on its two sides. */
function overlap(a: Outline, b: Outline): boolean {
  return ![a, b].some((o) => o.some((p, i) => {
    const q = o[(i + 1) % o.length], [u, v] = [a, b].map((c) => c.map(({ x, y }) => x * (p.y - q.y) + y * (q.x - p.x)));
    return Math.max(...u) <= Math.min(...v) || Math.max(...v) <= Math.min(...u);
  }));
}

/** Whether the tool is a magnet, which leaves all but steel lying. */
export const onlySteel = ({ rig }: Pick<ArmTool, 'rig'>): boolean => !!rig && !!toolProduct(rig.kind)?.steel;

/** Those of the loose parts the tool can hold. */
export const holdable = (parts: Prop[], tool: ArmTool): Prop[] => (onlySteel(tool) ? parts.filter((p) => p.steel) : parts);

/** The loose part most of the cups touch; of two alike, the one nearer their middle. */
export function touched(all: Prop[], tool: ArmTool, q: number[]): Prop | null {
  const cups = cupsAt(tool, q).map((c) => c.middle), middle = cups.reduce((sum, c) => sum.add(c), new THREE.Vector3()).divideScalar(cups.length);
  let best: Prop | null = null, most = 0;
  for (const p of holdable(all, tool)) {
    const box = ownBox(p.object), away = (v: THREE.Vector3) => box.distanceToPoint(p.object.worldToLocal(v.clone()));
    const on = cups.filter((c) => away(c) <= TOUCH).length, score = on && on + 1 / (1 + away(middle));
    if (score > most) [best, most] = [p, score];
  }
  return best;
}

/** How high that stands, loose or not, which a wide tool on its way to `goal` comes down on with its cups, its foot or the part it carries. */
export function wideUnder(viewport: Pick<Viewport, 'props' | 'supportBelow'>, tool: ArmTool, goal: Vec3, q: number[], carried: Prop | null): number {
  const { grip, run } = tool.rig ?? {}, by = tool.toWorld(goal).sub(tool.toWorld(tool.at(q).p));
  if (!run?.foot && (!grip?.takes || (!carried && grip.takes !== 'top'))) return -Infinity;
  const outlines = carried ? [faceOf(carried.object)] : cupsAt(tool, q).map((c) => c.outline);
  const from = Math.max(...outlines.flat().map((v) => v.z)) + OVER;
  for (const v of outlines.flat()) v.add(by);
  const fixed = footprint(tool, q, carried).map((v) => viewport.supportBelow(v.x + by.x, v.y + by.y, from));
  return Math.max(...fixed, ...viewport.props().all().map(({ object }) => {
    const top = faceOf(object, true);
    return top[0].z <= from && outlines.some((o) => overlap(o, top)) ? top[0].z : -Infinity;
  }));
}
