/** A body that is being painted: its colour grows along each stroke, and it ends up looking as a painted one does. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Good } from '@/core/site/goods';
import { sprayed } from '@/core/site/line/crafts/paint';
import { outside } from '@/core/site/products/car/body/surface';
import { CAR } from '@/core/site/products/car/car';
import { upTo } from '@/core/site/products/steps';
import { Plant } from '@/core/site/run/plant';
import { GoodsView } from '@/scene/site/goods/view';
import { nearTo } from '@/scene/site/products/near';
import { Painting } from '@/scene/site/products/painting';
import { item, site } from '../../../support/site/made';

const { strokes } = CAR;
const PRIMED = upTo(CAR, 'primed'), DOOR = strokes().findIndex(({ way: [{ p }] }) => Math.abs(p[2] - 0.52) < 0.02 && p[1] > 0);
type Coat = THREE.Material & { heads: { value: Float32Array } };
const coatOf = (root: THREE.Object3D): THREE.Mesh => { let is: THREE.Mesh | null = null; root.traverse((o) => { if (((o as THREE.Mesh).material as Coat)?.heads) is = o as THREE.Mesh; }); return is!; };
const so = (i: number, share: number) => strokes().map((_, k) => (k === i ? share : 0));

/** What the shader makes of a corner: 0 while it is primed, 1 once it has its colour. */
function coated({ geometry: { attributes: { near, first } }, material }: THREE.Mesh, c: number): number {
  const { heads: { value } } = material as Coat, coat = (i: number, at: number) => Math.min(1, Math.max(0, (value[i] - at) / 0.18 + 0.5));
  return first.getX(c) * coat(near.getX(c), near.getY(c)) + (1 - first.getX(c)) * coat(near.getZ(c), near.getW(c));
}
const corners = (mesh: THREE.Mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, c) => ({ c, p: new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, c), is: coated(mesh, c) }));

describe('a body that is being painted', () => {
  it('is primed at first, and has its colour all over at the end', () => {
    const paint = new Painting('car', PRIMED, 'red'), mesh = coatOf(paint.group), next = coatOf(new Painting('car', PRIMED, 'red').group);
    paint.goes(strokes().map(() => 0));
    expect(corners(mesh).every((k) => k.is === 0)).toBe(true);
    paint.goes(strokes().map(() => 1));
    expect(corners(mesh).every((k) => k.is > 0.9999)).toBe(true);
    // The next one shares its shape, and has a paint of its own.
    expect([next.geometry === mesh.geometry, next.material === mesh.material]).toEqual([true, false]);
  });

  it('gets it where the gun has been, and nowhere else', () => {
    const paint = new Painting('car', PRIMED, 'blue'), mesh = coatOf(paint.group), { way } = strokes()[DOOR], [from, to] = [way[0].p[0], way.at(-1)!.p[0]], half = (from + to) / 2;
    paint.goes(so(DOOR, 0.5));
    const all = corners(mesh).filter(({ p }) => p.y > 0.6 && Math.abs(p.z - way[0].p[2]) < 0.02 && outside([p.x, p.y, p.z]) > -0.01);
    const [behind, ahead] = [1, -1].map((s) => all.filter(({ p }) => s * (p.x - half) * Math.sign(from - to) > 0.15 && Math.abs(p.x - half) < 0.7).map((k) => k.is));
    expect(behind.length).toBeGreaterThan(10);
    expect(Math.min(...behind)).toBeGreaterThan(0.5);
    expect(Math.max(...ahead)).toBe(0);
    expect(corners(mesh).filter(({ p }) => p.y < 0).every((k) => k.is === 0)).toBe(true);
  });

  it('keeps the shape of a primed one, and both its looks', () => {
    const { geometry: { attributes: a } } = coatOf(new Painting('car', PRIMED, 'red').group), n = a.position.count;
    for (const name of ['normal', 'color', 'finish', 'thenColor', 'thenFinish', 'near', 'first']) expect(a[name].count, name).toBe(n);
    expect(Array.from(a.color.array).join()).not.toBe(Array.from(a.thenColor.array).join());
    expect(nearTo(CAR, { attributes: a } as unknown as THREE.BufferGeometry).near).toBe(a.near);
    for (let c = 0; c < n; c += 97) expect([a.near.getX(c) < strokes().length, a.first.getX(c) >= 0.5, a.first.getX(c) <= 1]).toEqual([true, true, true]);
  });
});

describe('on the stage', () => {
  const bench = () => {
    const plant = new Plant(site(item('bench-1', 2))), view = new GoodsView(), car: Good = plant.make('car', 'bench-1', { x: 0, y: 0, z: 0.35, yaw: 0 });
    car.done = [...PRIMED];
    return { plant, view, car, drawn: () => { view.pose(plant); return coatOf(view.of(car)!); } };
  };
  const shown = (o: THREE.Object3D): boolean => o.visible && (!o.parent || shown(o.parent));

  it('is drawn by itself for as long as it is painted, and among the others again after that', () => {
    const { view, car, drawn } = bench();
    expect(drawn()).toBeNull();
    sprayed(car, DOOR, 0.5);
    car.begun!.colour = 'green';
    const mesh = drawn(), { value } = (mesh.material as Coat).heads, at = value[DOOR], { group } = view, gone = vi.spyOn(mesh.material as THREE.Material, 'dispose'), kept = vi.spyOn(mesh.geometry, 'dispose');
    expect([shown(mesh), group.children.filter((o) => o.visible && o.children[0] instanceof THREE.InstancedMesh)]).toEqual([true, []]);
    sprayed(car, DOOR, 0.8);
    expect(drawn()).toBe(mesh);
    expect(value[DOOR]).toBeGreaterThan(at);
    strokes().forEach((_, i) => sprayed(car, i, 1));
    expect([drawn(), gone.mock.calls.length, kept.mock.calls.length]).toEqual([null, 1, 0]);
    expect(group.children.filter((o) => o.visible && o.children[0] instanceof THREE.InstancedMesh)).toHaveLength(1);
  });

  it('may be two at a time, each as far as it has come', () => {
    const { plant, view, car } = bench(), other = plant.make('car', 'bench-1', { x: 6, y: 0, z: 0.35, yaw: 0 });
    other.done = [...PRIMED];
    sprayed(car, DOOR, 0.2);
    sprayed(other, DOOR, 0.9);
    view.pose(plant);
    const [a, b] = [car, other].map((g) => coatOf(view.of(g)!)), so = [a, b].map((m) => (m.material as Coat).heads.value[DOOR]);
    expect(a.geometry).toBe(b.geometry);
    expect(so[1] - so[0]).toBeCloseTo(0.7 * (strokes()[DOOR].long + 0.18), 4);
  });
});
