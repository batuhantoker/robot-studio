/** Feet stand still while they carry the weight, and steps are those people take. */
import { describe, expect, it } from 'vitest';
import { standing } from '@/core/site/people/person';
import { DT, Watched, soles, walks } from '../../watch';

const CARRIES = { hands: [0.33, 0, 1.03] as [number, number, number], apart: 0.4 };

describe.each([1, 4])('person %i', (look) => {
  it.each([
    ['slowly', 0.4, 0, {}], ['at ease', 0.8, 0, {}], ['briskly', 1.31, 0, {}], ['fast', 1.6, 0, {}], ['round a bend', 1.2, 0.8, {}], ['with a carton', 1, 0, CARRIES],
  ] as const)('sets off %s, walks and stops without a foot sliding a centimetre', (_, speed, turn, more) => {
    const w = new Watched(look, { ...standing(), ...more }), seen = soles(w);
    w.go(5, walks(speed, turn), seen.each).go(2, walks(0), seen.each);
    expect(seen.slid).toBeLessThan(0.01);
    expect(seen.low).toBeGreaterThan(-0.005);
    expect(seen.hovers).toBe(0);
  });
});

/** Where and when the left foot lands. */
function landings(w: Watched, speed: number): { x: number; time: number; knee: number }[] {
  const list: { x: number; time: number; knee: number }[] = [];
  let up = false;
  w.go(8, walks(speed), () => {
    const low = Math.min(...w.soles[0].map((i) => w.skin(i).z)) < 0.004;
    if (low && up && w.time > 3) list.push({ x: w.m.at.x + w.joint('left foot').x, time: w.time, knee: w.bent('left thigh', 'left shin', 'left foot') });
    up = !low;
  });
  return list;
}

it('takes steps as long and as quick as people do', () => {
  // 1.31 m/s at 116.65 steps a minute, 0.674 m each; the person is a little taller than those measured.
  const all = landings(new Watched(1), 1.31), pairs = all.length - 1, step = (all[pairs].x - all[0].x) / pairs / 2, pace = (120 * pairs) / (all[pairs].time - all[0].time);
  expect(Math.abs(step / 0.674 - 1)).toBeLessThan(0.03);
  expect(Math.abs(pace / 116.65 - 1)).toBeLessThan(0.03);
});

it('lands on a leg that is nearly straight, and bends it on the way there', () => {
  const w = new Watched(1), knees = landings(w, 1.31).map((l) => l.knee);
  expect(Math.max(...knees)).toBeLessThan(15);
  const all: number[] = [];
  w.go(1.2, walks(1.31), () => all.push(w.bent('left thigh', 'left shin', 'left foot')));
  expect(Math.max(...all)).toBeGreaterThan(55);
  expect(Math.max(...all)).toBeLessThan(75);
});

it('takes shorter steps with something in the hands', () => {
  const free = landings(new Watched(1), 1), full = landings(new Watched(1, { ...standing(), ...CARRIES }), 1), long = (l: typeof free) => (l[l.length - 1].x - l[0].x) / (l.length - 1);
  expect(long(full) / long(free)).toBeCloseTo(0.95, 1);
  expect(long(full)).toBeLessThan(long(free));
});

it.each([2, 5, 10, 20])('walks upright when the clock runs %i times as fast', (pace) => {
  const w = new Watched(1), seen = soles(w), all: { hips: number; apart: number }[] = [], tall = w.joint('hips').z;
  const each = () => {
    seen.each();
    all.push({ hips: w.joint('hips').z, apart: w.joint('left foot').distanceTo(w.joint('right foot')) });
  };
  w.go(8, walks(1.31, 0.4), each, pace).go(3, walks(0), each, pace);
  expect(Math.min(...all.map((a) => a.hips))).toBeGreaterThan(tall - 0.09);
  expect(Math.max(...all.map((a) => a.apart))).toBeLessThan(0.75);
  expect(seen.low).toBeGreaterThan(-0.005);
  expect(seen.hovers).toBe(0);
});

it('turns on the spot with steps, not with sliding feet', () => {
  const w = new Watched(2), seen = soles(w);
  w.go(1);
  w.go(1.5, (m) => (m.at = { ...m.at, yaw: m.at.yaw + 1 * DT }), seen.each).go(1.5, () => {}, seen.each);
  expect(seen.slid).toBeLessThan(0.01);
  // In the end both feet are under the body again.
  for (const side of ['left', 'right']) expect(Math.abs(w.joint(`${side} foot`).x + 0.03)).toBeLessThan(0.1);
});
