/** Which joints the tool of an arm moves. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { ArmTool } from '@/app/controller/pilot/arm/tool';
import type { RobotSession } from '@/app/robots/session';
import { identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';

const at = (p: Vec3) => ({ ...identityTransform(), p });

/** A mounted arm whose model lists two chains: to its last link, and one joint further to the flange with the gripper. */
function linked(): RobotSession {
  const joints = Array.from({ length: 6 }, (_, i) => ({
    name: `j${i}`, type: 'hinge' as const, fixed: at([0, 0, 0.2]), axis: (i % 2 ? [0, 1, 0] : [0, 0, 1]) as Vec3, limits: [-2, 2] as [number, number], q0: 0,
  }));
  const limbs = [5, 6].map((n) => ({
    name: `chain ${n}`, role: 'arm', index: joints.slice(0, n).map((_, i) => i),
    chain: { name: '', base: identityTransform(), joints: joints.slice(0, n), tip: at([0, 0, 0.1]), masses: [], gravity: [0, 0, -9.81] },
  }));
  return { category: 'mobile', joints, limbs, home: joints.map(() => 0.3), qposAdr: joints.map((_, i) => i), rigs: [null, null] } as unknown as RobotSession;
}

it('moves every joint of an arm whose gripper sits on the second of its chains', () => {
  const tool = new ArmTool(new THREE.Group()), s = linked();
  tool.seat(s, 1, s.home, null);
  expect([...tool.held]).toEqual([]);
  expect(tool.hold).not.toBeNull();
});
