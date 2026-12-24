import { describe, expect, it } from 'vitest';
import { ARM, PLATE, withArm } from '@/cad/assembly/mjcf/attach';
import { chainFromModel } from '@/physics/extract/chain/from-model';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';

const bytes = (files: Record<string, string>) => new Map(Object.entries(files).map(([k, v]) => [k, new TextEncoder().encode(v)]));
const BASE = '<mujoco model="base"><worldbody><body name="deck" pos="0 0 0.2"><geom type="box" size="0.2 0.2 0.05"/></body></worldbody></mujoco>';
const TURNED = { R: [0, -1, 0, 1, 0, 0, 0, 0, 1] as [number, number, number, number, number, number, number, number, number], p: [0.1, 0, 0.05] as [number, number, number] };

describe('an arm attached to a base', () => {
  const arm = `<mujoco><compiler angle="degree"/><default><default class="link"><geom size="0.02"/></default></default><worldbody>
    <body name="foot" childclass="link"><geom type="sphere"/><body name="link" pos="0 0 0.1"><joint name="turn" range="-90 90"/><geom type="capsule" fromto="0 0 0 0.3 0 0"/><site name="tip" pos="0.3 0 0"/></body></body>
    </worldbody><keyframe><key name="home" qpos="0.5"/></keyframe></mujoco>`;

  it('compiles into one model, where it stands and turned as told, under names of its own', async () => {
    const files = withArm(bytes({ 'base/robot.xml': BASE }), 'base/robot.xml', { file: '../arm/arm.xml', body: 'foot', onto: 'deck', at: TURNED });
    const h = await ModelHandle.fromFiles(new Map([...files, ...bytes({ 'arm/arm.xml': arm })]), 'base/robot.xml');
    const { chain } = chainFromModel(h, [`${ARM}turn`], { site: `${ARM}tip` }), d = state(h.data);
    h.mj.mj_forward(h.model, h.data);
    const s = h.id(OBJ.site, `${ARM}tip`);
    expect([0, 1, 2].map((k) => +d.site_xpos[3 * s + k].toFixed(6))).toEqual([0.1, 0.3, 0.35]);
    // The base is in radians, the arm keeps the degrees it was written in.
    expect(chain.joints[0].limits[1]).toBeCloseTo(Math.PI / 2, 9);
    expect(h.id(OBJ.key, `${ARM}home`)).toBeGreaterThanOrEqual(0);
    h.dispose();
  });

  it('places the arm’s own world, so an arm drawn above its floor or turned round keeps that', async () => {
    const lifted = arm.replace('<body name="foot" childclass="link">', '<body name="foot" childclass="link" pos="0 0 0.473" quat="0 0 0 1">');
    const files = withArm(bytes({ 'base/robot.xml': BASE }), 'base/robot.xml', { file: '../arm/arm.xml', body: 'foot', onto: 'deck', at: { ...TURNED, p: [0.1, 0, 0.05 - 0.473] } });
    const h = await ModelHandle.fromFiles(new Map([...files, ...bytes({ 'arm/arm.xml': lifted })]), 'base/robot.xml'), d = state(h.data);
    h.mj.mj_forward(h.model, h.data);
    const [b, s] = [h.id(OBJ.body, `${ARM}foot`), h.id(OBJ.site, `${ARM}tip`)];
    expect([0, 1, 2].map((k) => +d.xpos[3 * b + k].toFixed(6))).toEqual([0.1, 0, 0.25]);
    expect([0, 1, 2].map((k) => +d.site_xpos[3 * s + k].toFixed(6))).toEqual([0.1, -0.3, 0.35]);
    h.dispose();
  });

  it('gets a plate to stand on that nothing runs into', async () => {
    const plate = { at: { R: TURNED.R, p: [0.1, 0, 0.05] as [number, number, number] }, half: [0.1, 0.05, 0.003] as [number, number, number] };
    const files = withArm(bytes({ 'base/robot.xml': BASE }), 'base/robot.xml', { file: '../arm/arm.xml', body: 'foot', onto: 'deck', at: TURNED, plate });
    const h = await ModelHandle.fromFiles(new Map([...files, ...bytes({ 'arm/arm.xml': arm })]), 'base/robot.xml'), m = arrays(h.model);
    const b = h.id(OBJ.body, PLATE), g = Array.from(m.geom_bodyid).indexOf(b);
    expect(m.body_mass[b]).toBeCloseTo(2700 * 0.2 * 0.1 * 0.006, 6);
    expect([m.geom_contype[g], m.geom_conaffinity[g]]).toEqual([0, 0]);
    // The arm stands on the deck itself, not on the plate: moving the arm never leaves it behind.
    expect(m.body_parentid[h.id(OBJ.body, `${ARM}foot`)]).toBe(h.id(OBJ.body, 'deck'));
    h.dispose();
  });

  it('leaves the base’s own files alone, and says when there is nothing to stand on', () => {
    const files = bytes({ 'robot.xml': BASE });
    withArm(files, 'robot.xml', { file: 'arm.xml', body: 'foot', onto: 'deck', at: TURNED });
    expect(new TextDecoder().decode(files.get('robot.xml'))).toBe(BASE);
    expect(() => withArm(files, 'robot.xml', { file: 'arm.xml', body: 'foot', onto: 'roof', at: TURNED })).toThrow('no body roof');
  });
});
