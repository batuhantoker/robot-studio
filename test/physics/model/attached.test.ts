import { describe, expect, it } from 'vitest';
import { ALONE, attachedAs, ownName, ownersOf } from '@/physics/model/attached';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ } from '@/physics/runtime/arrays';

describe('robots attached to one another in a model', () => {
  const rider = { root: 3, prefix: 'arm_' };

  it('gives each body to the robot it hangs from', () => {
    // 1 and 2 are the base; the arm starts at 3; 5 is another link of the base, listed after the arm.
    const bodies = [[0, 0], [1, 0], [2, 1], [3, 1], [4, 3], [5, 1]].map(([id, parent]) => ({ id, parent }));
    expect(ownersOf(bodies, [ALONE, rider])).toEqual([0, 0, 0, 1, 1, 0]);
    expect(ownersOf(bodies, [ALONE])).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('names things as the arm does on its own, and has no name for the rest', async () => {
    const h = await ModelHandle.fromXml('<mujoco><worldbody><body name="deck"><geom size="0.1"/><body name="arm_link"><geom name="arm_shell" size="0.1"/></body></body></worldbody></mujoco>');
    const arm = attachedAs(h, rider.prefix);
    expect([1, 2].map((b) => arm.name(OBJ.body, b))).toEqual(['', 'link']);
    expect(arm.id(OBJ.geom, 'shell')).toBe(h.id(OBJ.geom, 'arm_shell'));
    expect(arm.id(OBJ.body, 'deck')).toBe(-1);
    expect(attachedAs(h, '')).toBe(h);
    expect(ownName(rider, 'arm_link')).toBe('link');
    expect(ownName(rider, 'deck')).toBe('deck');
    h.dispose();
  });
});
