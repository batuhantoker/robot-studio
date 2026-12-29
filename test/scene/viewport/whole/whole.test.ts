/** A small model drawn as a whole: everything stands where its own mesh does, looks as that does, and goes on doing so. */
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { type PartOptions, tag } from '@/cad/common/part';
import { Whole } from '@/scene/viewport/whole/whole';
import { cornersOf } from './corners';

const steel = () => new THREE.MeshPhysicalMaterial({ color: '#808080', metalness: 1 });
const piece = (of: THREE.BufferGeometry, material: THREE.Material, more: Partial<PartOptions> = {}): THREE.Mesh => tag(Object.assign(new THREE.Mesh(of, material), { castShadow: true, receiveShadow: true }), { label: 'Part', layer: 'housing', material: 'steel', ...more }) as THREE.Mesh;

/** An arm on a foot, with a cover that is a mirror of its other half, a lens, four bolts, and a cable that bends as it moves. */
function robot() {
  const root = new THREE.Group(), arm = new THREE.Group(), paint = steel();
  const foot = piece(new THREE.CylinderGeometry(0.5, 0.6, 0.2, 12), paint), beam = piece(new THREE.BoxGeometry(2, 0.3, 0.3), paint), cover = piece(new THREE.ConeGeometry(0.2, 0.7, 9), steel());
  const lens = piece(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.4, depthWrite: false }));
  const bolts = tag(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 6), paint, 4), { label: 'Bolts', layer: 'fastener' }) as THREE.InstancedMesh;
  for (let i = 0; i < 4; i++) bolts.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0.4 * Math.cos(i), 0.1, 0.4 * Math.sin(i)));
  const cable = piece(new THREE.BoxGeometry(0.1, 1, 0.1), paint, { layer: 'cable' }), axis = piece(new THREE.BoxGeometry(5, 0.1, 0.1), paint, { layer: 'kinematic' });
  (cable.geometry.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
  const line = new THREE.LineSegments(new THREE.EdgesGeometry(beam.geometry), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.2 }));
  arm.position.set(0, 0.5, 0);
  beam.position.x = 1;
  beam.add(line);
  cover.scale.set(-1, 1, 1.5);
  cover.position.set(0.3, 0.4, 0.2);
  lens.position.x = 2.1;
  arm.add(beam, cover, lens);
  root.add(foot, bolts, arm, cable, axis);
  return { root, arm, foot, beam, cover, lens, bolts, cable, line };
}

/** Those that stand there now: robots of a kind share their shapes until the last of them goes. */
const there = new Set<Whole>();
afterEach(() => { for (const whole of there) whole.dispose(); there.clear(); });

/** As the stage has it: the model isn't shown, and what is drawn of it hangs beside it. */
function stood(root: THREE.Object3D) {
  const holder = new THREE.Group(), carrier = new THREE.Group(), whole = new Whole(root);
  there.add(whole);
  carrier.add(root);
  holder.add(carrier, whole);
  holder.position.set(4, -3, 0);
  holder.rotation.z = 0.7;
  holder.updateMatrixWorld(true);
  return { holder, whole };
}

const sorted = (all: THREE.Vector3[]) => all.map((v) => v.toArray().map((x) => (Math.round(x * 1e4) / 1e4 + 0).toFixed(4)).join(' ')).sort();

function expectSame(root: THREE.Object3D, whole: Whole) {
  const is = cornersOf(whole), its = cornersOf(root);
  expect(is.faces).toHaveLength(its.faces.length);
  expect(sorted(is.faces)).toEqual(sorted(its.faces));
  expect(sorted(is.lines)).toEqual(sorted(its.lines));
}

const only = (whole: Whole) => whole.children as (THREE.Mesh & { skeleton?: { boneTexture: THREE.DataTexture } })[];

describe('a robot drawn as a whole', () => {
  it('has every part where its mesh is, also once that has moved', () => {
    const { root, arm, cover, holder, whole } = (() => { const r = robot(); return { ...r, ...stood(r.root) }; })();
    expectSame(root, whole);
    arm.rotation.z = 0.8;
    cover.position.x = 0.9;
    holder.position.x = 9;
    holder.updateMatrixWorld(true);
    expectSame(root, whole);
  });

  it('is one draw for all that is seen alike, one for its lines, and one for each thing that re-forms', () => {
    const { root } = robot(), { whole } = stood(root), drawn = only(whole);
    // The lens lets light through, bolts take no shadow, and the cable bends.
    expect(drawn.filter((o) => o.isMesh && o.skeleton)).toHaveLength(3);
    expect(drawn.filter((o) => !o.isMesh)).toHaveLength(1);
    expect(drawn.filter((o) => o.isMesh && !o.skeleton)).toHaveLength(1);
  });

  it('shows what is shown, and nothing of the lines that only explain it', () => {
    const { root, beam, arm, cable } = robot(), { holder, whole } = stood(root), all = cornersOf(whole).faces.length;
    const now = (o: THREE.Object3D, visible: boolean) => {
      o.visible = visible;
      holder.updateMatrixWorld(true);
      expectSame(root, whole);
      return cornersOf(whole).faces.length;
    };
    expect(all - now(beam, false)).toBe(36);
    expect(now(beam, true)).toBe(all);
    for (const o of [arm, cable]) {
      expect(now(o, false)).toBeLessThan(all);
      expect(now(o, true)).toBe(all);
    }
  });

  it('is painted as its meshes are at that moment', () => {
    const { root, lens, foot } = robot(), { holder, whole } = stood(root), table = only(whole).find((o) => o.skeleton)!.skeleton!.boneTexture, data = table.image.data as Float32Array;
    const parts = data.length / 32, row = (i: number) => [...data.subarray(16 * (parts + i), 16 * (parts + i) + 5)];
    expect(row(0)[4]).toBe(1);
    Object.assign(foot.material, { metalness: 0.25 });
    lens.material = new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.4, depthWrite: false, color: '#ff0000' });
    const { version } = table;
    holder.updateMatrixWorld(true);
    expect(table.version).toBe(version + 1);
    expect(row(0)[4]).toBe(0.25);
    expect(Array.from({ length: parts }, (_, i) => row(i).slice(0, 3))).toContainEqual([1, 0, 0]);
    holder.updateMatrixWorld(true);
    expect(table.version, 'nothing new for the graphics card while nothing changes').toBe(version + 1);
  });

  it('draws what re-forms from the mesh itself', () => {
    const { root, cable } = robot(), { holder, whole } = stood(root);
    cable.geometry = new THREE.SphereGeometry(0.3, 6, 4);
    cable.position.y = 2;
    holder.updateMatrixWorld(true);
    expectSame(root, whole);
  });

  it('is seen wherever any of it is', () => {
    const { root, arm } = robot(), { holder, whole } = stood(root);
    for (const turn of [0, 1, 2.5, -1.2]) {
      arm.rotation.z = turn;
      holder.updateMatrixWorld(true);
      for (const o of only(whole)) {
        const ball = (o as unknown as { boundingSphere?: THREE.Sphere }).boundingSphere?.clone().applyMatrix4(o.matrixWorld);
        if (ball) for (const v of cornersOf(o).faces) expect(ball.distanceToPoint(v)).toBeLessThan(1e-5);
      }
    }
  });

  it('is never what is clicked: that stays with the meshes', () => {
    const { root } = robot(), { whole } = stood(root), down = new THREE.Raycaster(whole.getWorldPosition(new THREE.Vector3()).add({ x: 0, y: 9, z: 0 }), new THREE.Vector3(0, -1, 0));
    expect(down.intersectObject(whole, true)).toEqual([]);
    expect(down.intersectObject(root, true).length).toBeGreaterThan(0);
  });

  it('leaves nothing of the meshes on the graphics card but what is still drawn', () => {
    const { root, foot, beam, bolts, cable } = robot(), freed: THREE.Object3D[] = [], all = [foot, beam, bolts, cable];
    for (const o of all) o.geometry.addEventListener('dispose', () => freed.push(o));
    stood(root);
    expect(freed).toEqual([foot, bolts, beam]);
  });

  it('has the shapes of another of its kind, and leaves them to that when it goes', () => {
    const [one, two] = [robot(), robot()].map(({ root }) => stood(root).whole), [drawn, others] = [one, two].map((whole) => only(whole).filter((o) => o.skeleton)), freed: string[] = [];
    // Their lines are as each of them is inked.
    expect(drawn.map((o, i) => [o.isMesh, o.geometry === others[i].geometry])).toEqual([[true, true], [true, true], [true, true], [undefined, false]]);
    for (const o of others) o.geometry.addEventListener('dispose', () => freed.push(o.uuid));
    one.dispose();
    there.delete(one);
    expect(freed).toEqual([]);
  });

  it('gives back what it took when it goes', () => {
    const { root } = robot(), { holder, whole } = stood(root), kept = root.children.length, freed: string[] = [];
    for (const o of only(whole)) if (o.skeleton) o.geometry.addEventListener('dispose', () => freed.push(o.uuid));
    whole.dispose();
    there.delete(whole);
    expect(freed).toHaveLength(4);
    expect(holder.children).not.toContain(whole);
    expect(root.children).toHaveLength(kept);
  });
});
