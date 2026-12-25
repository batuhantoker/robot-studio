/** The grippers robots come with, from what is drawn of them: jaws that meet, lie on the sides of a block and open as far as their joints go. */
import { describe, expect, it } from 'vitest';
import type { RobotSession } from '@/app/robots/session';
import { drawnJaws } from '@/app/robots/tools/drawn-jaws';
import { ownTool } from '@/cad/assembly/mjcf/own-tools';
import { taskObject } from '@/core/task/objects';
import { OBJ, arrays } from '@/physics/runtime/arrays';
import { fromLibrary } from '../../../support/built';
import { pack, robots } from '../../../support/pack';

const MM = 1e-3;

/** How far each finger joint is from the nearer end of its range (m or rad), negative outside; none for a joint the model leaves free. */
function roomLeft(s: RobotSession, joints: string[]): number[] {
  const m = arrays(s.handle.model), limited = joints.map((name) => s.handle.id(OBJ.joint, name)).filter((j) => m.jnt_limited[j]);
  return limited.map((j) => {
    const q = s.rest[m.jnt_qposadr[j]];
    return Math.min(q - m.jnt_range[2 * j], m.jnt_range[2 * j + 1] - q);
  });
}

describe.skipIf(!pack)('the grippers robots come with', () => {
  it.each(robots.filter((r) => ownTool(r.id)).map((r) => r.id))('%s shuts, holds a block and opens wide', { timeout: 60_000 }, async (id) => {
    const s = await fromLibrary(id), { mounts } = ownTool(id)!, limbs = s.rigs.flatMap((r, i) => (r?.grip ? [i] : []));
    expect(limbs).toHaveLength(mounts.length);
    limbs.forEach((limb, k) => {
      const rig = s.rigs[limb]!, grip = rig.grip!, { size: [w, , h], graspZ } = taskObject('parallel', rig.size, grip)!;
      const jaws = drawnJaws(s, limb), joints = mounts[k].fingers.map((f) => f.joint);
      const at = (gap: number) => {
        const faces = jaws.room(gap, { z: [graspZ - h, graspZ], strips: [{ y: [-w / 2, w / 2], half: 0 }] }), room = roomLeft(s, joints);
        expect(Math.min(...room, 0)).toBeGreaterThan(-1e-6);
        return { faces, between: faces[1] - faces[0], room };
      };
      expect(jaws.moving).toEqual([grip.still === undefined, true]);

      const [left, right] = at(w).faces;
      expect(Math.abs(left + w / 2)).toBeLessThan(0.5 * MM);
      expect(Math.abs(right - w / 2)).toBeLessThan(0.5 * MM);

      const shut = at(grip.min).between, touch = s.collision?.hit(s.home);
      // STAR1 stands with its thumbs on its hips.
      if (id !== 'armor-star1') expect(touch).toBeFalsy();
      expect(shut).toBeLessThan(grip.min + MM);
      // The thumb of a hand goes past the middle, beside the fingers.
      if (joints.length < 6) expect(shut).toBeGreaterThan(grip.min - MM);

      const wide = at(grip.max);
      expect(wide.between).toBeGreaterThan(grip.max - MM);
      if (wide.room.length) expect(Math.min(...wide.room)).toBeLessThan(MM);
      grip.set(grip.rest);
    });
    s.dispose();
  });
});
