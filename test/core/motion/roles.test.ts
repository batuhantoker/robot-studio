/** Which joints are the arm a base carries. */
import { expect, it } from 'vitest';
import type { Limb } from '@/core/chain/limbs/types';
import { carriedArm } from '@/core/motion/roles';

const limb = (index: number[], role?: 'arm') => ({ index, role }) as Limb;

it('takes the joints of the limbs a build calls its arm, each once', () => {
  expect(carriedArm([limb([0]), limb([1]), limb([2, 3, 4], 'arm'), limb([2, 3, 5], 'arm')])).toEqual([2, 3, 4, 5]);
});

it('finds none on a robot that was not built from parts', () => {
  expect(carriedArm([limb([0, 1, 2]), limb([3])])).toEqual([]);
});
