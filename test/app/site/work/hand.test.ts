/** What makes a loaded robot one that can work on a stage. */
import { fromLibrary } from '../../../support/built';
import { openStudio } from '../../../support/studio';
import { describe, expect, it } from 'vitest';
import { type Hand, handOf } from '@/app/site/work/hand';
import { rodrigues } from '@/core/math/linear/mat3';
import type { Vec3 } from '@/core/math/linear/vec';
import type { Solid } from '@/core/site/kind';
import { endOf } from '@/core/site/robots/arm/upright';
import { pack } from '../../../support/pack';

const at = { R: rodrigues([0, 0, 1], Math.PI / 2), p: [2, 1, 0.5] as Vec3 };
const box = (x: number, y: number, z: number): Solid => ({ part: 'box', shape: 'box', at: { x, y, z, yaw: 0 }, size: [0.2, 0.2, 0.2] });
const robot = async (id: string) => (await openStudio(id)).studio.session!;

describe('an arm that holds things', () => {
  it('works with its own joints and tool from where it stands, and says what it can lift where that is known', async () => {
    const s = await robot('iiwa14'), { arm, rig, whole, own } = handOf(s, at) as Hand;
    expect([arm.base, arm.lifts, rig, arm.others]).toEqual([at, null, s.rigs[0], undefined]);
    expect(own(whole(arm.ready))).toEqual(arm.ready);
    expect(Math.abs(endOf(arm, arm.ready).lean)).toBeLessThan(1e-3);
    expect(arm.grip.max).toBe(s.rigs[0]!.grip!.max);
    expect([handOf(await robot('scara'), at)].map((h) => (h as Hand).arm.grip.takes)).toEqual(['top']);
  });

  it('touches what is in its way there and nothing else, with all that is drawn of it', async () => {
    const { arm } = handOf(await robot('iiwa14'), at) as Hand, [x, y, z] = endOf(arm, arm.ready).p, hits = (...solids: Solid[]) => arm.touches(arm.ready, solids, arm.grip.max);
    // The stage has it turned a quarter, 0.5 m up.
    expect(hits(box(at.p[0] - y, at.p[1] + x, at.p[2] + z - 0.1))).toBe(true);
    expect(hits(box(at.p[0], at.p[1], at.p[2] + 0.1))).toBe(true);
    expect(hits(box(at.p[0] + x, at.p[1] - y, at.p[2] + z - 0.1), box(9, 9, 0))).toBe(false);
    expect(hits()).toBe(false);
  });
});

it('doesn’t take what it holds through itself, but may touch it with its tool', async () => {
  const { arm } = handOf(await robot('iiwa14'), at) as Hand, [x, y, z] = endOf(arm, arm.ready).p, hits = (held: Solid) => arm.touches(arm.ready, [], arm.grip.max, held);
  expect(hits(box(at.p[0] - y, at.p[1] + x, at.p[2] + z - 0.2))).toBe(false);
  expect(hits(box(at.p[0], at.p[1], at.p[2] + 0.4))).toBe(true);
});

it('is none without a tool that holds, and none that can’t point it straight down', async () => {
  expect(handOf(await robot('planar_3r'), at)).toBe('Has no tool to work with');
  const s = await robot('scara');
  expect(handOf({ ...s, collision: { ...s.collision, hit: () => ({ a: 'x', b: 'y' }) } } as unknown as typeof s, at)).toBe('Can’t point its tool straight down');
});

it.skipIf(!pack)('has other ways to stand where its tool takes things by their top, each with the tool straight down', async () => {
  const { arm } = handOf(await fromLibrary('armor-abb-irb6640', 'panel_gripper'), at) as Hand, all = arm.others!;
  expect([all.length > 0, arm.grip.takes, arm.grip.cups!.length, arm.grip.gives! > 0.03]).toEqual([true, 'top', 6, true]);
  for (const q of all) expect([endOf(arm, q).lean < 1e-3, Math.max(...q.map((v, i) => Math.abs(v - arm.ready[i]))) > 0.5]).toEqual([true, true]);
  expect(arm.others).toBe(all);
});

it.skipIf(!pack)('has its cups touch nothing where a panel has pushed them in, and stand out again without one', async () => {
  const { arm } = handOf(await fromLibrary('armor-abb-irb6640', 'panel_gripper'), at) as Hand, [x, y, z] = endOf(arm, arm.ready).p, flat = (deep: number) => arm.grip.cups!.map(() => deep);
  // A plate right under it, 2 cm into the cups.
  const plate: Solid = { part: 'plate', shape: 'box', at: { x: at.p[0] - y, y: at.p[1] + x, z: at.p[2] + z + 0.01, yaw: 0 }, size: [1.2, 1.2, 0.01] }, hits = (deep?: readonly number[]) => arm.touches(arm.ready, [plate], 0, undefined, undefined, deep);
  expect([hits(), hits(flat(-0.04)), hits(flat(0)), hits()]).toEqual([true, false, true, true]);
});

it.skipIf(!pack)('rests its cups on goods beside the one it holds that are as high, and on none that are higher', async () => {
  const { arm } = handOf(await fromLibrary('armor-kuka-kr16', 'vacuum_pad'), at) as Hand, [x, y, z] = endOf(arm, arm.ready).p;
  const beside = (above: number): Solid => ({ ...box(at.p[0] - y, at.p[1] + x, at.p[2] + z - 0.2 + above) }), hits = (above: number, gap: number) => arm.touches(arm.ready, [beside(above)], gap);
  expect([hits(0, arm.grip.max), hits(0, 0), hits(0.006, 0)]).toEqual([false, false, true]);
});
