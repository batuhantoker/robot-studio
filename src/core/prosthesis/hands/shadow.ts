/** What the Shadow hand grips, as a right hand: the table mirrors it for the left. */
import { rodrigues } from '../../math/linear/mat3';
import type { Digit, Grasp } from '../grasp/types';
import { across, facing } from './seat';

const shadowFinger = (f: string, j3 = 1, j0 = 2): Digit => ({ close: { [`rh_${f}J3`]: j3, [`rh_${f}J0`]: j0 }, stop: { [`rh_${f}J3`]: 1.45, [`rh_${f}J0`]: 2.6 } });
const shadowFold = (f: string, j3: number, j0: number): Digit => ({ set: { [`rh_${f}J3`]: j3, [`rh_${f}J0`]: j0 } });

/** Thumb in the plane of the palm, so an object can come in past it. */
const SHADOW_OPEN = { rh_THJ4: 0 };

export const SHADOW: Grasp[] = [
  {
    name: 'power',
    label: 'Power',
    hint: 'A can is brought to the palm: the fingers wrap until each meets it, and the thumb locks over towards them',
    open: SHADOW_OPEN,
    // A slimmer can brings the thumb onto the fingers; a fatter one meets the thumb on its way across.
    sizes: [1, 1],
    shape: { kind: 'cylinder', radius: 0.023, length: 0.1 },
    at: { p: [-0.016, -0.0455, 0.31], R: across(0.2) },
    stand: { at: [-0.05, -0.0455, 0.2798], side: -1 },
    order: [['index', 'middle', 'ring', 'little', 'thumb']],
    digits: {
      index: shadowFinger('FF'), middle: shadowFinger('MF'), ring: shadowFinger('RF'), little: shadowFinger('LF'),
      thumb: { set: { rh_THJ5: 0, rh_THJ4: 1.22, rh_THJ3: 0.2, rh_THJ2: -0.3, rh_THJ1: -0.1 }, close: { rh_THJ2: 0.4, rh_THJ1: 1 } },
    },
  },
  {
    name: 'pinch',
    label: 'Pinch',
    hint: 'Index and thumb meet pad to pad on a thin brass pin, near its balance point, on one line through it',
    open: SHADOW_OPEN,
    shape: { kind: 'pin', radius: 0.0038, length: 0.05 },
    at: { p: [0.0343, -0.0903, 0.3291], R: facing([-0.927, -0.157, -0.341]) },
    stand: { at: [0.0176, -0.0931, 0.3192], side: -1 },
    order: [['index', 'thumb']],
    digits: {
      index: { close: { rh_FFJ4: 0.3, rh_FFJ3: 1.4, rh_FFJ0: 0.6 }, stop: { rh_FFJ4: 0.3, rh_FFJ3: 1.45, rh_FFJ0: 2.6 } },
      thumb: { set: { rh_THJ5: 0.7, rh_THJ4: 1.186, rh_THJ3: -0.06, rh_THJ2: -0.698, rh_THJ1: -0.262 }, close: { rh_THJ5: 1, rh_THJ3: -0.17 } },
      middle: { set: { rh_MFJ4: 0.3, rh_MFJ3: 1.3, rh_MFJ0: 0.75 } }, ring: { set: { rh_RFJ4: -0.2, rh_RFJ3: 1.25, rh_RFJ0: 0.9 } }, little: { set: { rh_LFJ4: -0.1, rh_LFJ3: 1.2, rh_LFJ0: 1 } },
    },
  },
  {
    name: 'tripod',
    label: 'Tripod',
    hint: 'Thumb, index and middle close on a small ball, the thumb pad opposite the two fingers',
    open: SHADOW_OPEN,
    shape: { kind: 'ball', radius: 0.014 },
    at: { p: [0.027, -0.085, 0.345], R: rodrigues([1, 0, 0], 0) },
    stand: { at: [0.0183, -0.0937, 0.3383], side: -1 },
    order: [['index', 'middle', 'thumb']],
    digits: {
      index: shadowFinger('FF', 1.3, 0.7), middle: shadowFinger('MF', 1.3, 0.7),
      thumb: { set: { rh_THJ5: 0.864, rh_THJ4: 1.222, rh_THJ3: -0.163, rh_THJ2: -0.698, rh_THJ1: -0.262 }, close: { rh_THJ5: 1, rh_THJ3: -0.2 } },
      ring: shadowFold('RF', 1.2, 0.9), little: shadowFold('LF', 1.2, 1),
    },
  },
  {
    name: 'key',
    label: 'Key',
    hint: 'The index curls and its side becomes the anvil: the thumb clamps the bow against it, the blade clear of the fist',
    open: SHADOW_OPEN,
    shape: { kind: 'key', bow: 0.013, blade: [0.044, 0.0085], thick: 0.0024 },
    at: { p: [0.0438, -0.1044, 0.345], R: [0, 0, 1, 0, -1, 0, 1, 0, 0] },
    stand: { at: [0.0438, -0.118, 0.3407], side: -1 },
    order: [['index', 'thumb']],
    digits: {
      index: { set: { rh_FFJ3: 1.2, rh_FFJ0: 2 }, close: { rh_FFJ4: -1 } },
      middle: shadowFold('MF', 1.2, 2), ring: shadowFold('RF', 1.2, 2), little: shadowFold('LF', 1.2, 2),
      thumb: { set: { rh_THJ5: -0.21, rh_THJ4: 0.71, rh_THJ3: -0.2, rh_THJ2: -0.3, rh_THJ1: -0.1 }, close: { rh_THJ2: 1, rh_THJ1: 0.4 } },
    },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'Fingers curl over a fixed rail and hook it, palm clear and thumb relaxed: the posts keep the rail where it is',
    open: SHADOW_OPEN,
    shape: { kind: 'bar', radius: 0.011, length: 0.2 },
    at: { p: [0, -0.034, 0.37], R: across(0) },
    stand: { at: [0, -0.034, 0.37], side: -1, posts: [[-0.094, -0.046, 0.37], [0.094, -0.046, 0.37]] },
    order: [['index', 'middle', 'ring', 'little']],
    digits: {
      index: { close: { rh_FFJ0: 2 }, stop: { rh_FFJ0: 2.9 } },
      middle: { close: { rh_MFJ0: 2 }, stop: { rh_MFJ0: 2.9 } },
      ring: { close: { rh_RFJ0: 2 }, stop: { rh_RFJ0: 2.9 } },
      little: { close: { rh_LFJ0: 2 }, stop: { rh_LFJ0: 2.9 } },
      thumb: { set: { rh_THJ5: 0.6, rh_THJ4: 0.1, rh_THJ2: 0.25, rh_THJ1: 0.7 } },
    },
  },
];
