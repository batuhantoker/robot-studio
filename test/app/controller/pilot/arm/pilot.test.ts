/** An arm steered by its tool: turning it straight down, and moving it while the turn has no room. */
import { expect, it } from 'vitest';
import { setBase } from '@/app/controller/stage/scene';
import { matVec } from '@/core/math/linear/mat3';
import { dot, norm, sub } from '@/core/math/linear/vec';
import { openStudio } from '../../../../support/studio';

interface Around {
  /** A PUMA stands 0.7 m in front of it. */
  puma?: boolean;
  /** Its wrist turns only this far each way from where it starts (rad). */
  wrist?: number;
}

/** A UR5e whose shoulder lift, elbow and first wrist joint start this far from home, in Pilot. */
async function steered(off: [lift: number, elbow: number, wrist: number], { puma, wrist = Infinity }: Around = {}) {
  const { studio, store, play } = await openStudio('ur5e', ...(puma ? ['puma560'] : [])), { pilot } = studio, s = studio.session!, q = s.home.map((v, i) => v + ([0, ...off][i] ?? 0));
  const put = (x: number) => setBase(store, 'r2', { x, y: 0, yaw: 0 });
  if (puma) put(0.7);
  s.joints = s.joints.map((j, i) => (i > 2 ? { ...j, limits: [Math.max(j.limits[0], q[i] - wrist), Math.min(j.limits[1], q[i] + wrist)] } : j));
  store.set({ q });
  store.set({ mode: 'pilot' });
  const arm = pilot['pilots'].arm.steering, { tool } = arm;
  return {
    pilot, play, put,
    /** How often a joint goes back on the step it made the frame before, over this many: what shaking looks like. */
    shakes(frames: number) {
      let q = [...arm.q], was = q.map(() => 0), times = 0;
      for (let i = 0; i < frames; i++) {
        play(1);
        const step = arm.q.map((v, j) => v - q[j]);
        times += step.filter((v, j) => v * was[j] < 0 && Math.min(Math.abs(v), Math.abs(was[j])) > 1e-4).length;
        [q, was] = [[...arm.q], step];
      }
      return times;
    },
    at: () => tool.at(arm.q).p,
    /** 1 when the tool points straight down, 0 when it is level. */
    down: () => dot(matVec(tool.at(arm.q).R, tool.rig!.tool.approach), [0, 0, -1]),
  };
}

it('turns the tool down where it stands', async () => {
  const { pilot, play, at, down } = await steered([-0.6, 0.9, 1.27]), from = at();
  expect(down()).toBeLessThan(0.01);
  pilot.armDown();
  for (let i = 0; i < 130; i++) {
    play(1);
    expect(norm(sub(at(), from))).toBeLessThan(0.005);
  }
  expect(down()).toBeGreaterThan(0.9999);
});

it('turns it down without shaking from an elbow almost straight', async () => {
  const { pilot, shakes, down } = await steered([-1.2, -1.2, -0.4]);
  pilot.armDown();
  expect(shakes(240)).toBeLessThan(5);
  expect(down()).toBeGreaterThan(0.9999);
});

it('follows a key while it turns, also where the arm cannot do both in full', async () => {
  const { pilot, play, at } = await steered([-1, -0.7, -2.4]), from = at();
  pilot.armDown();
  pilot.sideStep(-1);
  play(60);
  expect(at()[2] - from[2]).toBeGreaterThan(0.04);
});

it('moves on while a turn has no room, evenly, and finishes it where there is some', async () => {
  const { pilot, play, shakes, at, down } = await steered([0, 0, Math.PI / 2]);
  pilot.armDown();
  play(130);
  expect(pilot.armState()!.stop).toMatch(/^Touching/);
  expect(down()).toBeLessThan(0.95);

  const from = at();
  pilot.sideStep(-1);
  expect(shakes(130)).toBeLessThan(5);
  expect(at()[2] - from[2]).toBeGreaterThan(0.2);
  expect(down()).toBeGreaterThan(0.9999);
});

it('turns back for a move that has no room otherwise, and down again where there is some', async () => {
  const { pilot, play, put, at, down } = await steered([-1.1, -0.7, 2.4], { puma: true });
  pilot.armDown();
  play(130);
  expect(pilot.armState()!.stop).toMatch(/^Touching/);
  const from = at(), turned = down();
  pilot.sideStep(1);
  play(90);
  expect(from[2] - at()[2]).toBeGreaterThan(0.2);
  expect(down()).toBeLessThan(turned);
  pilot.sideStep(0);
  put(3);
  play(130);
  expect(down()).toBeGreaterThan(0.9999);
});

it('stays where a key left it when its wrist has no room to turn down there', async () => {
  const { pilot, play, at, down } = await steered([-0.23, -0.59, 0.14], { wrist: 0.25 });
  pilot.armDown();
  pilot.sideStep(-1);
  play(64);
  pilot.sideStep(0);
  play(8);
  const from = at();
  for (let i = 0; i < 130; i++) {
    play(1);
    expect(norm(sub(at(), from))).toBeLessThan(0.012);
  }
  expect(down()).toBeLessThan(0.95);
  expect(pilot.armState()!.stop).toMatch(/at its limit$/);
});
