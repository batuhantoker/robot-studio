/** A robot that isn't in control, drawn as a whole: its corners each go with their part, so that it costs a handful of draws in place of two hundred. */
import * as THREE from 'three';
import { partOf } from '../../../cad/common/part';
import { ROW, canTell, inked, painted, tell } from './paint';
import { type Piece, type Shape, borrowed, returned } from './shapes';
import { numbered } from './weld';

interface Part {
  mesh: THREE.Mesh;
  /** A size of its own, or a mirror, is in its shape already: this takes it out of its place. */
  undo: THREE.Matrix4 | null;
  /** The ball round it in its own frame, and the middle of that where it is now. */
  ball: THREE.Sphere;
  middle: THREE.Vector3;
}

const size = new THREE.Vector3(), back = new THREE.Matrix4(), place = new THREE.Matrix4(), box = new THREE.Box3(), paint: number[] = [];
const NOWHERE: number[] = Array(ROW).fill(0);

/** What re-forms as the robot moves says so, as the graphics card wants to know it too. */
const reforms = (mesh: THREE.Mesh): boolean =>
  ((mesh as THREE.InstancedMesh).instanceMatrix ?? (mesh.geometry.attributes.position as THREE.BufferAttribute)).usage === THREE.DynamicDrawUsage;

/** Whether a mesh can be a part of the whole. The others are drawn by themselves. */
const fits = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh && !!partOf(o) && canTell((o as THREE.Mesh).material as THREE.Material) && !reforms(o as THREE.Mesh);

/** How large a mesh is drawn, where that isn't 1 to 1, and less than nothing where it is a mirror. */
function sizeOf(m: THREE.Matrix4): THREE.Matrix4 | null {
  size.setFromMatrixScale(m);
  if (m.determinant() < 0) size.x *= -1;
  return size.toArray().some((s) => Math.abs(s - 1) > 1e-6) ? new THREE.Matrix4().makeScale(size.x, size.y, size.z) : null;
}

export class Whole extends THREE.Group {
  private readonly parts: Part[] = [];
  /** Each where the robot's own is. */
  private readonly alone: { from: THREE.Mesh; copy: THREE.Mesh }[] = [];
  private readonly shapes: Shape[] = [];
  private edges: THREE.BufferGeometry | null = null;
  /** Where each part is, and after that how each is painted. */
  private readonly rows: Float32Array;
  private readonly table: THREE.DataTexture;
  private readonly ball = new THREE.Sphere();

  /** `root` is the robot's model as it is shown now. It goes on being posed and is looked at each frame, but it isn't to be drawn itself. */
  constructor(private readonly root: THREE.Object3D) {
    super();
    const like = new Map<string, { first: THREE.Mesh; pieces: Piece[] }>(), ink: { part: number; line: THREE.LineSegments }[] = [];
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      const line = o as THREE.LineSegments, mesh = o as THREE.Mesh, part = this.parts.findIndex((p) => p.mesh === o.parent);
      if (line.isLineSegments && part >= 0) ink.push({ part, line });
      if (!mesh.isMesh || partOf(o)?.layer === 'kinematic') return;
      if (!fits(mesh)) return this.byItself(mesh);
      const m = mesh.material as THREE.Material, key = `${m.side} ${m.transparent} ${m.depthWrite} ${mesh.castShadow} ${mesh.receiveShadow}`;
      if (!like.has(key)) like.set(key, { first: mesh, pieces: [] });
      like.get(key)!.pieces.push(...this.join(mesh));
    });
    this.rows = new Float32Array(2 * ROW * Math.max(this.parts.length, 1));
    this.table = new THREE.DataTexture(this.rows, ROW / 4, this.rows.length / ROW, THREE.RGBAFormat, THREE.FloatType);
    // What the renderer asks of the bones of a skin, which these are to it.
    const skin = { isSkinnedMesh: true, skeleton: { boneTexture: this.table, update() {} }, bindMatrix: new THREE.Matrix4(), bindMatrixInverse: new THREE.Matrix4(), boundingSphere: this.ball, raycast() {} };
    const show = (o: THREE.Mesh | THREE.LineSegments) => this.add(Object.assign(o, skin));
    for (const { first: { material, castShadow, receiveShadow }, pieces } of like.values()) show(Object.assign(new THREE.Mesh(this.shaped(pieces), painted(material as THREE.Material)), { castShadow, receiveShadow }));
    if (ink.length) show(new THREE.LineSegments(this.edges = this.edged(ink), inked(ink[0].line.material as THREE.LineBasicMaterial)));
  }

  /** The renderer goes through a scene in order: where the robot's own meshes are is known by now if it hangs before this. */
  override updateMatrixWorld(force?: boolean): void {
    super.updateMatrixWorld(force);
    this.follow();
  }

  dispose(): void {
    this.removeFromParent();
    this.shapes.forEach(returned);
    this.edges?.dispose();
    this.table.dispose();
    for (const { copy } of this.alone) (copy as Partial<THREE.InstancedMesh>).dispose?.();
  }

  /** A mesh becomes a part, however many times it is there. */
  private join(mesh: THREE.Mesh): Piece[] {
    const { geometry: shape, instanceMatrix: places, count = 1 } = mesh as THREE.InstancedMesh, own = sizeOf(mesh.matrixWorld), part = this.parts.length;
    const pieces = Array.from({ length: count }, (_, i): Piece => {
      const by = own?.clone() ?? new THREE.Matrix4();
      return { part, shape, by: places ? by.multiply(place.fromArray(places.array, 16 * i)) : by };
    });
    this.parts.push({ mesh, undo: own?.invert() ?? null, ball: new THREE.Sphere(), middle: new THREE.Vector3() });
    // The graphics card has no use for its own shape, and gets it again once the robot is in control.
    shape.dispose();
    return pieces;
  }

  /** All copies of a mesh follow one behind the other. */
  private shaped(pieces: readonly Piece[]): THREE.BufferGeometry {
    const shape = borrowed(pieces);
    this.shapes.push(shape);
    pieces.forEach(({ part }, i) => {
      if (part !== pieces[i - 1]?.part) box.makeEmpty();
      box.union(shape.boxes[i]).getBoundingSphere(this.parts[part].ball);
    });
    return shape.all;
  }

  private byItself(from: THREE.Mesh): void {
    const { geometry, material, castShadow, receiveShadow, renderOrder, frustumCulled, instanceMatrix } = from as THREE.InstancedMesh, copy = instanceMatrix ? new THREE.InstancedMesh(geometry, material, 0) : new THREE.Mesh(geometry, material);
    Object.assign(copy, { castShadow, receiveShadow, renderOrder, frustumCulled, matrixAutoUpdate: false, matrixWorldAutoUpdate: false, matrixWorld: from.matrixWorld, raycast() {} });
    if (instanceMatrix) Object.assign(copy, { instanceMatrix });
    this.alone.push({ from, copy });
    this.add(copy);
  }

  /** The lines along the edges of parts. */
  private edged(ink: readonly { part: number; line: THREE.LineSegments }[]): THREE.BufferGeometry {
    const each = ink.map(({ part, line: { geometry } }) => {
      const { undo } = this.parts[part], { position } = (undo ? geometry.clone().applyMatrix4(undo.clone().invert()) : geometry).attributes;
      return { part, array: position.array, corners: position.count };
    }), all = new Float32Array(3 * each.reduce((n, e) => n + e.corners, 0));
    let at = 0;
    for (const { array } of each) at = (all.set(array, at), at + array.length);
    return numbered(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(all, 3)), each);
  }

  private isShown(o: THREE.Object3D): boolean {
    for (let n: THREE.Object3D | null = o; n?.visible; n = n.parent) if (n === this.root) return true;
    return false;
  }

  /** Every part to where its mesh is by now, painted as that is. */
  private follow(): void {
    const { rows, parts, ball } = this;
    let changed = false;
    const write = (what: readonly number[], at: number) => {
      for (let i = 0; i < ROW; i++) {
        const v = Math.fround(what[i]);
        if (rows[at + i] !== v) [rows[at + i], changed] = [v, true];
      }
    };
    back.copy(this.matrixWorld).invert();
    box.makeEmpty();
    parts.forEach(({ mesh, undo, ball: { center }, middle }, i) => {
      const shown = this.isShown(mesh);
      place.multiplyMatrices(back, mesh.matrixWorld);
      if (undo) place.multiply(undo);
      write(shown ? place.elements : NOWHERE, ROW * i);
      tell(mesh.material as THREE.MeshStandardMaterial, paint);
      write(paint, ROW * (parts.length + i));
      if (shown) box.expandByPoint(middle.copy(center).applyMatrix4(place));
    });
    if (changed) this.table.needsUpdate = true;
    box.getCenter(ball.center);
    ball.radius = parts.reduce((r, p) => Math.max(r, p.middle.distanceTo(ball.center) + p.ball.radius), 0);
    for (const { from, copy } of this.alone) {
      copy.visible = this.isShown(from);
      [copy.geometry, copy.material] = [from.geometry, from.material];
      if ((from as THREE.InstancedMesh).isInstancedMesh) (copy as THREE.InstancedMesh).count = (from as THREE.InstancedMesh).count;
    }
  }
}
