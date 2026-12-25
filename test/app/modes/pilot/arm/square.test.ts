/** Turning a tool that already points down: square to the part it is over, or a quarter round. */
import { BoxGeometry, Group, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { matVec } from '@/core/math/linear/mat3';
import { dot, norm, sub } from '@/core/math/linear/vec';
import type { Prop } from '@/scene/stage/environment';
import { stageBuilt } from '../../../../support/built';
import { pack } from '../../../../support/pack';

/** A UR5e on a Husky with this tool, pointing down, with a part turned by `yaw` a hand's breadth under it. */
async function over(tool: 'parallel' | 'vacuum_pad' | 'three_finger', yaw: number | null, size: Prop['size'] = [0.12, 0.05, 0.06]) {
  const { studio, store, play } = await stageBuilt('armor-husky', 'ur5e', tool);
  store.set({ mode: 'pilot' });
  const { pilot, viewport } = studio, arm = pilot['pilots'].steered!, tooled = arm.tool;
  pilot.armDown();
  play(200);
  const p = tooled.toWorld(tooled.at(arm.q).p), object = new Group().add(new Mesh(new BoxGeometry(...size)));
  object.position.set(p.x, p.y, p.z - 0.15);
  object.rotation.z = yaw ?? 0;
  object.updateMatrixWorld(true);
  const prop: Prop = { object, label: 'Part', size };
  viewport.props().near = () => (yaw === null ? null : prop);
  const angle = () => { const { R } = tooled.at(arm.q), v = tooled.toWorld(matVec(R, tooled.rig!.tool.side)).sub(tooled.toWorld([0, 0, 0])); return Math.atan2(v.y, v.x); };
  const down = () => dot(matVec(tooled.at(arm.q).R, tooled.rig!.tool.approach), [0, 0, -1]);
  const press = () => { const at = tooled.at(arm.q).p, was = angle(); pilot.armDown(); play(200); return { by: Math.abs(Math.sin(angle() - was)), off: norm(sub(tooled.at(arm.q).p, at)), down: down() }; };
  return { pilot, angle, press, down };
}
/** How far two ways are apart that are the same after half a turn (rad). */
const apart = (a: number, b: number) => Math.abs(Math.asin(Math.sin(a - b)));

describe.skipIf(!pack)('a tool that points down', () => {
  it('says so, and turns a quarter round on its place', async () => {
    const { pilot, press, down } = await over('parallel', null);
    expect([pilot.armState()!.down, down()]).toEqual([true, expect.closeTo(1, 4)]);
    for (let i = 0; i < 4; i++) {
      const turned = press();
      expect([turned.by, turned.down]).toEqual([expect.closeTo(1, 3), expect.closeTo(1, 4)]);
      expect(turned.off).toBeLessThan(0.01);
    }
  });

  it('closes its jaws on the narrow sides of the part it is over, and turns on from there', async () => {
    const { angle, press } = await over('parallel', 0.5);
    press();
    expect(apart(angle(), 0.5 + Math.PI / 2)).toBeLessThan(0.02);
    press();
    expect(apart(angle(), 0.5)).toBeLessThan(0.02);
  });

  it('lies along the part with its cups', async () => {
    const { angle, press } = await over('vacuum_pad', -0.4, [0.5, 0.4, 0.3]);
    press();
    expect(apart(angle(), -0.4)).toBeLessThan(0.02);
  });

  it('turns a quarter over a part that is the same all round', async () => {
    const { press } = await over('parallel', 0.5, [0.054, 0.054, 0.1]);
    expect(press().by).toBeCloseTo(1, 3);
  });
});
