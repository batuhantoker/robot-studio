/** The two sizes of the mill (m): a small one an arm can reach into, and the usual workshop size. */
import type { Opening } from '../cnc/front';

export interface MillSize extends Opening {
  /** The front of the housing, its back, and the back of the cabinet behind it, along x. */
  front: number;
  back: number;
  rear: number;
  width: number;
  /** Upper edge of the housing; lower and upper edge of the opening. */
  top: number;
  sill: number;
  lintel: number;
  /** Seconds a door takes. */
  slides: number;
  /** The spindle along x; along y it is in the middle of the opening. */
  spindle: number;
  /** Across and along, and the height of its top. */
  table: { w: number; l: number; z: number };
  /** Towards the door and along the table. */
  travel: { x: number; y: number };
  /** The spindle's nose at its highest, and the top of the head's cover above the nose. */
  nose: number;
  cover: number;
}

export const MILL_SIZES: Readonly<Record<string, MillSize>> = {
  small: {
    front: 0.865, back: -0.166, rear: -0.865, width: 1.763, top: 1.787, sill: 0.81, lintel: 1.7, opening: 0.533, doors: 1, slides: 1.1,
    spindle: 0.269, axis: 0.1, table: { w: 0.305, l: 0.914, z: 0.855 }, travel: { x: 0.356, y: 0.406 }, nose: 1.344, cover: 0.942,
  },
  large: {
    front: 0.973, back: -0.218, rear: -0.973, width: 2.316, top: 1.778, sill: 0.817, lintel: 1.7, opening: 0.939, doors: 2, slides: 0.95,
    spindle: 0.243, axis: 0, table: { w: 0.368, l: 0.914, z: 0.866 }, travel: { x: 0.406, y: 0.762 }, nose: 1.476, cover: 1.08,
  },
};

/** The tool wheel: from its middle to its tools, how far it slides from the spindle to where it rests (m), its pockets, and which of them the program's tools are in. */
export const WHEEL = { r: 0.229, slides: 0.33, pockets: 10, used: [0, 1, 3] } as const;

/** The vice: its jaws, their upper edge and the ledge the part lies on, above the table; and how far a jaw backs off to let the part go. */
export const VICE = { wide: 0.15, jaw: 0.045, top: 0.107, rest: 0.085, play: 0.003 } as const;
