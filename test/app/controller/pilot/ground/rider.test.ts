/** Driving a robot and moving its arm in the same moment: one built from parts, and one that rolls and came with arms. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { setBase } from '@/app/controller/stage/scene';
import { norm, sub } from '@/core/math/linear/vec';
import { type Parts, stageBuilt, stageFromLibrary } from '../../../../support/built';
import { pack } from '../../../../support/pack';
import { FRAME } from '../../../../support/studio';

/** In Pilot, with its arm in a pose other than home if one is given, and a UR5e beside it if a place is. */
async function riding(parts: Parts, pose = (home: number[]) => home, near?: { x: number; y: number }) {
  const stage = await stageBuilt(...parts), { studio, store, settle, s, arm } = stage, { pilot } = studio;
  if (near) {
    studio.addRobot('preset:ur5e');
    await settle();
    setBase(store, 'r2', { ...near, yaw: 0 });
    studio.take('main');
    await settle();
  }
  const q = [...s.home];
  pose(arm.map((i) => s.home[i])).forEach((v, k) => (q[arm[k]] = v));
  store.set({ q });
  store.set({ mode: 'pilot' });
  const { steering } = pilot['pilots'].ground.rider;
  return {
    ...stage, pilot, steering,
    tool: () => steering.tool.at(steering.q).p,
    of: (joints: number[], pose = steering.q) => joints.map((i) => pose[i]),
    /** Play on, and count the frames in which it touches itself, the floor or another robot. */
    touching(seconds: number) {
      let frames = 0;
      for (let t = 0; t < seconds; t += FRAME) {
        stage.play(1);
        if (s.collision!.hit(steering.q) || s.neighbours?.(steering.q, pilot.pose).length) frames++;
      }
      return frames;
    },
  };
}

const HUSKY: Parts = ['armor-husky', 'ur5e', 'parallel'], B2: Parts = ['armor-unitree-b2', 'armor-unitree-z1', 'parallel'];

describe.skipIf(!pack)('an arm on a robot that drives', () => {
  it.each([HUSKY, B2])('on %s, %s moves its tool while the robot drives and turns', async (...parts) => {
    const { pilot, tool, touching, of, base } = await riding(parts), [from, stood] = [tool(), of(base)];
    pilot.steer(-0.5, 1);
    pilot.nudge([0, 1, 1]);
    expect(touching(1.5)).toBe(0);
    expect(Math.hypot(pilot.pose.x, pilot.pose.y)).toBeGreaterThan(0.3);
    expect(pilot.pose.yaw).toBeGreaterThan(0.2);
    expect(norm(sub(tool(), from))).toBeGreaterThan(0.08);
    expect(of(base)).not.toEqual(stood);
  });

  it.each([HUSKY, B2])('on %s, %s stays as it is while only the robot moves', async (...parts) => {
    const { pilot, touching, of, arm } = await riding(parts), held = of(arm);
    pilot.steer(0.5, 1);
    expect(touching(1)).toBe(0);
    of(arm).forEach((v, i) => expect(v).toBeCloseTo(held[i], 9));
  });

  it('stops at the deck, says so, and comes away again', async () => {
    const { pilot, tool, touching } = await riding(HUSKY, ([pan, ...rest]) => [pan + 2.2, ...rest]);
    pilot.running = true;
    pilot.nudge([0, 0, -1]);
    expect(touching(3)).toBe(0);
    expect(pilot.armState()!.stop).toMatch(/^Touching/);
    const [, , low] = tool();
    pilot.nudge([0, 0, 1]);
    expect(touching(1)).toBe(0);
    expect(tool()[2]).toBeGreaterThan(low + 0.1);
  });

  // From each of these, joints that simply turn back end up against the body.
  it.each([[-1.38, 2.53, -1.52, -1.24, 0.56, -0.97], [-0.44, 0.37, -0.48, 0.12, -0.67, 2.55], [-0.73, 1.61, -0.8, 1.22, -1.12, -1.33]])('folds home round what is in the way, while the robot walks on', async (...from) => {
    const { pilot, touching, of, arm, s } = await riding(B2, () => from);
    pilot.steer(0, 1);
    pilot.armHome();
    expect(touching(5)).toBe(0);
    of(arm).forEach((v, i) => expect(v).toBeCloseTo(s.home[arm[i]], 2));
    expect(pilot.pose.x).toBeGreaterThan(1);
  });

  it('stops where its arm would run into another robot, before its body does', async () => {
    const { pilot, touching } = await riding(HUSKY, undefined, { x: 2, y: 0 });
    pilot.steer(0, 1);
    pilot.nudge([1, 0, 0]);
    expect(touching(4)).toBe(0);
    expect(pilot.pose.x).toBeGreaterThan(0.5);
    expect(pilot.pose.x).toBeLessThan(1.6);
    expect(pilot.blockedBy).toMatch(/^arm_.*UR5e/);
  });

  it('holds its tool off another robot while it stands still', async () => {
    // The stand-in camera looks along y: that is the way the tool goes.
    const { pilot, tool, touching } = await riding(HUSKY, undefined, { x: 0.7, y: 0.6 }), [, from] = tool();
    pilot.nudge([1, 0, -0.8]);
    expect(touching(4)).toBe(0);
    expect(tool()[1]).toBeGreaterThan(from + 0.1);
    expect(pilot.armState()!.stop).toMatch(/^Touching: .*UR5e/);
  });

  it('keeps its arm out of the scenery, which the base alone would pass under', async () => {
    const { pilot, studio, touching, tool } = await riding(HUSKY), at = 1.4;
    // A beam across the way, above the deck.
    studio.viewport.sceneryHit = (ray) => {
      const point = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(-1, 0, 0), at - pilot.pose.x), new THREE.Vector3());
      return point && point.z > 0.5 ? { point, top: false } : null;
    };
    pilot.steer(0, 1);
    expect(touching(4)).toBe(0);
    expect(pilot.pose.x + tool()[0]).toBeGreaterThan(at - 0.15);
    expect(pilot.pose.x + tool()[0]).toBeLessThan(at);
  });

  it('stops at a post that would come between two of its joints, whichever of the two moves', async () => {
    const { pilot, studio, touching, tool } = await riding(HUSKY), [, side] = tool();
    // Ahead of its wrist, above the deck; later beside its forearm.
    let post = [1.1, 0.07];
    studio.viewport.sceneryHit = (ray) => {
      const [x, y] = [post[0] - pilot.pose.x, post[1]], box = new THREE.Box3(new THREE.Vector3(x - 0.02, y - 0.02, 0.9), new THREE.Vector3(x + 0.02, y + 0.02, 2));
      const point = box.containsPoint(ray.origin) ? null : ray.intersectBox(box, new THREE.Vector3());
      return point && { point, top: false };
    };
    pilot.steer(0, 1);
    touching(2);
    pilot.steer(0, 0);
    expect(pilot.pose.x).toBeGreaterThan(0.3);
    expect(pilot.pose.x).toBeLessThan(0.47);
    post = [pilot.pose.x + 0.45, 0.1];
    pilot.nudge([1, 0, 0]);
    touching(2);
    const [, held] = tool();
    expect(pilot.armState()!.stop).toBe('Touching: scenery');
    expect(held).toBeGreaterThan(side + 0.05);
    expect(held).toBeLessThan(side + 0.25);
    pilot.nudge([-1, 0, 0]);
    touching(1);
    expect(tool()[1]).toBeLessThan(held - 0.1);
  });

  it('is left as it was moved, on a base that stands as before', async () => {
    const { pilot, store, touching, of, arm, base, s } = await riding(B2);
    pilot.steer(0, 1);
    pilot.nudge([0, 1, 1]);
    touching(1);
    const moved = of(arm);
    store.set({ mode: 'pose' });
    expect(of(arm, store.state.q)).toEqual(moved);
    expect(of(base, store.state.q)).toEqual(of(base, s.home));
  });
});

describe.skipIf(!pack)('a robot that rolls and came with arms', () => {
  // Stretch stands with its arm stowed, too close to its base to move; its lift goes straight up. Nori's wrists come to their limits.
  it.each([['armor-nori-a3', 2, 0.1], ['armor-hello-robot-stretch-3', 1, 0.005]])('%s works its own grippers, on %i arms, as it drives', async (id, arms, aside) => {
    const { studio, store, s, play } = await stageFromLibrary(id), { pilot } = studio;
    store.set({ mode: 'pilot' });
    const { steering } = pilot['pilots'].ground.rider, jaws = steering['gripper'], tool = () => steering.tool.at(steering.q).p;
    expect(pilot.armState()).toMatchObject({ grips: true, arms });
    for (let k = 0; k < arms; k++) {
      const { min, max } = jaws.grip!, from = tool(), x = pilot.pose.x;
      for (const gap of [min, max, min, max]) {
        pilot.armGrip();
        play(50);
        expect(jaws['gap']).toBeCloseTo(gap, 9);
      }
      pilot.steer(0, 1);
      pilot.nudge([0, 0, 1]);
      play(150);
      pilot.steer(0, 0);
      pilot.nudge(null);
      play(10);
      const [x1, y1, z1] = tool();
      expect(z1).toBeGreaterThan(from[2] + 0.2);
      expect(Math.hypot(x1 - from[0], y1 - from[1])).toBeLessThan(aside);
      expect(pilot.pose.x).toBeGreaterThan(x + 0.1);
      expect(s.collision!.hit(steering.q)).toBeNull();
      pilot.armNext();
      play(1);
    }
    const left = [...steering.q];
    store.set({ mode: 'pose' });
    for (const i of s.rigs.flatMap((r, l) => (r?.grip ? s.limbs[l].index : []))) expect(store.state.q[i]).toBe(left[i]);
  });
});
