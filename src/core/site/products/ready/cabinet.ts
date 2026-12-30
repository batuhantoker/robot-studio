/** A switch cabinet that rides with its door to the left: its walls are welded to its frame, and once it is painted a plate full of switchgear goes in from behind. */
import type { PartData, ProductData, ShapeData } from '../made/data';

const SHEET = 0.002, DUCT = '#c9cdd1', DARK = '#2a2e33', LIGHT = '#dfe3e5';

/** Slots for air, one over the other. */
const slots = (x: number, z: number, many: number, wide: number, out: number): ShapeData[] => Array.from({ length: many }, (_, i) => ({ box: [wide, 0.004, 0.008], at: [x, out, z + 0.022 * i], color: DARK, look: 'plastic' }));
/** Devices side by side on a rail. */
const row = (z: number, high: number, deep: number, wide: number, many: number, from: number, color: string, look: ShapeData['look'] = 'plastic'): ShapeData[] =>
  Array.from({ length: many }, (_, i) => ({ box: [wide - 0.003, deep, high], at: [from + wide * (i + 0.5), 0.0015 + deep / 2 - 0.0475, z], color, look }));
const duct = (z: number): ShapeData => ({ box: [0.62, 0.06, 0.05], at: [0, -0.0175, z], color: DUCT, look: 'plastic' });

const wall: Pick<PartData, 'mass' | 'size'> = { mass: 13, size: [SHEET, 0.6, 1.68] };

export const CABINET: ProductData = {
  name: 'Switch cabinet', one: 'cabinet', many: 'cabinets',
  parts: {
    frame: {
      size: [0.796, 0.6, 1.8], at: [0, 0, 0], mass: 38,
      shapes: [
        { box: [0.74, 0.54, 0.1], color: DARK, look: 'painted' },
        { tray: [0.796, 0.6, 0.03], thick: SHEET, at: [0, 0, 0.1] },
        { box: [0.796, 0.6, 0.022], at: [0, 0, 1.778] },
        // Its posts are bent sheets, with a flange behind each wall that a weld gun gets round.
        { box: [SHEET, 0.04, 1.65], at: [0.397, 0.28, 0.13], twice: 'xy' },
        { box: [0.036, SHEET, 1.65], at: [0.379, 0.261, 0.13], twice: 'xy' },
        { box: [SHEET, 0.03, 1.65], at: [0.361, 0.246, 0.13], twice: 'xy' },
      ],
    },
    'wall-left': { ...wall, label: 'Left wall', at: [0.399, 0, 0.11] },
    'wall-right': { ...wall, label: 'Right wall', at: [-0.399, 0, 0.11] },
    plate: {
      label: 'Mounting plate', size: [0.68, 0.095, 1.5], at: [0, -0.2, 0.17], mass: 36, side: 'right',
      shapes: [
        { box: [0.68, 0.003, 1.5], at: [0, -0.046, 0], color: '#b9b6a4', look: 'metal' },
        ...[0.03, 0.42, 0.72, 1.02, 1.42].map(duct),
        { box: [0.6, 0.008, 0.035], at: [0, -0.0405, 0.55], color: '#aeb3b8', look: 'metal' }, { box: [0.6, 0.008, 0.035], at: [0, -0.0405, 0.86], color: '#aeb3b8', look: 'metal' }, { box: [0.6, 0.008, 0.035], at: [0, -0.0405, 0.22], color: '#aeb3b8', look: 'metal' },
        ...row(0.5, 0.13, 0.06, 0.036, 9, -0.29, LIGHT), ...row(0.5, 0.13, 0.075, 0.09, 2, 0.08, DARK),
        ...row(0.8, 0.14, 0.07, 0.054, 6, -0.29, '#39424b'), ...row(0.8, 0.14, 0.085, 0.11, 2, 0.06, '#2f6fb0'),
        ...row(0.17, 0.1, 0.05, 0.012, 38, -0.29, '#8c9399'), ...row(0.17, 0.1, 0.05, 0.012, 8, 0.18, '#4f9a55'),
        ...row(1.12, 0.27, 0.09, 0.13, 3, -0.28, '#e6e8ea'), ...row(1.12, 0.27, 0.07, 0.15, 1, 0.13, DARK),
      ],
    },
    back: { label: 'Back wall', size: [0.79, SHEET, 1.66], at: [0, -0.301, 0.12], mass: 15, color: LIGHT, look: 'painted' },
    door: {
      size: [0.79, 0.034, 1.66], at: [0, 0.317, 0.12], mass: 19, color: LIGHT, look: 'painted',
      shapes: [
        { box: [0.79, 0.022, 1.66], at: [0, -0.006, 0] },
        { box: [0.5, 0.006, 0.86], at: [0.04, 0.008, 0.62], color: DARK, look: 'plastic' }, { box: [0.46, 0.003, 0.82], at: [0.04, 0.0125, 0.64], look: 'glass' },
        { box: [0.026, 0.012, 0.17], at: [-0.345, 0.011, 0.76], color: DARK, look: 'plastic' }, { drum: [0.02, 0.012], axis: 'y', at: [-0.345, 0.011, 0.71], color: '#c4c8cc', look: 'metal' },
        ...slots(0.04, 0.16, 9, 0.3, 0.006),
        { box: [0.12, 0.004, 0.05], at: [0.21, 0.007, 1.54], color: '#e8b21c', look: 'painted' },
      ],
    },
  },
  welds: [{ part: 'wall-left', to: 'frame', edges: ['left', 'right'] }, { part: 'wall-right', to: 'frame', edges: ['left', 'right'] }],
  colors: ['gray', 'white', 'graphite', 'blue'],
};
