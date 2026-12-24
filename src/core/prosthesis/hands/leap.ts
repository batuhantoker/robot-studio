/** What the LEAP Hand grips. */
import type { Digit, Grasp } from '../grasp/types';
import { across, facing } from './seat';

const leapFinger = (f: string, mcp = 1, pip = 1, dip = 1): Digit => ({ close: { [`${f}_mcp`]: mcp, [`${f}_pip`]: pip, [`${f}_dip`]: dip } });
const leapFold = (f: string, mcp: number, pip: number, dip: number): Digit => ({ set: { [`${f}_mcp`]: mcp, [`${f}_pip`]: pip, [`${f}_dip`]: dip } });

/** Its fingers stand 46 mm apart, too wide for three pads round a small ball, so it offers no tripod. */
export const LEAP: Grasp[] = [
  {
    name: 'power',
    label: 'Power',
    hint: 'A can is brought to the palm: three fingers wrap until each meets it, and the thumb closes over it from below',
    shape: { kind: 'cylinder', radius: 0.026, length: 0.13 },
    at: { p: [-0.036, -0.0552, 0], R: across(0.15) },
    sizes: [1, 1],
    stand: { at: [-0.085, -0.0552, -0.0335], side: -1 },
    order: [['index', 'middle', 'ring', 'thumb']],
    digits: {
      index: leapFinger('if'), middle: leapFinger('mf'), ring: leapFinger('rf'),
      thumb: { set: { th_cmc: 0.514, th_axl: 0.467, th_mcp: 0.6, th_ipl: 0.3 }, close: { th_mcp: 1, th_ipl: 0.5 } },
    },
  },
  {
    name: 'pinch',
    label: 'Pinch',
    hint: 'Index and thumb close on a thin brass pin, meeting it on the corners of their square tips',
    shape: { kind: 'pin', radius: 0.005, length: 0.05 },
    at: { p: [0.0295, -0.098, 0.0007], R: facing([0.623, -0.611, 0.488]) },
    stand: { at: [0.0407, -0.109, 0.0045], side: -1 },
    order: [['index', 'thumb']],
    digits: {
      index: leapFinger('if', 0.958, 0.69, 0.838),
      thumb: { set: { th_cmc: 0.465, th_axl: 0.465, th_mcp: 0.65, th_ipl: 0.27 }, close: { th_mcp: 1 } },
      middle: leapFold('mf', 0.6, 0.4, 0.5), ring: leapFold('rf', 0.6, 0.4, 0.5),
    },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'The last two joints of each finger curl over a fixed rail and hook it, palm clear: the posts keep the rail where it is',
    shape: { kind: 'bar', radius: 0.011, length: 0.24 },
    at: { p: [-0.044, -0.047, 0.01], R: across(0) },
    stand: { at: [-0.044, -0.047, 0.01], side: -1, posts: [[-0.158, -0.075, 0.01], [0.07, -0.075, 0.01]] },
    order: [['index', 'middle', 'ring']],
    digits: {
      index: { close: { if_pip: 1, if_dip: 1 } }, middle: { close: { mf_pip: 1, mf_dip: 1 } }, ring: { close: { rf_pip: 1, rf_dip: 1 } },
    },
  },
];
