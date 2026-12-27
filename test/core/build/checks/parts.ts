/** Made-up parts with round numbers, so the sums in these tests can be done by hand. */
import type { Loadout } from '@/core/build/checks/types';
import type { ArmPart, BasePart, Rating } from '@/core/build/parts/types';

export const rating = (mass: number | null, payload: number | null, box?: number): Rating => ({ mass, payload, box, source: 'made up' });

export const CART: BasePart = {
  id: 'cart',
  deck: {
    body: 'top', pos: [0, 0, 0], quat: [1, 0, 0, 0],
    size: [0.6, 0.4],
    height: 0.5,
    span: [0.5, 0.4, 0.3, 0.3],
    stance: [[0.3, 0.25], [-0.3, 0.25], [-0.3, -0.25], [0.3, -0.25]],
    com: [0, 0, -0.2],
  },
  rating: rating(60, 50),
};

export const ARM: ArmPart = {
  id: 'arm',
  foot: {
    body: 'base', pos: [0, 0, 0], quat: [1, 0, 0, 0],
    radius: 0.1,
    shoulder: 0.2,
    top: 1.3,
    reach: 0.9,
    lean: 0.3,
    cast: [0, 0],
    down: [[-0.6, 0.2], [-0.4, 0.6], [0, 0.8], [0.4, 0.7], [0.8, 0.3]],
  },
  rating: rating(20, 12, 10),
  speeds: null,
};

export const base = (deck: Partial<BasePart['deck']>, rated: Rating | null = CART.rating): BasePart => ({ ...CART, deck: { ...CART.deck, ...deck }, rating: rated });
export const arm = (foot: Partial<ArmPart['foot']>, rated: Rating | null = ARM.rating): ArmPart => ({ ...ARM, foot: { ...ARM.foot, ...foot }, rating: rated });

/** With 3 kg nothing is wrong with it. */
export const loadout = (change: Partial<Loadout> = {}): Loadout => ({
  base: CART, arm: ARM,
  at: { x: 0, y: 0, yaw: 0 },
  tool: { kg: 2, length: 0.1 },
  load: 3,
  names: { base: 'Cart', arm: 'Arm' },
  ...change,
});

export const BARE = { kg: 0, length: 0 };
