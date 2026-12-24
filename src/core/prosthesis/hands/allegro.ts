/** What the Allegro Hand grips. */
import { rodrigues } from '../../math/linear/mat3';
import type { Digit, Grasp } from '../grasp/types';
import { across, facing } from './seat';

const allegroFinger = (f: string, j1 = 1, j2 = 1, j3 = 1): Digit => ({ close: { [`${f}j1`]: j1, [`${f}j2`]: j2, [`${f}j3`]: j3 } });
const allegroFold = (f: string, v: number): Digit => ({ set: { [`${f}j1`]: v, [`${f}j2`]: v, [`${f}j3`]: v } });

export const ALLEGRO: Grasp[] = [
  {
    name: 'power',
    label: 'Power',
    hint: 'A can is brought to the palm: three fingers wrap until each meets it, and the long thumb closes under them',
    shape: { kind: 'cylinder', radius: 0.028, length: 0.13 },
    at: { p: [0, -0.0403, 0.015], R: across(0.15) },
    sizes: [1, 1],
    stand: { at: [-0.05, -0.0403, -0.0208], side: -1 },
    order: [['index', 'middle', 'ring', 'thumb']],
    digits: {
      index: allegroFinger('ff'), middle: allegroFinger('mf'), ring: allegroFinger('rf'),
      thumb: { set: { thj0: 1.5, thj1: 0, thj2: 0.45, thj3: 0.1 }, close: { thj2: 1, thj3: 0.5 } },
    },
  },
  {
    name: 'pinch',
    label: 'Pinch',
    hint: 'Index and thumb tips close on a thin brass pin. Their tips are round, so they meet it on the curve, not on a flat pad',
    shape: { kind: 'pin', radius: 0.003, length: 0.05 },
    at: { p: [0.0413, -0.0902, 0.0152], R: facing([-1, -0.001, -0.018]) },
    stand: { at: [0.021, -0.0902, 0.0118], side: -1 },
    order: [['index', 'thumb']],
    digits: {
      index: allegroFinger('ff', 0.797, 0.862, 0.788),
      thumb: { set: { thj0: 1.396, thj1: -0.105, thj2: 0.7, thj3: -0.16 }, close: { thj2: 1 } },
      middle: allegroFold('mf', 0.6), ring: allegroFold('rf', 0.6),
    },
  },
  {
    name: 'tripod',
    label: 'Tripod',
    hint: 'Thumb, index and middle close on a small ball. The fingers stand wide apart, so they take it from either side',
    shape: { kind: 'ball', radius: 0.016 },
    at: { p: [0.0232, -0.0743, 0.0205], R: rodrigues([1, 0, 0], 0) },
    stand: { at: [0.012, -0.0855, 0.0095], side: -1 },
    order: [['index', 'middle', 'thumb']],
    digits: {
      index: allegroFinger('ff', 0.8, 0.86, 0.79), middle: allegroFinger('mf', 0.81, 0.87, 0.8),
      thumb: { set: { thj0: 1.3, thj1: 0.22, thj2: 0.45, thj3: 0.1 }, close: { thj2: 1, thj3: 0.5 } },
      ring: allegroFold('rf', 0.7),
    },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'The last two joints of each finger curl over a fixed rail and hook it, palm clear: the posts keep the rail where it is',
    shape: { kind: 'bar', radius: 0.011, length: 0.22 },
    at: { p: [0, -0.03, 0.02], R: across(0) },
    stand: { at: [0, -0.03, 0.02], side: -1, posts: [[-0.105, -0.04, 0.02], [0.105, -0.04, 0.02]] },
    order: [['index', 'middle', 'ring']],
    digits: {
      index: { close: { ffj2: 1, ffj3: 1 } }, middle: { close: { mfj2: 1, mfj3: 1 } }, ring: { close: { rfj2: 1, rfj3: 1 } },
    },
  },
];
