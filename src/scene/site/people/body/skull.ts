/** The shape of a head and its neck as one field, its middle between the ears; hair, helmet and glasses are fitted to it. */
import { type Field, ball, egg, join, loft, rod, without } from '../mesh/field';

export interface Face {
  woman: boolean;
  /** Width of the jaw, size of the nose, fullness of the lips and flesh of the cheeks against what is usual: 1. */
  jaw: number;
  nose: number;
  lips: number;
  cheeks: number;
}

/** In metres for a man's head 0.2 long; a woman's is drawn smaller by `HEAD`. */
export const HEAD = { man: 1, woman: 0.95 } as const;

export function skull({ woman, jaw, nose, lips, cheeks }: Face): Field {
  const brow = woman ? 0.0075 : 0.0105, chin = woman ? 0.9 : 1;
  const cranium = egg([-0.014, 0, 0.04], [0.089, 0.0755, 0.09]), forehead = egg([0.011, 0, 0.038], [woman ? 0.087 : 0.088, 0.066, 0.074]);
  const middle = egg([0.04, 0, -0.022], [0.057, 0.054, 0.052]), muzzle = egg([0.066, 0, -0.056], [0.035, 0.03, 0.026]);
  const jawbone = rod([0.012, 0.0475 * jaw, -0.046], [0.07, 0.014 * jaw, -0.08 * chin], 0.0145, 0.0135), tip = egg([0.077, 0, -0.083 * chin], [0.0175, 0.019 * jaw, 0.0155]);
  const cheekbone = egg([0.05, 0.046, -0.005], [0.029, 0.021, 0.016]), cheek = egg([0.045, 0.039, -0.04], [0.034, 0.018 * cheeks, 0.032]);
  const ridge = rod([0.0865, 0.012, 0.027], [0.071, 0.046, 0.025], brow, brow * 0.85), socket = egg([0.105, 0.032, 0.0115], [0.0175, 0.019, 0.0105]), lid = ball([0.0785, 0.0315, 0.0095], 0.0132);
  const bridge = rod([0.0915, 0, 0.018], [0.11, 0, -0.018], 0.0072 * nose, 0.009 * nose), point = ball([0.1095, 0, -0.0215], 0.0115 * nose), wing = ball([0.0985, 0.0132 * nose, -0.0265], 0.0082 * nose);
  const septum = rod([0.108, 0, -0.027], [0.095, 0, -0.034], 0.005);
  const above = egg([0.0975, 0, -0.0515], [0.0085, 0.0235, 0.0048 * lips]), below = egg([0.096, 0, -0.0607], [0.0085, 0.02, 0.0058 * lips]);
  const thin = woman ? 0.86 : 1;
  const throat = loft([
    [-0.22, -0.052, 0, 0.064, 0.072, 0.078, 0.078, 2], [-0.16, -0.045, 0, 0.056 * thin, 0.06 * thin, 0.061 * thin, 0.061 * thin, 2],
    [-0.11, -0.034, 0, 0.053 * thin, 0.056 * thin, 0.057 * thin, 0.057 * thin, 2], [-0.06, -0.024, 0, 0.05 * thin, 0.061 * thin, 0.056 * thin, 0.056 * thin, 2], [0, -0.016, 0, 0.045, 0.066, 0.054, 0.054, 2],
  ]);
  const cord = rod([-0.02, 0.05 * thin, -0.055], [0.008, 0.012, -0.2], 0.0105, 0.0085), apple = ball([0.0165, 0, -0.124], woman ? 0.004 : 0.0095);
  return (x, side, z) => {
    const y = Math.abs(side);
    let d = join(cranium(x, y, z), forehead(x, y, z), 0.03);
    if (z < 0.06) {
      const neck = z < 0.02 ? join(throat(x, y, z), join(cord(x, y, z), apple(x, y, z), 0.014), 0.03) : 1;
      if (x > -0.02) {
        d = join(d, middle(x, y, z), 0.03);
        d = join(d, join(jawbone(x, y, z), join(tip(x, y, z), muzzle(x, y, z), 0.022), 0.03), 0.032);
        d = join(d, join(cheekbone(x, y, z), cheek(x, y, z), 0.024), 0.026);
        d = join(d, ridge(x, y, z), 0.016);
        d = without(d, socket(x, y, z), 0.016);
        d = join(d, lid(x, y, z), 0.005);
        d = join(d, join(join(bridge(x, y, z), point(x, y, z), 0.01), join(wing(x, y, z), septum(x, y, z), 0.006), 0.009), 0.011);
        d = join(d, Math.min(above(x, y, z), below(x, y, z)), 0.004);
      }
      d = join(d, neck, 0.024);
    }
    return d;
  };
}
