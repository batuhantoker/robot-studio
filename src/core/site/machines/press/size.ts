import { GOODS } from '../../loose/ready';

const [L, W] = GOODS.blank.size;

/** A small press with a C-shaped frame on its stand, open to the front, which is +x (m). */
export const FRAME = { back: -0.3, front: 0.29, wide: 0.64, plate: 0.035 } as const;
/** The upper side of the bed, the lower side of the head, and the top of it. */
export const BED = 0.86;
export const HEAD = { low: 1.3, high: 1.8, front: 0.22 } as const;
/** The front of the upright behind the tools, and the middle of the tools before it. */
export const THROAT = -0.12;
export const MIDDLE = 0.04;

/** The lower tool, with a nest of that length, width and depth that a block lies in; the upper one closes over the rest of it. */
export const LOWER = { long: 0.22, wide: 0.18, high: 0.05, nest: 0.015, cut: [L + 0.004, W + 0.004] } as const;
export const UPPER = { long: 0.2, wide: 0.16, high: 0.065 } as const;
/** The plate the upper tool hangs on. */
export const RAM = { long: 0.26, wide: 0.3, high: 0.04 } as const;
/** How far the ram comes down. */
export const STROKE = 0.25;

/** Where a block lies, and the lower side of the upper tool when it is up. */
export const NEST = BED + LOWER.high - LOWER.nest;
export const OPEN = BED + LOWER.high + STROKE;

/** The light curtain: its posts, how far apart they are, and between which heights there is light. */
export const LIGHT = { x: 0.32, half: 0.26, low: 0.87, high: 1.28, post: 0.05, from: 0.8, to: 1.33 } as const;
/** The panel on its arm beside the opening. */
export const PANEL = { x: 0.3, y: 0.47, z: 1.32, deep: 0.07, wide: 0.2, high: 0.3 } as const;
