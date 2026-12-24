import { describe, expect, it } from 'vitest';
import { type FlightInput, NO_INPUT } from '@/core/flight/craft';
import { FixedWing, wingSpec } from '@/core/flight/fixed-wing';
import { Rotorcraft, rotorSpec } from '@/core/flight/rotorcraft';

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
