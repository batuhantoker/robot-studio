/** What the Sharpa Wave grips. */
import { rodrigues } from '../../math/linear/mat3';
import type { Digit, Grasp } from '../grasp/types';
import { across, facing } from './seat';

const sharpaFinger = (f: string, mcp = 1, pip = 1, dip = 0.8): Digit => ({ close: { [`right_${f}_MCP_FE`]: mcp, [`right_${f}_PIP`]: pip, [`right_${f}_DIP`]: dip } });
const sharpaFold = (f: string, mcp: number, pip: number, dip: number): Digit => ({ set: { [`right_${f}_MCP_FE`]: mcp, [`right_${f}_PIP`]: pip, [`right_${f}_DIP`]: dip } });

export const SHARPA: Grasp[] = [
  {
    name: 'power',
    label: 'Power',
    hint: 'A can is brought to the palm: every finger wraps with all three of its links, and the thumb closes over it',
    shape: { kind: 'cylinder', radius: 0.03, length: 0.105 },
    at: { p: [0, -0.051, 0.105], R: across(0.15) },
    sizes: [1, 1],
    stand: { at: [-0.04, -0.051, 0.0687], side: -1 },
    order: [['index', 'middle', 'ring', 'little', 'thumb']],
    digits: {
      index: sharpaFinger('index'), middle: sharpaFinger('middle'), ring: sharpaFinger('ring'), little: sharpaFinger('pinky'),
      thumb: { set: { right_thumb_CMC_FE: 1.5, right_thumb_CMC_AA: 0.02, right_thumb_MCP_FE: -0.26, right_thumb_MCP_AA: -0.33, right_thumb_IP: 0.2 }, close: { right_thumb_CMC_FE: 1, right_thumb_IP: 1 }, stop: { right_thumb_CMC_FE: 1.92 } },
    },
  },
  {
    name: 'pinch',
    label: 'Pinch',
    hint: 'Index and thumb close on a thin brass pin, near its balance point',
    shape: { kind: 'pin', radius: 0.005, length: 0.05 },
    at: { p: [0.033, -0.0791, 0.1346], R: facing([0.431, -0.768, 0.474]) },
    stand: { at: [0.0217, -0.0594, 0.124], side: -1, tip: 0.015 },
    order: [['index', 'thumb']],
    digits: {
      index: sharpaFinger('index', 0.524, 0.698, 0.559),
      thumb: { set: { right_thumb_CMC_FE: 0.75, right_thumb_CMC_AA: 0.349, right_thumb_MCP_FE: -0.14, right_thumb_MCP_AA: -0.349, right_thumb_IP: 0.349 }, close: { right_thumb_CMC_FE: 1 } },
      middle: sharpaFold('middle', 0.53, 0.7, 0.56), ring: sharpaFold('ring', 0.53, 0.7, 0.56), little: sharpaFold('pinky', 0.53, 0.7, 0.56),
    },
  },
  {
    name: 'tripod',
    label: 'Tripod',
    hint: 'Thumb, index and middle close on a small ball, the thumb pad opposite the two fingers',
    shape: { kind: 'ball', radius: 0.014 },
    at: { p: [0.022, -0.078, 0.125], R: rodrigues([1, 0, 0], 0) },
    stand: { at: [0.0101, -0.0849, 0.1226], side: -1 },
    order: [['index', 'middle', 'thumb']],
    digits: {
      index: sharpaFinger('index', 1, 1, 1), middle: sharpaFinger('middle', 1, 1, 1),
      thumb: { set: { right_thumb_CMC_FE: 1.55, right_thumb_CMC_AA: 0.248, right_thumb_MCP_FE: -0.524, right_thumb_MCP_AA: 0.349, right_thumb_IP: 0 }, close: { right_thumb_CMC_FE: 1 } },
      ring: sharpaFold('ring', 0.75, 0.9, 0.7), little: sharpaFold('pinky', 0.75, 0.9, 0.7),
    },
  },
  {
    name: 'hook',
    label: 'Hook',
    hint: 'The last two joints of each finger curl over a fixed rail and hook it, palm clear: the posts keep the rail where it is',
    shape: { kind: 'bar', radius: 0.011, length: 0.17 },
    at: { p: [0, -0.032, 0.12], R: across(0) },
    stand: { at: [0, -0.032, 0.12], side: -1, posts: [[-0.08, 0.002, 0.12], [0.08, 0.002, 0.12]] },
    order: [['index', 'middle', 'ring', 'little']],
    digits: {
      index: { close: { right_index_PIP: 1, right_index_DIP: 0.8 } }, middle: { close: { right_middle_PIP: 1, right_middle_DIP: 0.8 } },
      ring: { close: { right_ring_PIP: 1, right_ring_DIP: 0.8 } }, little: { close: { right_pinky_PIP: 1, right_pinky_DIP: 0.8 } },
    },
  },
];
