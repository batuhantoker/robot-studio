/** Things that aren't on the stage yet, drawn pale where they would stand. */
import * as THREE from 'three';
import type { Placed } from '../../../core/site/layout';
import { Plant } from '../../../core/site/run/plant';
import type { Drawing } from '../drawing';
import { DRAWS } from '../draws';
import { isShared } from '../paints';
import { release } from '../shapes';

const PALE = 0.4;

/** Its own copies of the paints, which others use as they are. */
function pale(root: THREE.Object3D): void {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material) return;
    mesh.castShadow = false;
    const of = (m: THREE.Material) => {
      const copy = m.clone();
      Object.assign(copy, { transparent: true, opacity: m.opacity * PALE, depthWrite: false });
      if (!isShared(m)) m.dispose();
      return copy;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(of) : of(mesh.material);
  });
}

export class Ghost {
  readonly group = new THREE.Group();
  private shown: { as: string; roots: THREE.Group[] }[] = [];

  show(things: readonly Placed[]): void {
    const wanted = things.map((p) => ({ p, as: JSON.stringify([p.kind.id, p.it]) })), left = [...this.shown];
    this.shown = wanted.map(({ p, as }) => {
      const i = left.findIndex((s) => s.as === as), found = i < 0 ? { as, roots: this.made(p) } : left.splice(i, 1)[0];
      for (const root of found.roots) {
        root.position.set(p.item.at.x, p.item.at.y, 0);
        root.rotation.z = p.item.at.yaw;
      }
      return found;
    });
    for (const { roots } of left) roots.forEach(release);
  }

  private made({ item, it }: Placed): THREE.Group[] {
    const drawing: Drawing = DRAWS[item.kind](it), alone = new Plant({ id: 'ghost', name: '', items: [{ ...item, at: { x: 0, y: 0, yaw: 0 } }] });
    drawing.pose?.(alone.memory(item.id), 0);
    const roots = [drawing.group, drawing.seeThrough].filter((g) => g !== undefined);
    for (const root of roots) {
      pale(root);
      this.group.add(root);
    }
    return roots;
  }
}
