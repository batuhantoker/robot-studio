import { existsSync, readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { bodyFor } from '@/app/robots/body';
import type { CatalogRobot } from '@/app/robots/catalog';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import { type Airframe, type Sticks, airframeOf, airframePose, jointFrames, shownRate } from '@/core/flight/airframe';
import { FixedWing, type FlightInput, NO_INPUT, Rotorcraft, rotorSpec, wingSpec } from '@/core/flight/dynamics';
import { aircraftPresets } from '@/core/flight/motions';
import { type Vec3, cross, dot } from '@/core/math/linear/vec';

const flat = () => 0;
const run = (step: (dt: number) => void, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) step(1 / 60);
};
const input = (o: Partial<FlightInput>): FlightInput => ({ ...NO_INPUT, ...o });

describe('a fixed wing', () => {
  const spec = wingSpec(2.6, 0.2);
  it('banks right and turns right', () => {
    const w = new FixedWing(spec, [0, 0, 80], 0, true);
    run((dt) => w.step(input({ turn: 1 }), dt, flat), 3);
    expect(w.c.roll).toBeGreaterThan(0.3);
    expect(w.c.yaw).toBeLessThan(-0.3);
  });
  it('climbs on E and holds height with the stick centred', () => {
    const w = new FixedWing(spec, [0, 0, 80], 0, true);
    run((dt) => w.step(NO_INPUT, dt, flat), 4);
    expect(Math.abs(w.c.p[2] - 80)).toBeLessThan(4);
    run((dt) => w.step(input({ climb: 1 }), dt, flat), 4);
    expect(w.c.p[2]).toBeGreaterThan(90);
    expect(w.c.pitch).toBeGreaterThan(0);
  });
  it('flies ahead along its heading', () => {
    const w = new FixedWing(spec, [0, 0, 80], Math.PI / 2, true);
    run((dt) => w.step(NO_INPUT, dt, flat), 2);
    expect(w.c.p[1]).toBeGreaterThan(15);
    expect(Math.abs(w.c.p[0])).toBeLessThan(1);
  });
});

describe('a rotorcraft', () => {
  const spec = rotorSpec(0.5, 0.05);
  it('lifts to hover height, flies, and lands back on the ground', () => {
    const r = new Rotorcraft(spec, [0, 0, 0], 0);
    expect(r.state).toBe('grounded');
    r.takeOff();
    run((dt) => r.step(NO_INPUT, dt, flat), 6);
    expect(r.state).toBe('flying');
    expect(r.c.p[2]).toBeCloseTo(spec.hover, 0);
    run((dt) => r.step(input({ ahead: 1 }), dt, flat), 2);
    expect(r.c.p[0]).toBeGreaterThan(2);
    // Nose down to go forward.
    expect(r.c.pitch).toBeLessThan(0);
    r.land();
    run((dt) => r.step(NO_INPUT, dt, flat), 10);
    expect(r.state).toBe('grounded');
    expect(r.c.p[2]).toBeCloseTo(spec.gear, 6);
  });
  it('never sinks through the ground', () => {
    const r = new Rotorcraft(spec, [0, 0, 0], 0);
    r.takeOff();
    run((dt) => r.step(NO_INPUT, dt, flat), 4);
    let low = Infinity;
    run((dt) => (r.step(input({ climb: -1, ahead: 1 }), dt, () => 0.5), (low = Math.min(low, r.c.p[2]))), 6);
    expect(low).toBeGreaterThanOrEqual(0.5);
  });
  it('turns right on D', () => {
    const r = new Rotorcraft(spec, [0, 0, 0], 0);
    r.takeOff();
    run((dt) => r.step(input({ turn: 1 }), dt, flat), 1);
    expect(r.c.yaw).toBeLessThan(-0.5);
  });
});

it('draws rotors slow enough not to strobe at 60 fps', () => {
  expect(shownRate(0)).toBe(0);
  expect(shownRate(1) / 60).toBeLessThan(Math.PI / 4);
});

const pack = existsSync('public/robots/index.json');

describe.skipIf(!pack)('the aerial robots', () => {
  vi.stubGlobal('fetch', async (u: string) => new Response(readFileSync('public/robots/' + String(u).replace(/^.*?robots\//, ''))));
  afterAll(() => vi.unstubAllGlobals());
  const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync('public/robots/index.json', 'utf8')).robots : [];
  const open = async (id: string) => {
    const s = await sessionFromCatalog(robots.find((r) => r.id === id)!);
    const forward = bodyFor(s).forward;
    return { s, forward, frame: airframeOf(s, s.home, forward), at: jointFrames(s, s.home) };
  };
  const still: Sticks = { roll: 0, pitch: 0, yaw: 0, flap: 0 };
  /** Which way a surface's trailing edge moves under a stick input: down (-) or up (+); for the rudder, left (+). */
  const edge = (o: Awaited<ReturnType<typeof open>>, name: RegExp, c: Partial<Sticks>) => {
    const sf = o.frame.surfaces.find((x) => name.test(o.s.joints[x.joint].name))!;
    const turn = airframePose(o.frame, o.s.home, 0, { ...still, ...c })[sf.joint] - o.s.home[sf.joint];
    const back: Vec3 = [-o.forward[0], -o.forward[1], -o.forward[2]];
    const swing = cross(o.at.get(sf.joint)!.axis, back);
    return turn * (sf.role === 'rudder' ? dot(swing, cross([0, 0, 1], o.forward)) : swing[2]);
  };
  const spin = (o: Awaited<ReturnType<typeof open>>, f: Airframe = o.frame) => f.rotors.map((r) => Math.sign(r.dir * o.at.get(r.joint)!.axis[2]));

  it('reads the Techpod as a fixed wing, and its surfaces deflect the right way', async () => {
    const o = await open('armor-techpod');
    expect(o.frame.kind).toBe('fixed-wing');
    expect(o.frame.surfaces.map((x) => x.role).sort()).toEqual(['aileron', 'aileron', 'elevator', 'flap', 'flap', 'rudder']);
    expect(o.frame.rotors.length).toBe(1);
    // Right roll: left aileron down, right aileron up.
    expect(edge(o, /aileron_left/, { roll: 1 })).toBeLessThan(0);
    expect(edge(o, /aileron_right/, { roll: 1 })).toBeGreaterThan(0);
    // Nose up: elevator trailing edge up. Nose left: rudder trailing edge left. Flaps go down.
    expect(edge(o, /elevator/, { pitch: 1 })).toBeGreaterThan(0);
    expect(edge(o, /rudder/, { yaw: 1 })).toBeGreaterThan(0);
    expect(edge(o, /flap_left/, { flap: 1 })).toBeLessThan(0);
    expect(edge(o, /flap_right/, { flap: 1 })).toBeLessThan(0);
    const presets = aircraftPresets(o.s, o.s.home, o.forward).map((p) => p.id);
    expect(presets).toEqual(['drive', 'controls']);
    o.s.dispose();
  });

  it('turns Ingenuity’s coaxial rotors opposite ways and leaves its legs alone', async () => {
    const o = await open('armor-ingenuity');
    expect(o.frame.kind).toBe('rotorcraft');
    expect(o.frame.rotors.map((r) => o.s.joints[r.joint].name).every((n) => /blades/i.test(n))).toBe(true);
    expect(spin(o).reduce((a, b) => a + b, 0)).toBe(0);
    const clip = aircraftPresets(o.s, o.s.home, o.forward)[0].build(o.s, o.s.home, 1);
    const q = clip.at(5);
    o.s.joints.forEach((j, i) => /leg/i.test(j.name) && expect(q[i]).toBe(o.s.home[i]));
    o.s.dispose();
  });

  it('alternates the quads’ rotors', async () => {
    for (const id of ['armor-crazyflie', 'armor-hummingbird']) {
      const o = await open(id);
      expect(o.frame.kind).toBe('rotorcraft');
      expect(o.frame.rotors.length).toBe(4);
      const dirs = spin(o);
      expect(dirs.reduce((a, b) => a + b, 0)).toBe(0);
      // Each rotor turns against the ones beside it round the hub.
      const ring = o.frame.rotors.map((r, k) => ({ k, a: Math.atan2(r.at[1], r.at[0]) })).sort((x, y) => x.a - y.a);
      ring.forEach((x, n) => expect(dirs[x.k]).not.toBe(dirs[ring[(n + 1) % 4].k]));
      o.s.dispose();
    }
  });
});
