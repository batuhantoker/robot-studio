/** The motors and grips the robot scripts give each hand: written in the catalog, or read from its model. */
import { describe, expect, it } from 'vitest';
import { jointsFor, motorMap, motorsOf, type Prosthesis } from '@/core/prosthesis/motors';
import { ModelHandle } from '@/physics/model/handle';
// @ts-expect-error plain JS fetch scripts
import { actuatedMotors, tableGrips } from '../../../scripts/robots/prosthetics/actuated.mjs';
// @ts-expect-error plain JS fetch scripts
import { PROSTHESES } from '../../../scripts/robots/prosthetics/catalog/index.mjs';
// @ts-expect-error plain JS fetch scripts
import { homeValues, synergyMotors } from '../../../scripts/robots/prosthetics/motors.mjs';

describe('prosthesis motors', () => {
  it('drives every chain joint of each hand with catalog motors exactly once', () => {
    const hands = (PROSTHESES as { id: string; chains: { joints: string[] }[]; prosthesis: Prosthesis }[]).filter((h) => h.prosthesis.motors);
    expect(hands.length).toBeGreaterThan(0);
    for (const hand of hands) {
      const chainJoints = hand.chains.flatMap((c) => c.joints).sort();
      const driven = hand.prosthesis.motors.flatMap((m) => m.joints.map((j) => j.joint)).sort();
      expect(driven, hand.id).toEqual(chainJoints);
      for (const m of hand.prosthesis.motors) expect(m.home, `${hand.id} ${m.name}`).toBeGreaterThanOrEqual(m.range[0]);
      for (const m of hand.prosthesis.motors) expect(m.home, `${hand.id} ${m.name}`).toBeLessThanOrEqual(m.range[1]);
    }
  });

  it('names only real motors in every catalog grip, each with an open hand to start from', () => {
    type Hand = { id: string; actuated?: boolean; synergy?: unknown; secondSynergy?: { name: string }; prosthesis: Prosthesis };
    // Actuated hands get their grips from the shared table at build time (tested below).
    for (const hand of (PROSTHESES as Hand[]).filter((h) => !h.actuated)) {
      const names = hand.prosthesis.motors?.map((m) => m.name) ?? ['synergy', ...(hand.secondSynergy ? [hand.secondSynergy.name] : [])];
      const grips = hand.prosthesis.grips ?? [];
      expect(grips.some((g) => g.name === 'open'), hand.id).toBe(true);
      for (const g of grips) for (const m of Object.keys(g.motors)) expect(names, `${hand.id} ${g.name}`).toContain(m);
    }
  });

  it('turns a one-motor synergy into drives, read back through a joint that never stops first', () => {
    const xml = `<mujoco><worldbody>
      <joint name="syn" range="0 1"/><joint name="thumb_abd" range="0 1.5708"/><joint name="mid_abd" range="-0.5 0.5"/>
      <joint name="curl_a" range="0 0.785398"/><joint name="curl_b" range="0 0.785398"/></worldbody>
      <equality>
        <joint joint1="thumb_abd" joint2="syn" polycoef="0 2.04204 0 0 0"/>
        <joint joint1="mid_abd" joint2="syn" polycoef="0 0 0 0 0"/>
        <joint joint1="curl_a" joint2="syn" polycoef="0 0.785398 0 0 0"/>
        <joint joint1="curl_b" joint2="syn" polycoef="0 0.785398 0 0 0"/>
      </equality></mujoco>`;
    const hand = { id: 'h', chains: [], synergy: { joint: 'syn', label: 'Hand closure', home: 0.1 }, prosthesis: { side: 'right', control: 'myoelectric' } };
    const p = synergyMotors(hand, xml) as Prosthesis & { motorJoint: string };
    expect(p.motorJoint).toBe('syn');
    const [m] = p.motors;
    expect(m).toMatchObject({ unit: 'fraction', range: [0, 1], home: 0.1 });
    expect(m.joints.map((j) => j.joint)).toEqual(['curl_a', 'thumb_abd', 'mid_abd', 'curl_b']);
    const map = motorMap(p, [['thumb_abd', 1.5708], ['mid_abd', 0.5], ['curl_a', 0.785398], ['curl_b', 0.785398]].map(([name, hi]) => ({ name: name as string, limits: [name === 'mid_abd' ? -0.5 : 0, hi as number] as [number, number] })));
    const q = jointsFor(map, [0.9], [0, 0, 0, 0]);
    expect(q[0]).toBe(1.5708);
    expect(motorsOf(map, q)[0]).toBeCloseTo(0.9, 6);
    expect(() => synergyMotors(hand, xml.replace('joint2="syn" polycoef="0 0 0', 'joint2="other" polycoef="0 0 0'))).toThrow(/does not lead to syn/);
  });

  it('follows a rolling joint whose second hinge mimics the first (default polycoef) back to the motor', () => {
    const xml = `<mujoco><worldbody><joint name="syn" range="0 1"/><joint name="prox" range="0 0.785"/><joint name="prox_virtual" range="0 0.785"/></worldbody>
      <equality><joint joint1="prox" joint2="syn" polycoef="0 0.785 0 0 0"/><joint joint1="prox_virtual" joint2="prox"/></equality></mujoco>`;
    const hand = { id: 'h', chains: [], synergy: { joint: 'syn', label: 'Hand closure', home: 0 }, prosthesis: { side: 'left', control: 'myoelectric' } };
    const [m] = (synergyMotors(hand, xml) as Prosthesis).motors;
    expect(m.joints).toEqual([{ joint: 'prox', offset: 0, scale: 0.785 }, { joint: 'prox_virtual', offset: 0, scale: 0.785 }]);
    expect(() => synergyMotors(hand, xml.replace('joint2="prox"/>', 'joint2="prox_virtual"/>'))).toThrow(/does not lead/);
  });

  it('adds a second synergy that shares each joint, and a home pose that sums both motors', () => {
    const xml = `<mujoco><worldbody><joint name="syn" range="0 1"/><joint name="t" range="0 0.8"/><joint name="l" range="0 0.8"/><joint name="idle" range="-1 1"/></worldbody>
      <equality><joint joint1="t" joint2="syn" polycoef="0 0.8 0 0 0"/><joint joint1="l" joint2="syn" polycoef="0 0.8 0 0 0"/></equality></mujoco>`;
    const hand = {
      id: 'h', idle: ['idle'],
      chains: [{ name: 'thumb', joints: ['t'] }, { name: 'little', joints: ['l'] }],
      synergy: { joint: 'syn', label: 'Hand closure', home: 0.5 },
      secondSynergy: { name: 'slide', label: 'Second synergy', range: [-1, 1], home: 0.5, gain: 0.5, weights: { thumb: -1, little: 1 } },
      prosthesis: { side: 'right', control: 'myoelectric' },
    };
    const p = synergyMotors(hand, xml) as Prosthesis & { motorJoint: string };
    expect(p.motors.map((m) => m.name)).toEqual(['synergy', 'slide']);
    expect(p.motors[1].joints).toEqual(expect.arrayContaining([{ joint: 't', scale: -0.4, offset: 0 }, { joint: 'l', scale: 0.4, offset: 0 }]));
    const home = homeValues(hand, p, [{ name: 'syn', range: [0, 1] }, { name: 't', range: [0, 0.8] }, { name: 'l', range: [0, 0.8] }, { name: 'idle', range: [-1, 1] }]);
    expect(home[0]).toBe(0.5);
    expect(home[1]).toBeCloseTo(0.4 - 0.2, 12);
    expect(home[2]).toBeCloseTo(0.4 + 0.2, 12);
    expect(home[3]).toBe(0);
  });

  it('makes one motor per actuator, a tendon motor sharing its joints, and table grips over them', async () => {
    const xml = (extra = '') => `<mujoco><compiler angle="radian"/><worldbody><body name="palm">
      <body name="f1"><joint name="mcp" range="0 1.5"/><geom size="0.01"/>
        <body name="f2" pos="0 0 0.03"><joint name="pip" range="0 1.5"/><geom size="0.01"/>
          <body name="f3" pos="0 0 0.03"><joint name="dip" range="0 1.5"/><geom size="0.01"/></body></body></body>
      <body name="t1" pos="0.03 0 0"><joint name="cmc" range="0 1.2"/><geom size="0.01"/>${extra}</body>
    </body></worldbody>
    <tendon><fixed name="j0"><joint joint="pip" coef="1"/><joint joint="dip" coef="1"/></fixed></tendon>
    <actuator><position name="a_mcp" joint="mcp"/><position name="a_j0" tendon="j0" ctrlrange="0 3"/><position name="a_cmc" joint="cmc"/></actuator></mujoco>`;
    const hand = { id: 'h', label: (n: string) => n.toUpperCase(), curl: { index: ['mcp', 'j0'], thumb: [] }, oppose: { cmc: 1 } };
    const h = await ModelHandle.fromXml(xml());
    try {
      const motors = actuatedMotors(h.model, hand);
      expect(motors.map((m: { name: string }) => m.name)).toEqual(['mcp', 'j0', 'cmc']);
      expect(motors[1]).toMatchObject({ label: 'J0', range: [0, 3], joints: [{ joint: 'pip', scale: 0.5 }, { joint: 'dip', scale: 0.5 }] });
      const grips = tableGrips(hand, motors);
      expect(grips.map((g: { name: string }) => g.name)).toEqual(['open', 'power', 'pinch', 'tripod', 'point']);
      const power = grips.find((g: { name: string }) => g.name === 'power').motors;
      expect(power.mcp).toBeCloseTo(0.62 * 1.5, 4);
      expect(power.j0).toBeCloseTo(0.62 * 3, 4);
      expect(power.cmc).toBe(1);
      expect(grips[0].motors.cmc).toBeCloseTo(0.2, 4);
    } finally {
      h.dispose();
    }
    const loose = await ModelHandle.fromXml(xml('<body name="t2" pos="0.02 0 0"><joint name="ip" range="0 1"/><geom size="0.01"/></body>'));
    try {
      expect(() => actuatedMotors(loose.model, hand)).toThrow(/no actuator moves: ip/);
    } finally {
      loose.dispose();
    }
  });
});
