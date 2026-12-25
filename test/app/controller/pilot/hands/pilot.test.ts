/** A humanoid's hands in Pilot: moves on offer while it is driven, none once something else is, and jaws that take what is near. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { PilotRig } from '@/app/controller/pilot/ground/rig';
import { HandPilot } from '@/app/controller/pilot/hands/pilot';
import type { PilotInput } from '@/app/controller/pilot/input';
import type { RobotSession } from '@/app/robots/session';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { limbQ } from '@/core/chain/limbs/types';
import { createShelf } from '@/scene/stage/props';
import type { Viewport } from '@/scene/viewport/viewport';
import { humanoid } from '../../../../support/humanoid';

const FRAME = 1 / 60;

/** In Pilot, with jaws from 0 to 60 mm on its right hand, 20 mm open at rest, and a block 30 mm wide lying askew beside it. */
function gripping() {
  let gap = 0.02;
  const { robot, q0 } = humanoid(), limb = robot.limbs.findIndex((l) => l.name === 'right_hand'), l = robot.limbs[limb];
  const rig = { tool: { approach: [0, 0, -1], side: [0, 1, 0], beyond: 0 }, grip: { min: 0, max: 0.06, rest: 0.02, takes: 'sides', deep: 0.04, set: (g: number) => void (gap = g) } };
  const session = { ...robot, home: q0, category: 'humanoid', rigs: robot.limbs.map((_, i) => (i === limb ? rig : null)) } as unknown as RobotSession;
  const stage = new THREE.Group(), setting = new THREE.Group(), overlay = new THREE.Group(), shelf = createShelf(setting, () => 0);
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.05)), hand = new THREE.Vector3(...chainFrames(l.chain, limbQ(l, q0)).tip.p);
  block.userData.prop = { label: 'Block', size: [0.04, 0.03, 0.05] };
  block.position.copy(hand).add(new THREE.Vector3(0.02, 0.01, -0.03));
  block.rotation.z = 0.2;
  stage.add(setting.add(block), overlay);
  stage.updateMatrixWorld(true);
  shelf.stock(setting);
  const hands = new HandPilot({ overlay, props: () => shelf } as unknown as Viewport, {} as PilotInput, () => {});
  hands.enter(session, { drive: { kind: 'legs' }, ready: q0 } as unknown as PilotRig);
  const run = (seconds = 0.5) => { for (let t = 0; t < seconds; t += FRAME) hands.fingers(FRAME); };
  const box = () => (stage.updateMatrixWorld(true), new THREE.Box3().setFromObject(block, true));
  return { hands, run, space: () => (hands.toggleGrip(session, q0), run()), gap: () => gap, hand, box };
}

describe('hands in Pilot', () => {
  it('are offered to a humanoid, and are gone when the next robot has none', () => {
    const { robot, q0 } = humanoid(), session = { ...robot, home: q0, category: 'humanoid', rigs: [] } as unknown as RobotSession;
    const hands = new HandPilot({} as Viewport, {} as PilotInput, () => {});
    hands.enter(session, { drive: { kind: 'legs' }, ready: q0 } as unknown as PilotRig);
    hands.play('wave');
    expect(hands.playing()).toBe('wave');
    expect(hands.state()).toMatchObject({ side: 1, closed: false });
    hands.forget();
    hands.play('wave');
    expect([hands.actions(), hands.playing(), hands.state()]).toEqual([[], null, null]);
  });

  it('open wide, hold a thing between their jaws at its own width, and put it down', () => {
    const { hands, run, space, gap, hand, box } = gripping();
    run();
    expect(gap()).toBeCloseTo(0.06, 9);

    space();
    expect(hands.state()).toMatchObject({ closed: true, holding: 'Block' });
    expect(gap()).toBeCloseTo(0.03, 6);
    // Square to the jaws, and between them.
    expect([box().min.y - hand.y, box().max.y - hand.y]).toEqual([expect.closeTo(-0.015, 6), expect.closeTo(0.015, 6)]);
    expect(box().max.z).toBeGreaterThan(hand.z);

    space();
    expect(hands.state()).toMatchObject({ closed: false, holding: null });
    expect(gap()).toBeCloseTo(0.06, 9);
    expect(box().min.z).toBeCloseTo(0, 6);

    // With nothing near they shut all the way, and are back at rest once Pilot is left.
    space();
    expect([hands.state()!.holding, gap()]).toEqual([null, 0]);
    hands.exit();
    expect(gap()).toBe(0.02);
  });
});
