import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bodyShapes, drawnParts } from '@/cad/assembly/drawn';
import { type Layer, tag } from '@/cad/common/part';
import { swept } from '@/cad/parts/wheels/swept';
import type { BodyShape } from '@/core/collision/shape';
import { planesOf } from '../../../support/planes';

const box = (size: number, layer: Layer = 'structure') => tag(new THREE.Mesh(new THREE.BoxGeometry(size, size, size)), { label: 'Box', layer }) as THREE.Mesh;
/** Lowest and highest corner of some shapes. */
const extent = (shapes: BodyShape[]) => new THREE.Box3().setFromPoints(shapes.flatMap(({ points: p }) => Array.from({ length: p.length / 3 }, (_, i) => new THREE.Vector3(p[3 * i], p[3 * i + 1], p[3 * i + 2]))));

describe('the parts that count as drawn on a body', () => {
  const only = (...parts: THREE.Object3D[]) => drawnParts([{ group: new THREE.Group().add(...parts), body: 3 }]);

  it('are all solids, not what helps to explain them or is hidden', () => {
    const hidden = box(1), holder = new THREE.Group().add(box(4));
    hidden.visible = holder.visible = false;
    const [structure, bolt, cable] = [box(1), box(2, 'fastener'), box(3, 'cable')];
    const found = only(structure, bolt, cable, box(1, 'kinematic'), hidden, holder, new THREE.Mesh(new THREE.BoxGeometry()));
    expect(found.map((p) => p.mesh().vertices)).toEqual([structure, bolt, cable].map((m) => m.geometry.attributes.position.array));
    expect(found.every((p) => p.body === 3)).toBe(true);
  });

  it('are where nested groups put them, and where a carrier stands on its body', () => {
    const inner = new THREE.Group().add(box(0.2)), group = new THREE.Group().add(inner);
    inner.position.set(0, 0, 1);
    // Where the carrier itself is drawn is a matter of the pose.
    group.position.set(9, 9, 9);
    const parts = drawnParts([{ group, body: 1, place: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(5, 0, 0) }]);
    const { min, max } = extent(bodyShapes(parts, (m) => m));
    for (const [found, want] of [[min, [4.9, -1.1, -0.1]], [max, [5.1, -0.9, 0.1]]] as const) found.toArray().forEach((v, k) => expect(v).toBeCloseTo(want[k], 5));
  });

  it('include every copy of a bolt', () => {
    const bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), undefined, 3);
    tag(bolts, { label: 'Bolts', layer: 'fastener' });
    [0, 1, 2].forEach((x) => bolts.setMatrixAt(x, new THREE.Matrix4().makeTranslation(x, 0, 0)));
    expect(extent(bodyShapes(only(bolts), (m) => m)).getSize(new THREE.Vector3()).x).toBeCloseTo(2.1, 5);
  });

  it('are read from a leaner copy of their mesh where there is one', () => {
    const drawn = box(1), vertices = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const [part] = drawnParts([{ group: new THREE.Group().add(drawn), body: 1 }], new Map([[drawn.geometry, () => ({ vertices })]]));
    expect(part.mesh().vertices).toBe(vertices);
  });

  it('are as short as they get where they give way, wherever they were when it was built', () => {
    const cups = new THREE.Group().add(box(1).translateY(0.5)), stiff = new THREE.Group().add(box(1).translateY(0.5));
    cups.userData.gives = true;
    for (const g of [cups, stiff]) { g.position.y = 2; g.scale.y = 1.4; }
    const [own, other] = [cups, stiff].map((g) => extent(bodyShapes(only(g), (m) => m)));
    expect([own.min.y, own.max.y, other.max.y].map((v) => Math.round(v * 1e3) / 1e3)).toEqual([2, 3, 3.4]);
  });

  it('go along with a jaw, each on its own', () => {
    const jaws = [0, 1].map(() => new THREE.Group().add(box(0.01), box(0.02)));
    jaws.forEach((j) => (j.userData.moves = true));
    const parts = drawnParts([{ group: new THREE.Group().add(...jaws, box(0.01)), body: 1, place: new THREE.Matrix4().makeTranslation(0, 0, 2) }]);
    jaws[1].position.x = 0.3;
    expect(parts.map((p) => p.on?.().p)).toEqual([[0, 0, 2], [0, 0, 2], [0.3, 0, 2], [0.3, 0, 2], undefined]);
    // Two parts of one jaw are one shape on it.
    expect(bodyShapes(parts, (m) => m).map((s) => s.on)).toEqual([parts[0].on, parts[2].on, undefined]);
  });
});

describe('robots of a kind', () => {
  const arm = (size = 1) => drawnParts([1, 2].map((body) => ({ group: new THREE.Group().add(box(size), box(0.5)), body, place: new THREE.Matrix4().makeTranslation(0, 0, body) })));

  it('have the same shapes, each on its own bodies and under its own names', () => {
    const [one, two] = ['one', 'two'].map((name) => bodyShapes(arm(), () => name));
    expect(two.map((s) => s.points)).toEqual(one.map((s) => s.points));
    two.forEach((s, i) => expect(s.points).toBe(one[i].points));
    expect([one, two].map((all) => [...new Set(all.map((s) => s.part))])).toEqual([['one'], ['two']]);
  });

  it('but not where one of them is made a little larger, or has a part elsewhere', () => {
    const [one, two] = [arm(), arm(1.001)].map((parts) => bodyShapes(parts, (m) => m)), other = arm();
    other[0].places = [new THREE.Matrix4().makeTranslation(0, 0, 1.001).elements];
    const three = bodyShapes(other, (m) => m);
    expect(two[0].points).not.toEqual(one[0].points);
    expect(three[0].points).not.toEqual(one[0].points);
  });
});

describe('a wheel that turns', () => {
  it('takes a round room about its axle, a little larger than its furthest points reach', () => {
    const wheel = [0.1, -0.02, 0, 0.1, 0.02, 0, 0, 0.03, 0.05, 0.04, 0, 0], { position } = swept(wheel).attributes, all = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
    const planes = planesOf(position.array);
    for (let a = 0; a < 7; a += 0.1) for (let i = 0; i < wheel.length; i += 3) {
      const p = new THREE.Vector3(wheel[i], wheel[i + 1], wheel[i + 2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      for (let k = 0; k < planes.length; k += 4) expect(planes[k] * p.x + planes[k + 1] * p.y + planes[k + 2] * p.z - planes[k + 3]).toBeLessThan(1e-6);
    }
    expect(Math.max(...all.map((v) => Math.hypot(v.x, v.z)))).toBeLessThan(0.101);
  });

  it('is one round shape, beside those of the body it is on', () => {
    const body = new THREE.Group(), chassis = box(0.2), wheels = [-1, 1].map((side) => {
      const wheel = new THREE.Group().add(box(0.06));
      wheel.userData.spin = {};
      wheel.position.y = 0.15 * side;
      return wheel;
    });
    const shapes = bodyShapes(drawnParts([{ group: body.add(chassis, ...wheels), body: 1 }]), () => 'Base');
    expect(shapes).toHaveLength(3);
    // As far out in every direction as the corners of a square one, and as wide as before.
    const { min, max } = extent(shapes.slice(1, 2));
    expect([max.x, -min.x, max.z, -min.z].every((v) => v > 0.0424 && v < 0.0434)).toBe(true);
    expect([min.y, max.y].map((v) => v.toFixed(3))).toEqual(['-0.180', '-0.120']);
  });
});
