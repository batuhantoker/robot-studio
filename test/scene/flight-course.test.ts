import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Course, layGates } from '@/scene/flight/course';

describe('the gate course', () => {
  const gates = layGates({ start: new THREE.Vector3(0, 0, 0), yaw: 0, loop: 60, ring: 2, height: [3, 6] }, () => 0);
  const through = (c: Course, i: number, miss = 0) => {
    const g = gates[i], side = new THREE.Vector3(-g.normal.y, g.normal.x, 0).multiplyScalar(miss);
    return c.pass(g.at.clone().add(side).addScaledVector(g.normal, -0.5), g.at.clone().add(side).addScaledVector(g.normal, 0.5));
  };

  it('lays eight gates ahead of the start, at height', () => {
    expect(gates.length).toBe(8);
    expect(gates[0].at.x).toBeGreaterThan(30);
    for (const g of gates) expect(g.at.z).toBeGreaterThanOrEqual(3);
  });

  it('counts gates in order, times a lap, and keeps the best', () => {
    const c = new Course();
    c.lay(gates);
    expect(through(c, 1)).toBe(false);
    expect(through(c, 0, 3)).toBe(false);
    expect(through(c, 0)).toBe(true);
    expect(c.lapTime).toBe(0);
    for (let i = 1; i < 8; i++) {
      c.update(2);
      expect(through(c, i)).toBe(true);
    }
    c.update(2);
    expect(through(c, 0)).toBe(true);
    expect(c.last).toBeCloseTo(16);
    expect(c.best).toBeCloseTo(16);
  });
});
