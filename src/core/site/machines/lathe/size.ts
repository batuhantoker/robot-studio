/** The lathe's measures (m). Seen from its front the chuck is at the left and the turret at the right, on a bed that falls towards the door. */
import type { Pose } from '../../types';
import { smooth } from '../cnc/program';

export const LATHE = {
  /** Along x: the front, the back of the housing, and that of the cabinets behind it. */
  front: 0.677,
  back: -0.366,
  rear: -0.677,
  /** Along y: the base, and what sticks out over it, which is the cover of the spindle's end at the left and the housing at the right. */
  base: [-1.002, 1.09],
  over: [-1.298, 1.298],
  /** Upper edges of the base, of the opening, and of the housing. */
  sill: 0.68,
  lintel: 1.595,
  top: 1.786,
  /** The opening along y. From here to the front it is open at the top as well: the door goes round the edge. */
  opening: [-0.204, 0.388],
  roof: 0.2,
  /** The door slides in front of the housing. It is as wide as the opening and overlaps it by so much at the left; seconds it takes. */
  door: { lap: 0.057, thick: 0.045, slides: 1.2 },
  /** The spindle's axis, and along y the wall it comes through, its nose, the face of the chuck and the ends of the jaws. */
  axis: { x: 0.37, z: 0.991 },
  wall: -0.231,
  nose: -0.185,
  chuck: { face: -0.094, r: 0.0825 },
  jaws: { end: -0.062, r: 0.078, wide: 0.03, play: 0.003 },
  /** How far the covers of the bed are under the spindle's axis, square to them. */
  bed: 0.25,
} as const;

/** The disc of the turret: from its middle to its flats, how thick it is, and where it goes to rest: up the slope from the spindle's axis, and its face along y. */
export const TURRET = { r: 0.17, thick: 0.07, stations: 12, rest: { off: 0.361, y: 0.252 } } as const;

/** From the spindle's axis `along` down the slope and `out` of it, square to the bed, to the machine's x and z. */
export function onSlope(along: number, out: number): { x: number; z: number } {
  const { x, z } = LATHE.axis;
  return { x: x + (along + out) * Math.SQRT1_2, z: z + (out - along) * Math.SQRT1_2 };
}

/** How a bar is held: along the spindle, its underside against the face of the chuck. */
export const HELD: Pose = { x: LATHE.axis.x, y: LATHE.chuck.face, z: LATHE.axis.z, yaw: 0, roll: -Math.PI / 2 };

/** Where the door is along y, `open` from 0 to 1; it slides to the left. */
export function doorAt(open: number): [from: number, to: number] {
  const [from, to] = LATHE.opening, by = smooth(open) * (to - from);
  return [from - LATHE.door.lap - by, to - by];
}
