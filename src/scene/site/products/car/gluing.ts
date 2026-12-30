/** The glue on panes that robots are leading past a nozzle just now, drawn as far as it has come. */
import * as THREE from 'three';
import { type Pane, glueLines } from '../../../../core/site/products/car/joints/glue';
import { PANELS } from '../../../../core/site/products/car/panels';
import { bead } from './joints';
import { GLUEY } from './looks';

/** So many numbers of its index draw one step of a bead. */
const STEP = 12;

export class Gluing {
  readonly group = new THREE.Group();
  private readonly beads = new Map<Pane, THREE.Mesh[]>();
  private readonly used = new Map<Pane, number>();

  /** From here on they are told anew. */
  clear(): void {
    this.used.clear();
  }

  add(at: THREE.Matrix4, pane: Pane, share: number): void {
    const { beads, used } = this, n = used.get(pane) ?? 0, some = beads.get(pane) ?? [], [x, y, z] = PANELS[pane].at;
    if (n === some.length) beads.set(pane, [...some, this.another(pane)]);
    const mesh = beads.get(pane)![n];
    mesh.geometry.setDrawRange(0, STEP * Math.round(share * glueLines()[pane].length));
    mesh.matrix.makeTranslation(-x, -y, -z).premultiply(at);
    mesh.matrixWorldNeedsUpdate = true;
    used.set(pane, n + 1);
  }

  /** All of them have been told. */
  done(): void {
    for (const [pane, all] of this.beads) all.forEach((mesh, i) => void (mesh.visible = i < (this.used.get(pane) ?? 0)));
  }

  private another(pane: Pane): THREE.Mesh {
    const [mesh] = bead(pane, GLUEY());
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return mesh;
  }
}
