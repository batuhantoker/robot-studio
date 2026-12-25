/** The tools in the lathe's turret, as they lie in the place that points along x; the turret's face is z = 0 and looks along z, to the chuck. */
import type * as THREE from 'three';
import { TURRET } from '../../../../core/site/machines/lathe/size';
import { DRILL, SHAFT, TOOLS } from '../../../../core/site/machines/lathe/turning';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { black, bright, fluted, gold } from '../cnc/cutters';
import { lit } from '../cnc/fused';
import { outline, sheet, slab, turnedBody } from '../cnc/plates';

const R = TURRET.r;
/** Square shanks: from the hub outwards, their side to the chuck and the one away from it; what cuts is level with their upper side. */
const SHANK = { from: 0.09, near: 0.0035, far: -0.0165, high: 0.02 };

type Point = [number, number];

/** For turning: an insert whose corner has this angle, its leading edge leaning by `lead` against the feed (rad). */
function turning(g: THREE.Group, angle: number, lead: number, edge: number): void {
  const { out: x, ahead: z } = TOOLS[0], { from, near, far, high } = SHANK, a = -(Math.PI - lead), b = a + angle;
  const at = (u: number, v: number): Point => [x + u * Math.cos(a) + v * Math.cos(b), z + u * Math.sin(a) + v * Math.sin(b)];
  sheet(g, 'y', outline([at(0, 0), at(edge, 0), at(edge, edge), at(0, edge)]), [-0.0046, 0], gold(), 0.0004);
  const [cx, cz] = at(edge / 2, edge / 2);
  bar(g, 0.0024, black(), [cx, -0.001, cz], [cx, 0.0007, cz], 14);
  // The shank carries it from below, and ends along its free edge.
  const inset = 0.0016, end = (h: number) => at(0, 0)[0] - inset + (h < z ? (z - h) / Math.tan(b) : 0);
  sheet(g, 'y', outline([[from, far], [Math.min(x - 0.003, end(far)), far], [Math.min(x - 0.003, end(near)), near], [from, near]]), [-high, -0.0047], black(), 0.0006);
  slab(g, [from, at(edge, edge)[0] - 0.0012], [-0.0052, 0], [far, near], black(), 0.0006);
}

/** For grooves and threads: a blade no wider than what it cuts, or a pointed one. */
function blade(g: THREE.Group, pointed: boolean): void {
  const { out: x, ahead: z } = TOOLS[3], { wide } = TOOLS[3], { from, near, far, high } = SHANK;
  slab(g, [from, x - 0.018], [-high, 0], [far, near], black(), 0.0008);
  slab(g, [x - 0.03, x - 0.0025], [-high + 0.001, -0.0047], [z - wide + 0.0003, z - 0.0003], black(), 0);
  if (pointed) sheet(g, 'y', outline([[x - 0.015, z - 0.013], [x, z - 0.0065], [x - 0.015, z]]), [-0.0044, 0], gold(), 0.0003);
  else slab(g, [x - 0.0125, x], [-0.0047, 0], [z - wide, z], gold(), 0.0003);
}

/** A block on the flat for tools that work along the spindle. */
function holder(g: THREE.Group): number {
  const at = TOOLS[DRILL].out, m = lit(paint('#7c848c', 0.4, 0.6), 0.1);
  sheet(g, 'z', outline([[R - 0.001, -0.036], [at + 0.012, -0.036], [at + 0.03, -0.018], [at + 0.03, 0.018], [at + 0.012, 0.036], [R - 0.001, 0.036]]), [-0.066, 0.016], m, 0.002);
  for (const y of [-0.028, 0.028]) bar(g, 0.0052, PAINT.rubber(), [R + 0.022, y, -0.026], [R + 0.0324, y, -0.026], 14);
  for (const z of [-0.045, -0.01]) bar(g, 0.0045, PAINT.rubber(), [at + 0.028, 0, z], [at + 0.0304, 0, z], 14);
  turnedBody(g, [[0.0225, 0.015], [0.0225, 0.021], [0.021, 0.023], [0.008, 0.023]], bright(), at, 0, 36);
  return at;
}

function drill(g: THREE.Group): void {
  const { ahead } = TOOLS[DRILL], at = holder(g), before = g.children.length;
  turnedBody(g, [[0.0098, 0.02], [0.0098, 0.031], [0.008, 0.034], [0, 0.034]], bright(), at, 0, 28);
  fluted(g, SHAFT.bore.r, 2, ahead, 0.056, 0.03, bright(), 0.003);
  // It is made hanging down.
  for (const o of g.children.slice(before + 1)) {
    o.rotation.x += Math.PI;
    o.position.set(at, 0, -o.position.z);
  }
}

function boring(g: THREE.Group): void {
  const at = holder(g), m = black();
  turnedBody(g, [[0.0082, 0.02], [0.0082, 0.092], [0.0075, 0.094], [0, 0.094]], m, at, 0, 28);
  slab(g, [at - 0.0095, at - 0.002], [-0.003, 0.0006], [0.088, 0.0955], gold(), 0.0004);
}

function centre(g: THREE.Group): void {
  const at = holder(g);
  turnedBody(g, [[0.012, 0.02], [0.012, 0.05], [0.0105, 0.053], [0.006, 0.053], [0.006, 0.062], [0.0022, 0.069], [0.0022, 0.073], [0, 0.0745]], bright(), at, 0, 28);
}

/** What is in a place, and whether it works along the spindle. */
export interface Fitted {
  draw(g: THREE.Group): void;
  inside?: true;
}

const rough = (g: THREE.Group) => turning(g, (80 * Math.PI) / 180, (5 * Math.PI) / 180, 0.0125);
const fine = (g: THREE.Group) => turning(g, (35 * Math.PI) / 180, (3 * Math.PI) / 180, 0.0155);

/** By place, going round from the one that points along x. A quarter turn back from each tool of the program comes the next; long ones keep away from those that turn near the chuck. */
export const FITTED: readonly (Fitted | null)[] = [
  { draw: rough }, null, { draw: (g) => blade(g, true) }, { draw: (g) => blade(g, false) }, null, { draw: rough },
  { draw: fine }, null, { draw: boring, inside: true }, { draw: drill, inside: true }, { draw: centre, inside: true }, null,
];
