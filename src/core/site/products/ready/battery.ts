/** A battery pack for a car, lying as it does in there: a tray that is cooled from below, eight modules of cells in it, and a cover that is glued on all round. */
import type { Vec3 } from '../../../math/linear/vec';
import type { PartData, ProductData, ShapeData } from '../made/data';

const METAL = '#b4bac0', DARK = '#2a2e33', ORANGE = '#e8742c', LIGHT = '#d5d9dd';

/** Where they lie, one behind the other on both sides: first the four in front, two on the left and two on the right. */
const HALVES = [[0.63, 0.21], [-0.21, -0.63]], SIDES = [0.325, -0.325], SIZE: Vec3 = [0.4, 0.63, 0.104];

/** Cells between two end plates and under a lid, with a pole at each end of it. */
const module = (x: number, y: number): PartData => ({
  size: SIZE, at: [x, y, 0.02], mass: 46, side: 'top',
  shapes: [
    { box: [0.4, 0.61, 0.096], color: '#5b6670', look: 'painted' }, { box: [0.396, 0.008, 0.098], at: [0, 0.311, 0], twice: 'y', color: METAL, look: 'metal' },
    { box: [0.38, 0.58, 0.004], at: [0, 0, 0.096], color: DARK, look: 'plastic' }, { box: [0.05, 0.035, 0.004], at: [0.14, 0.255, 0.1], twice: 'y', color: ORANGE, look: 'plastic' },
  ],
});

const modules = Object.fromEntries(HALVES.flatMap((xs) => SIDES.flatMap((y) => xs.map((x) => module(x, y)))).map((one, i) => [`module-${i + 1}`, one]));

const beam = (box: Vec3, at: Vec3, twice?: ShapeData['twice']): ShapeData => ({ box, at, ...(twice && { twice }), color: METAL, look: 'metal' });

export const BATTERY: ProductData = {
  name: 'Battery pack', one: 'battery pack', many: 'battery packs',
  parts: {
    tray: {
      size: [1.82, 1.45, 0.13], at: [0, 0, 0], mass: 72,
      shapes: [
        beam([1.82, 1.45, 0.02], [0, 0, 0]), beam([1.82, 0.07, 0.11], [0, 0.69, 0.02], 'y'), beam([0.06, 1.31, 0.11], [0.88, 0, 0.02], 'x'),
        // Low beams between the modules, that these are screwed to.
        beam([0.016, 1.31, 0.05], [0.42, 0, 0.02], 'x'), beam([0.016, 1.31, 0.05], [0, 0, 0.02]),
      ],
    },
    ...modules,
    cover: {
      size: [1.8, 1.43, 0.018], at: [0, 0, 0.13], mass: 7, side: 'top', by: 'glue',
      shapes: [
        beam([1.8, 1.43, 0.004], [0, 0, 0]), { box: [1.68, 1.31, 0.012], at: [0, 0, 0.004], color: LIGHT, look: 'painted' },
        { box: [0.24, 0.16, 0.002], at: [0.66, 0.5, 0.016], color: ORANGE, look: 'painted' },
      ],
    },
  },
  sets: { 'front-left-modules': ['module-1', 'module-2'], 'front-right-modules': ['module-3', 'module-4'], 'rear-left-modules': ['module-5', 'module-6'], 'rear-right-modules': ['module-7', 'module-8'] },
};
