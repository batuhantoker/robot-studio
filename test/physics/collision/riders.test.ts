import { describe, expect, it } from 'vitest';
import { modelChecker } from '@/physics/collision/from-model';
import { letMeet } from '@/physics/collision/riders';
import { readBodies } from '@/physics/extract/bodies';
import { ALONE, ownersOf } from '@/physics/model/attached';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ } from '@/physics/runtime/arrays';

/** A slab with a post on it, and a two-link arm beside the post that swings down onto either. */
const model = (base: string, arm: string) => ModelHandle.fromXml(`<mujoco><worldbody><body name="deck">
  <geom ${base} type="box" size="0.4 0.4 0.05"/><body name="post" pos="0.3 0 0.1"><geom ${base} type="box" size="0.03 0.03 0.1"/></body>
  <body name="arm_root" pos="-0.2 0 0.05"><geom ${arm} type="cylinder" size="0.05 0.05" pos="0 0 0.05"/>
    <body name="arm_upper" pos="0 0 0.3"><joint name="arm_a" axis="0 1 0" range="-3 3"/><geom ${arm} type="capsule" fromto="0.08 0 0 0.3 0 0" size="0.02"/>
      <body name="arm_fore" pos="0.32 0 0"><joint name="arm_b" axis="0 1 0" range="-3 3"/><geom ${arm} type="capsule" fromto="0.04 0 0 0.2 0 0" size="0.02"/></body>
    </body></body></body></worldbody></mujoco>`);

async function touches(base: string, arm: string, q: number[], meet = true) {
  const h = await model(base, arm), owner = ownersOf(readBodies(h), [ALONE, { root: h.id(OBJ.body, 'arm_root'), prefix: 'arm_' }]);
  if (meet) letMeet(h, owner);
  const c = modelChecker(h, { qposAdr: [0, 1], rest: new Float64Array(2), home: [0, 0], floorZ: null, tol: 1e-4 });
  const hit = c.hit(q);
  c.dispose();
  h.dispose();
  return hit && [hit.a, hit.b].sort().join(' ');
}

const SOLID = 'contype="1" conaffinity="1"', BLIND = 'contype="0" conaffinity="0"', APART = 'contype="2" conaffinity="4"';
/** The forearm on the deck, and against the arm's own foot. */
const DOWN = [0.9, 0.3], FOLDED = [0.75, 2.256];

describe('what stands on a robot and that robot', () => {
  it.each([['the same contact groups', SOLID, SOLID], ['groups that never meet', APART, SOLID], ['a base with no collision shapes', BLIND, SOLID], ['an arm with none', SOLID, BLIND]])(
    'touch with %s', async (_, base, arm) => {
      expect(await touches(base, arm, DOWN)).toBe('arm_fore deck');
    });

  it('would not have met without being told to', async () => {
    expect(await touches(BLIND, SOLID, DOWN, false)).toBeNull();
  });

  it('leaves each as blind to itself as it was', async () => {
    expect(await touches(SOLID, 'contype="2" conaffinity="0"', FOLDED)).toBeNull();
    expect(await touches(SOLID, SOLID, FOLDED)).toBe('arm_fore arm_root');
  });
});
