/** Arms on a stand: whoever asks for their floor finds it that much lower. */
import { expect, it } from 'vitest';
import type { RobotSession } from '@/app/robots/session';
import { raise } from '@/app/robots/stand';

const robot = (base = 'fixed') => ({ base, assembly: { floorZ: -0.1 }, collision: { opts: { floor: { z: -0.1 } } } }) as unknown as RobotSession;
const floors = ({ assembly, collision }: RobotSession) => [assembly.stand, assembly.floorZ, collision!.opts.floor!.z].map((v) => v && Math.round(v * 1e6) / 1e6);

it('is put on one, on a higher one, and down again, and says when nothing changes', () => {
  const s = robot();
  expect([raise(s, 0.5), floors(s)]).toEqual([true, [0.5, -0.6, -0.6]]);
  expect([raise(s, 0.5), floors(s)]).toEqual([false, [0.5, -0.6, -0.6]]);
  expect([raise(s, 0.7), floors(s)]).toEqual([true, [0.7, -0.8, -0.8]]);
  expect([raise(s), floors(s)]).toEqual([true, [0, -0.1, -0.1]]);
});

it('is on none when it was never put on one, or drives or walks', () => {
  for (const s of [robot(), robot('mobile'), robot('floating')]) expect([raise(s, s.base === 'fixed' ? 0 : 0.5), floors(s)]).toEqual([false, [undefined, -0.1, -0.1]]);
});
