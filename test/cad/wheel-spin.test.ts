import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { wheelSpinner } from '@/cad/parts/wheels/spin';

const R = 0.05;

/** A youBot-like chassis: mecanum wheels at the corners, diagonal pairs of the same hand. */
function base() {
  const chassis = new THREE.Group();
  const corners: [number, number, 1 | -1][] = [[0.2, 0.15, 1], [0.2, -0.15, -1], [-0.2, 0.15, -1], [-0.2, -0.15, 1]];
  const wheels = corners.map(([x, y, hand]) => {
    const w = new THREE.Group();
    w.position.set(x, y, R);
    w.userData.spin = { r: R, hand };
    chassis.add(w);
    return w;
  });
  const root = new THREE.Group().add(chassis);
  const spin = wheelSpinner(root);
  spin();
  return { chassis, angles: () => wheels.map((w) => w.rotation.y), spin };
}

describe('mecanum wheel spin', () => {
  it('rolls every wheel forward by the distance over the radius', () => {
    const b = base();
    b.chassis.position.x = 0.1;
    b.spin();
    for (const a of b.angles()) expect(a).toBeCloseTo(0.1 / R, 9);
  });

  it('strafes with diagonal pairs turning against each other', () => {
    const b = base();
    b.chassis.position.y = 0.1;
    b.spin();
    const [fl, fr, rl, rr] = b.angles();
    expect(fl).toBeCloseTo(-0.1 / R, 9);
    expect(rr).toBeCloseTo(-0.1 / R, 9);
    expect(fr).toBeCloseTo(0.1 / R, 9);
    expect(rl).toBeCloseTo(0.1 / R, 9);
  });

  it('turns left with the left wheels back and the right wheels forward', () => {
    const b = base();
    b.chassis.rotation.z = 0.2;
    b.spin();
    const [fl, fr, rl, rr] = b.angles();
    expect(fl).toBeLessThan(0);
    expect(rl).toBeLessThan(0);
    expect(fr).toBeGreaterThan(0);
    expect(rr).toBeGreaterThan(0);
  });
});
