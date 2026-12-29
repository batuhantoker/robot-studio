import { describe, expect, it } from 'vitest';
import type { BodyShape } from '@/core/collision/shape';
import { identityTransform } from '@/core/math/linear/transform';
import { SKIN, teamBodies, teamMjcf } from '@/core/mjcf/writer/team';
import { ModelHandle } from '@/physics/model/handle';
import { GEOM, arrays } from '@/physics/runtime/arrays';

const tetra = (s: number) => Float32Array.from([0, 0, 0, s, 0, 0, 0, s, 0, 0, 0, s]);
const shape = (body: number, size = 0.1, on?: BodyShape['on']): BodyShape => ({ part: `part ${body}`, body, on, points: tetra(size) });
const count = (xml: string, tag: string) => xml.split(`<${tag} `).length - 1;

describe('the model of a team', () => {
  it('has a body for each one with a shape, robot by robot', () => {
    const robots = [[shape(4), shape(2), shape(4)], [], [shape(1)]];
    expect(teamBodies(robots).map(({ robot, body, shapes }) => [robot, body, shapes.length])).toEqual([[0, 4, 2], [0, 2, 1], [2, 1, 1]]);
  });

  it('gives what moves on a body a body of its own', () => {
    const [left, right] = [identityTransform, () => identityTransform()];
    const bodies = teamBodies([[shape(1), shape(1, 0.1, left), shape(1, 0.2, left), shape(1, 0.1, right), shape(1)]]);
    expect(bodies.map(({ on, shapes }) => [on, shapes.length])).toEqual([[undefined, 2], [left, 2], [right, 1]]);
  });

  it('puts every shape on its body, and lets it meet only the other robots', async () => {
    const robots = [[shape(3), shape(5), shape(3, 0.2)], [shape(1)], [shape(1), shape(2)]];
    const h = await ModelHandle.fromXml(teamMjcf(robots)), m = arrays(h.model);
    // MuJoCo numbers shapes body by body: the third of robot 0 comes second.
    expect(Array.from(m.geom_type)).toEqual(Array(6).fill(GEOM.mesh));
    expect(Array.from(m.geom_bodyid)).toEqual([1, 1, 2, 3, 4, 5]);
    expect(Array.from(m.geom_contype)).toEqual([1, 1, 1, 2, 4, 4]);
    expect(Array.from(m.geom_conaffinity)).toEqual([6, 6, 6, 5, 3, 3]);
    expect(h.model.nq).toBe(5 * 7);
    h.dispose();
  });

  it('has shapes meet two skins before they touch, and no earlier', async () => {
    const h = await ModelHandle.fromXml(teamMjcf([[shape(1)], [shape(1)]])), { mj, model, data } = h;
    const meet = (gap: number) => {
      // The flat side of the second faces the first one's corner on the x axis.
      data.qpos.set([0, 0, 0, 1, 0, 0, 0, 0.1 + gap, -0.02, -0.02, 1, 0, 0, 0]);
      mj.mj_kinematics(model, data);
      mj.mj_collision(model, data);
      return data.ncon > 0;
    };
    expect([-0.001, 0.001, 2 * SKIN - 1e-4, 2 * SKIN + 1e-4, 0.01].map(meet)).toEqual([true, true, true, false, false]);
    h.dispose();
  });

  it('holds a mesh once, also when two robots bring their own copy', () => {
    const xml = teamMjcf([[shape(1), shape(2)], [shape(1)], [shape(1, 0.2)]]);
    expect(count(xml, 'mesh')).toBe(2);
    expect([...xml.matchAll(/ mesh="(m\d+)"/g)].map((x) => x[1] === 'm0')).toEqual([true, true, true, false]);
  });

  it('gets more room for more robots, up to a point', async () => {
    const room = [];
    for (const n of [1, 2, 4, 16]) {
      const h = await ModelHandle.fromXml(teamMjcf(Array.from({ length: n }, () => [shape(1)])));
      room.push(h.model.narena / 2 ** 20);
      h.dispose();
    }
    expect(room).toEqual([1, 2, 12, 24]);
  });
});
