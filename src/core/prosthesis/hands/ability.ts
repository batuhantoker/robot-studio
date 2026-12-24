/** What the PSYONIC Ability Hand grips, as a right hand: the table mirrors it for the left. */
import { rodrigues } from '../../math/linear/mat3';
import type { Digit, Grasp } from '../grasp/types';
import { across, facing } from './seat';

const close = (motor: string): Digit => ({ close: { [motor]: 1 } });

/** Each finger is one motor through a four-bar, so it stops as a whole at its first contact. */
export const ABILITY: Grasp[] = [
  {
    name: 'power',
    label: 'Power',
    hint: 'A can is brought to the palm: each finger closes until it meets it, and the thumb rotates under and presses up',
    shape: { kind: 'cylinder', radius: 0.026, length: 0.11 },
    at: { p: [0, -0.0363, 0.095], R: across(0.35) },
    sizes: [1, 1],
    stand: { at: [-0.04, -0.0363, 0.0527], side: -1, tip: 0.015 },
    order: [['index', 'middle', 'ring', 'pinky', 'thumb']],
    digits: {
      index: close('index'), middle: close('middle'), ring: close('ring'), pinky: close('pinky'),
      thumb: { set: { thumb_rotator: -1.654, thumb_flexor: 0 }, close: { thumb_flexor: 1 } },
    },
  },
  {
    name: 'pinch',
    label: 'Pinch',
    hint: 'Thumb tip and index close on a thin brass pin. Two thumb joints cannot lay the pads flat, so it meets the pin edge on',
    shape: { kind: 'pin', radius: 0.0038, length: 0.05 },
    at: { p: [0.0246, -0.0547, 0.1185], R: facing([-0.673, -0.739, -0.044]) },
    stand: { at: [0.0111, -0.0695, 0.1138], side: -1 },
    order: [['index', 'thumb']],
    digits: {
      index: close('index'),
      thumb: { set: { thumb_rotator: -1.25, thumb_flexor: 0.45 }, close: { thumb_flexor: 1 } },
      middle: { set: { middle: 1.15 } }, ring: { set: { ring: 1.3 } }, pinky: { set: { pinky: 1.4 } },
    },
  },
  {
    name: 'chuck',
    label: 'Chuck',
    hint: 'Thumb, index and middle close on a small ball, as a drill chuck grips',
    shape: { kind: 'ball', radius: 0.015 },
    at: { p: [0.015, -0.059, 0.115], R: rodrigues([1, 0, 0], 0) },
    stand: { at: [0.0014, -0.059, 0.1087], side: -1 },
    order: [['index', 'middle', 'thumb']],
    digits: {
      index: close('index'), middle: close('middle'),
      thumb: { set: { thumb_rotator: -1.59, thumb_flexor: 0.1 }, close: { thumb_flexor: 1 } },
      ring: { set: { ring: 1.2 } }, pinky: { set: { pinky: 1.3 } },
    },
  },
  {
    name: 'key',
    label: 'Key',
    hint: 'The fingers fold, and the thumb swings round and clamps the bow against the side of the index, the blade clear of the fist',
    shape: { kind: 'key', bow: 0.013, blade: [0.044, 0.0085], thick: 0.0024 },
    at: { p: [0.03456, -0.0564, 0.114], R: [0, 0, 1, 0, -1, 0, 1, 0, 0] },
    stand: { at: [0.03456, -0.072, 0.1097], side: -1 },
    order: [['thumb']],
    touch: ['index', 'thumb'],
    digits: {
      index: { set: { index: 1.25 } }, middle: { set: { middle: 1.39 } }, ring: { set: { ring: 1.39 } }, pinky: { set: { pinky: 1.39 } },
      thumb: { set: { thumb_rotator: -0.345, thumb_flexor: 0 }, close: { thumb_flexor: 1 } },
    },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'Fingers curl over a fixed rail and hook it, thumb out of the way: the posts keep the rail where it is',
    shape: { kind: 'bar', radius: 0.011, length: 0.17 },
    at: { p: [0, -0.025, 0.105], R: across(0) },
    stand: { at: [0, -0.025, 0.105], side: -1, posts: [[-0.08, -0.04, 0.105], [0.08, -0.04, 0.105]] },
    order: [['index', 'middle', 'ring', 'pinky']],
    digits: { index: close('index'), middle: close('middle'), ring: close('ring'), pinky: close('pinky') },
  },
];
