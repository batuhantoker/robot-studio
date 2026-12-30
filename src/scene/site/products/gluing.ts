/** The glue on what robots are leading past a nozzle just now, drawn as far as it has come. */
import * as THREE from 'three';
import { nameIn, partOf, productIn } from '../../../core/site/products/all';
import type { Dab } from '../../../core/site/products/product';
import { bead } from './joints';
import { isGone } from './kept';
import { GLUEY } from './looks';

/** So many numbers of its index draw one step of a bead. */
const STEP = 12;

const beadOn = (what: string): readonly Dab[] => productIn(what).bead(nameIn(what));

export class Gluing {
  readonly group = new THREE.Group();
  private readonly beads = new Map<string, THREE.Mesh[]>();
  private readonly used = new Map<string, number>();

  /** From here on they are told anew. */
  clear(): void {
    this.used.clear();
  }

  add(at: THREE.Matrix4, pane: string, share: number): void {
    const { beads, used } = this, n = used.get(pane) ?? 0, some = beads.get(pane) ?? [], [x, y, z] = partOf(pane).at;
    if (n === some.length) beads.set(pane, [...some, this.another(pane)]);
    const mesh = beads.get(pane)![n];
    mesh.geometry.setDrawRange(0, STEP * Math.round(share * beadOn(pane).length));
    mesh.matrix.makeTranslation(-x, -y, -z).premultiply(at);
    mesh.matrixWorldNeedsUpdate = true;
    used.set(pane, n + 1);
  }

  /** All of them have been told. */
  done(): void {
    for (const [pane, all] of this.beads) all.forEach((mesh, i) => void (mesh.visible = i < (this.used.get(pane) ?? 0)));
  }

  /** Only these products are left. */
  forget(stay: ReadonlySet<string>): void {
    for (const [pane, all] of this.beads) if (isGone(productIn(pane).id, stay)) {
      for (const mesh of all) {
        mesh.geometry.dispose();
        mesh.removeFromParent();
      }
      this.beads.delete(pane);
    }
  }

  private another(pane: string): THREE.Mesh {
    const [mesh] = bead(beadOn(pane), GLUEY());
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }
}
