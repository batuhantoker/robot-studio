/** Parts that robots work on all over, as surfaces: where a place on one is, from how far along it and how far across it that is, 0 to 1 each. */
import type { Vec3 } from '../../math/linear/vec';

export interface Shape {
  label: string;
  /** In its own frame, for its length and its width (m): x along it, y across it, z out of it. */
  at(u: number, v: number, long: number, wide: number): Vec3;
}

/** The car hood: narrower at its front edge, which is bowed, and falling off to there and to both sides (shares of its size). */
const HOOD = { narrow: 0.12, bow: 0.07, back: 0.02, sides: 0.05, front: 0.1 };
/** The wing skin: how much narrower its far end is, and how it is curved across. */
const WING = { narrow: 0.3, swept: 0.1, rise: 0.3, from: 0.08, falls: 0.17, middle: 0.12 };

const flat: Shape = { label: 'Flat panel', at: (u, v, long, wide) => [long * (u - 0.5), wide * (v - 0.5), 0] };

const hood: Shape = {
  label: 'Car hood',
  at(u, v, long, wide) {
    const a = 2 * u - 1, far = 1 - v;
    return [long * (u - 0.5) * (1 - HOOD.narrow * far * far), wide * (v - 0.5 - (1 - a * a) * (HOOD.bow - HOOD.back * v)), -HOOD.sides * long * a * a - HOOD.front * wide * far * far];
  },
};

const wing: Shape = {
  label: 'Wing skin',
  at(u, v, long, wide) {
    const chord = wide * (1 - WING.narrow * u);
    return [long * (u - 0.5), chord * (v - 0.5) + WING.swept * wide * (u - 0.5), chord * (WING.rise * Math.sqrt(v + WING.from) - WING.falls * v - WING.middle)];
  },
};

export const SHAPES = { panel: flat, hood, wing } as const satisfies Record<string, Shape>;
export type ShapeId = keyof typeof SHAPES;
