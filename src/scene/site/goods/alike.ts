/** Goods that look alike, drawn in one go wherever they lie. */
import * as THREE from 'three';

/** It has room for so many at first, and then for twice as many each time. */
const FIRST = 32;

export class Alike {
  readonly group = new THREE.Group();
  private readonly parts: { all: THREE.InstancedMesh; at: THREE.Matrix4 }[] = [];
  private room = FIRST;
  private many = 0;
  private readonly place = new THREE.Matrix4();

  /** `one` of them, wherever it is. */
  constructor(one: THREE.Object3D) {
    one.updateWorldMatrix(true, true);
    const home = one.matrixWorld.clone().invert();
    one.traverse((o) => {
      const { isMesh, geometry, material, castShadow, receiveShadow, matrixWorld } = o as THREE.Mesh;
      if (!isMesh) return;
      const all = new THREE.InstancedMesh(geometry, material, FIRST);
      // They lie all over the stage.
      Object.assign(all, { castShadow, receiveShadow, frustumCulled: false });
      all.userData.shared = true;
      this.parts.push({ all, at: home.clone().multiply(matrixWorld) });
      this.group.add(all);
    });
  }

  /** From here on they are told anew. */
  clear(): void {
    this.many = 0;
  }

  add(at: THREE.Matrix4): void {
    if (this.many === this.room) this.grow();
    for (const { all, at: own } of this.parts) {
      const { elements } = this.place.multiplyMatrices(at, own), { array } = all.instanceMatrix, from = 16 * this.many;
      for (let i = 0; i < 16; i++) {
        const v = Math.fround(elements[i]);
        if (array[from + i] === v) continue;
        array[from + i] = v;
        all.instanceMatrix.needsUpdate = true;
      }
    }
    this.many++;
  }

  /** All of them have been told. */
  done(): void {
    this.group.visible = this.many > 0;
    for (const { all } of this.parts) all.count = this.many;
  }

  dispose(): void {
    for (const { all } of this.parts) all.dispose();
    this.group.removeFromParent();
  }

  private grow(): void {
    this.room *= 2;
    for (const { all } of this.parts) {
      const more = new THREE.InstancedBufferAttribute(new Float32Array(16 * this.room), 16);
      more.array.set(all.instanceMatrix.array);
      all.dispose();
      all.instanceMatrix = more;
    }
  }
}
