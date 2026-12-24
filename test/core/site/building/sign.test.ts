import { describe, expect, it } from 'vitest';
import { sign } from '@/core/site/building/sign';
import type { Kind } from '@/core/site/kind';
import { made } from '@/core/site/kinds';
import { topOf } from '@/core/site/solids';
import type { Settings } from '@/core/site/types';

const kind: Kind = sign, WHAT = ['robot', 'entry', 'helmet', 'eyes', 'left', 'right'], SIZES = ['0.2', '0.3', '0.4', '0.6'];
const solids = (set: Settings) => kind.solids(made(kind, { set }));

describe('a safety sign', () => {
  it('hangs flat on a wall, its middle as high as it is set', () => {
    for (const what of WHAT) for (const size of SIZES) {
      const [plate, ...more] = solids({ what, size, on: 'wall', height: 2 });
      expect([more.length, plate.at.x - plate.size[0] / 2, (plate.at.z + topOf(plate)) / 2, Math.max(plate.size[1], plate.size[2])]).toEqual([0, expect.closeTo(0, 9), expect.closeTo(2, 9), Number(size)]);
    }
  });

  it('stands on a pole that ends behind it', () => {
    for (const what of WHAT) for (const size of SIZES) {
      const [pole, plate] = solids({ what, size });
      expect([pole.at.z, topOf(pole) > plate.at.z, topOf(pole) < topOf(plate), plate.at.x - plate.size[0] / 2 > pole.size[0] / 2]).toEqual([0, true, true, true]);
    }
  });
});
