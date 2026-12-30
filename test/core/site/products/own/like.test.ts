/** A car drawn out to another size: all that robots and the line go by is still on its sheets, and its wheels are as round as ever. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, dot, norm, normalize, scale, sub } from '@/core/math/linear/vec';
import { productOf } from '@/core/site/products/all';
import { CAR } from '@/core/site/products/car/car';
import { makes, sizeOf } from '@/core/site/products/own/make';

const sized = (size: Vec3) => makes('own', { like: 'car', name: 'SUV', size }, productOf);
const SUV = sized([4.5, 1.95, 1.65]);
const three = (fn: (k: number) => number): Vec3 => [fn(0), fn(1), fn(2)];
const seams = [...new Set(CAR.strokes().map((s) => s.seam))];

describe.each([['larger', SUV], ['smaller', sized([3.4, 1.6, 1.2])]])('a car that is %s', (_, own) => {
  it('is as large as it should be, with its parts where they belong', () => {
    const [long, wide, high] = own.id === SUV.id && own === SUV ? [4.5, 1.95, 1.65] : [3.4, 1.6, 1.2];
    expect(sizeOf(own).map((v) => +v.toFixed(9))).toEqual([long, wide, high]);
    for (const name of own.pieces) {
      const { at, size, hold: { p, n } } = own.parts[name], was = CAR.parts[name];
      expect(norm(n)).toBeCloseTo(1, 9);
      expect(p.every((v, k) => v > at[k] - (k < 2 ? size[k] / 2 : 0) - 0.01 && v < at[k] + (k < 2 ? size[k] / 2 : size[k]) + 0.01), name).toBe(true);
      expect(Math.sign(at[1])).toBe(Math.sign(was.at[1]));
    }
    expect([own.steps, own.sets, own.states]).toEqual([CAR.steps, CAR.sets, CAR.states]);
  });

  it('has round wheels under it, no larger than before', () => {
    for (const wheel of own.pieces.filter((p) => p.startsWith('wheel'))) {
      const { size, at } = own.parts[wheel], was = CAR.parts[wheel];
      expect(size.map((v) => +v.toFixed(6))).toEqual(was.size.map((v) => +v.toFixed(6)));
      expect([at[2], own.parts[wheel].mass]).toEqual([was.at[2], was.mass]);
    }
  });

  it('is welded, painted and glued on its sheets, square to them', () => {
    const off = (p: Vec3) => Math.abs(own.outside(p)), was = Math.max(...CAR.spots().map((s) => Math.abs(CAR.outside(s.p))));
    expect([own.spots().length, own.strokes().length]).toEqual([CAR.spots().length, CAR.strokes().length]);
    for (const { p, n, free } of own.spots()) {
      expect(off(p)).toBeLessThan(2 * was);
      expect(Math.max(Math.abs(norm(n) - 1), Math.abs(norm(free) - 1), Math.abs(dot(n, free)))).toBeLessThan(1e-9);
    }
    for (const { way, long, seam } of own.strokes()) {
      expect(seams).toContain(seam);
      expect(long).toBeCloseTo(way.slice(1).reduce((sum, { p }, i) => sum + norm(sub(p, way[i].p)), 0), 9);
      for (const { p, n } of way) {
        expect(off(p)).toBeLessThan(0.002);
        const near = add(p, scale(n, 0.01)), steep = three((k) => own.outside(add(near, three((j) => +(j === k) * 1e-4))) - own.outside(near));
        expect(dot(normalize(steep), n)).toBeGreaterThan(0.99);
      }
    }
    for (const pane of ['windscreen', 'window-rear']) expect(own.bead(pane)).toHaveLength(CAR.bead(pane).length);
  });

  it('is found from outside where it is, and its parts are as full as they were', () => {
    const { p, n } = own.parts['door-front-left'].hold, hit = own.through('door-front-left', add(p, scale(n, -0.2)), n);
    expect(norm(sub(hit, p))).toBeLessThan(0.01);
    for (const part of own.pieces.filter((name) => name !== 'floor' && own.parts[name].by !== 'bolts')) {
      const { hold, at } = own.parts[part];
      expect([-0.02, 0.06].map((d) => own.fills(part, sub(add(hold.p, scale(hold.n, d)), at), 0.02)), part).toEqual([true, false]);
    }
  });
});

it('stands where the other one stands, though its door sticks out further than its back', () => {
  const cabinet = productOf('cabinet'), rack = makes('own', { like: 'cabinet', name: 'Rack' }, productOf), wide = makes('own', { like: 'cabinet', size: [1.6, 0.636, 1.8] }, productOf);
  expect([rack.parts.frame.at, rack.box, wide.parts.frame.at]).toEqual([cabinet.parts.frame.at, cabinet.box, cabinet.parts.frame.at]);
});

it('takes its words from its name', () => {
  expect([SUV.label, SUV.one, SUV.many]).toEqual(['SUV', 'SUV', 'SUVs']);
  const plain = makes('own', { like: 'car', size: [4.4, 1.8, 1.3] }, productOf), called = makes('own', { like: 'car', name: 'Taxi', one: 'cab', many: 'cabs', colors: ['yellow'] }, productOf);
  expect([plain.label, plain.one, plain.many, plain.colours]).toEqual(['Car', 'car', 'cars', CAR.colours]);
  expect([called.label, called.one, called.many, called.colours, called.parts]).toEqual(['Taxi', 'cab', 'cabs', ['yellow'], CAR.parts]);
});
