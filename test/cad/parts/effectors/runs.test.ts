/** Tools that work on a part instead of holding it: what moves in them, and how they come back to rest. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { partOf } from '@/cad/common/part';
import { MaterialSet } from '@/cad/materials/library';
import { isShining } from '@/cad/parts/effectors/laser';
import { SHUT } from '@/cad/parts/effectors/process/weld-gun';
import { GONE, HOT } from '@/cad/parts/effectors/sparks';
import type { Effector } from '@/cad/parts/effectors/types';
import { EFFECTOR_BUILDERS } from '@/cad/registry/effectors';
import { EFFECTOR_LIST } from '@/core/robot/effectors/kinds';
import type { EffectorKind } from '@/core/robot/schema/types';

const S = 0.04;
const made = (kind: EffectorKind): Effector =>
  EFFECTOR_BUILDERS[kind]({ mats: new MaterialSet(), flange: new THREE.Vector3(), tip: new THREE.Vector3(), approach: new THREE.Vector3(0, 1, 0), size: S, payload: 0 });

/** Where every part is and how it is turned. */
function poses(e: Effector): Map<string, THREE.Matrix4> {
  const out = new Map<string, THREE.Matrix4>();
  e.group.updateMatrixWorld(true);
  e.group.traverse((o) => partOf(o) && out.set(partOf(o)!.label, o.matrixWorld.clone()));
  return out;
}

const moved = (a: Map<string, THREE.Matrix4>, b: Map<string, THREE.Matrix4>) => [...a].filter(([label, m]) => !m.equals(b.get(label)!)).map(([label]) => label);
const place = (e: Effector, label: string) => new THREE.Vector3().setFromMatrixPosition(poses(e).get(label)!);

describe('tools that run', () => {
  const running = EFFECTOR_LIST.filter((e) => made(e.kind).run).map((e) => e.kind);

  it('are all those that do not grip, but for the bare flange', () => {
    expect(running).toEqual(EFFECTOR_LIST.filter((e) => !e.grips && e.kind !== 'flange').map((e) => e.kind));
  });

  it('move or shine while they run, and are at rest again when they stop', () => {
    for (const kind of running) {
      const e = made(kind), rest = poses(e);
      e.run!.set(1, 0.4, 0.2 * S);
      expect(moved(rest, poses(e)).length > 0 || !!e.run!.glow, kind).toBe(true);
      e.run!.set(0, 0, Infinity);
      expect(moved(rest, poses(e)), kind).toEqual([]);
    }
  });

  it('keep their light and mist out of the tool itself: those are drawn elsewhere', () => {
    for (const kind of running) expect(made(kind).run!.glow?.parent ?? null, kind).toBeNull();
  });
});

describe('the screwdriver', () => {
  it('brings its screw down to the surface and in by the thread, in the time it says it takes', () => {
    const e = made('screwdriver'), { set, lays } = e.run!, from = place(e, 'Screw').y, room = 0.2 * S;
    set(1, lays!.after! / 2, room);
    const half = place(e, 'Screw').y - from;
    set(1, lays!.after!, room);
    const all = place(e, 'Screw').y - from;
    expect(half).toBeGreaterThan(0);
    expect(all).toBeGreaterThan(half);
    expect(all).toBeCloseTo(room + 0.3 * S, 6);
  });

  it('only turns its bit with no surface in reach', () => {
    const e = made('screwdriver'), from = place(e, 'Screw').y;
    e.run!.set(1, 1, 1);
    expect(place(e, 'Screw').y).toBeCloseTo(from, 9);
  });
});

describe('the spot welding gun', () => {
  const ends = (e: Effector) => ['Upper electrode', 'Lower electrode'].map((label) => {
    const box = new THREE.Box3();
    e.group.updateMatrixWorld(true);
    e.group.traverse((o) => partOf(o)?.label === label && box.setFromObject(o));
    return label[0] === 'U' ? box.max.y : box.min.y;
  });

  it('presses its electrodes together where its tool point is, and opens again', () => {
    const e = made('weld_gun'), room = () => { const [upper, lower] = ends(e); return lower - upper; }, open = room();
    expect(open).toBeCloseTo(0.62 * S, 6);
    e.run!.set(1, 0, 0);
    expect(room()).toBeLessThan(0.03 * S);
    for (const y of ends(e)) expect(Math.abs(y - e.reach)).toBeLessThan(0.03 * S);
    e.run!.set(0, 2, 0);
    expect(room()).toBeCloseTo(open, 9);
  });

  it('throws sparks once it is shut, for a moment longer than the current flows', () => {
    const { run } = made('weld_gun'), [streaks, flash] = run!.glow!.children, seen = (t: number) => { run!.set(1, t, 0); return [streaks.visible, flash.visible]; };
    expect([0, SHUT + 0.1, SHUT + HOT + 0.1, SHUT + GONE + 0.1].map(seen)).toEqual([[false, false], [true, true], [true, false], [false, false]]);
    expect(run!.lays!.after).toBeGreaterThan(SHUT + HOT);
  });
});

describe('the sander', () => {
  it('swings its pad round a small circle, inside the room it asks for', () => {
    const e = made('sander'), off: number[] = [];
    for (let t = 0; t < 1; t += 0.05) {
      e.run!.set(1, t, 0);
      const p = place(e, 'Sanding disc');
      off.push(Math.hypot(p.x, p.z));
    }
    for (const r of off) expect(r).toBeCloseTo(0.08 * S, 6);
    e.group.updateMatrixWorld(true);
    const pad = new THREE.Box3();
    e.group.traverse((o) => partOf(o)?.label === 'Sanding disc' && pad.setFromObject(o, true));
    expect(Math.max(pad.max.x, -pad.min.x)).toBeLessThanOrEqual(e.run!.foot! + 1e-6);
  });
});

describe('the scanner', () => {
  const { run } = made('scanner'), { wide, long, off, far } = run!.sees!;
  const lit = (room: number) => {
    run!.set(1, 1, room);
    const box = new THREE.Box3();
    run!.glow!.traverseVisible((o) => (o as THREE.Mesh).isMesh && box.union(new THREE.Box3().setFromObject(o, true)));
    return box.getSize(new THREE.Vector3()).toArray();
  };

  it('lights up as much as it sees, on a flat surface or as far as it goes', () => {
    [wide, off, long].forEach((v, k) => expect(lit(off)[k]).toBeCloseTo(v, 6));
    [wide, off, long].forEach((v, k) => expect(lit(Infinity)[k]).toBeCloseTo((v * far) / off, 6));
  });

  it('shines on parts only while it runs', () => {
    run!.set(0.1, 0, Infinity);
    expect(isShining()).toBe(true);
    run!.set(0, 0, Infinity);
    expect(isShining()).toBe(false);
  });
});

describe('the spray gun', () => {
  it('draws its needle back to open the nozzle', () => {
    const e = made('spray_gun'), from = place(e, 'Needle').y;
    e.run!.set(1, 1, 0.1);
    expect(place(e, 'Needle').y).toBeLessThan(from);
  });

  it('ends its mist at the surface, and runs it out into the open where there is none', () => {
    const { run } = made('spray_gun'), long = (room: number) => {
      run!.set(1, 1, room);
      return new THREE.Box3().setFromObject(run!.glow!, true).max.y;
    };
    expect(long(0.1)).toBeCloseTo(0.1, 6);
    expect(long(10)).toBeCloseTo(run!.lays!.within, 6);
  });

  it('sprays the colour it is told to, and its own again after that', () => {
    const { run } = made('spray_gun'), cones = run!.glow!.children as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[], colours = () => [...new Set(cones.map((c) => (c.material.uniforms.color.value as THREE.Color).getHexString()))], own = colours();
    run!.tint!('#b3151f');
    const [red] = colours(), { r, g, b } = new THREE.Color(`#${red}`);
    expect([own.length, colours().length, r > g + 0.15, r > b + 0.15]).toEqual([1, 1, true, true]);
    run!.tint!();
    expect(colours()).toEqual(own);
  });
});
