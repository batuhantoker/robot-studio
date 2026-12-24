/** What the SoftHands grip, the Pisa/IIT one and qbrobotics' second: a synergy closes the whole hand. */
import { rodrigues } from '../../math/linear/mat3';
import type { Grasp } from '../grasp/types';
import { across } from './seat';

/** One tendon closes every finger together, so nothing can finish after the first contact. */
export const PISA: Grasp[] = [
  {
    name: 'power',
    label: 'Ball',
    hint: 'One tendon closes all five fingers together, so they stop at the first contact: ring and thumb touch, the others end about 3 mm short. The real hand\'s tendon would finish the wrap; this one-motor model cannot',
    shape: { kind: 'ball', radius: 0.058 },
    at: { p: [0.0033, -0.0717, 0.1847], R: rodrigues([1, 0, 0], 0) },
    sizes: [1, 1],
    stand: { at: [0.0033, -0.0717, 0.1267], side: -1 },
    order: [['hand']],
    touch: ['ring', 'thumb'],
    digits: { hand: { close: { synergy: 1 } } },
  },
];

/** The second synergy's slide, set before closing, is what lets all five fingers reach. */
export const QB: Grasp[] = [
  {
    name: 'power',
    label: 'Ball',
    hint: 'The tendon closes the fingers round a ball, with a touch of the second synergy so all five arrive: four touch, the middle ends under 1 mm off. The second synergy is a model, not a measurement',
    shape: { kind: 'ball', radius: 0.055 },
    at: { p: [-0.0133, -0.0888, 0.1212], R: rodrigues([1, 0, 0], 0) },
    sizes: [1, 1],
    stand: { at: [-0.0133, -0.0888, 0.0662], side: -1 },
    order: [['hand']],
    touch: ['index', 'little', 'thumb'],
    digits: { hand: { set: { slide: -0.114 }, close: { synergy: 1 } } },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'The synergy curls the fingers over a fixed rail: the little finger touches, the others end about 2 mm short, and the posts keep the rail where it is',
    shape: { kind: 'bar', radius: 0.009, length: 0.17 },
    at: { p: [0, -0.024, 0.1429], R: across(0) },
    sizes: [1, 1],
    stand: { at: [0, -0.024, 0.1429], side: -1, posts: [[-0.08, 0.002, 0.1429], [0.08, 0.002, 0.1429]] },
    order: [['hand']],
    touch: ['little'],
    digits: { hand: { close: { synergy: 1 } } },
  },
];

/** The left model is not quite the right one's mirror, and a fit this close feels the difference. */
export const QB_LEFT_POWER: Partial<Grasp> = {
  at: { p: [0.0142, -0.0903, 0.123], R: rodrigues([1, 0, 0], 0) },
  stand: { at: [0.0142, -0.0903, 0.068], side: 1 },
  digits: { hand: { set: { slide: -0.126 }, close: { synergy: 1 } } },
  touch: ['ring', 'little'],
};
