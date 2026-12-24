/** The active robot taken apart as the view asks: cut, isolated, painted and exploded, with the section's plane and caps beside it. */
import * as THREE from 'three';
import { type Assembly, moduleOf } from '../../cad/assembly/types';
import type { Look } from '../look/types';
import { Cutaway } from './cutaway';
import { explodeParts } from './explode';
import type { Cut } from './materials';
import { type Section, type SectionAxis, SectionPlane } from './section';

export interface TeardownView {
  cut: Cut;
  look: Look;
  explode: number;
  isolate: string | null;
  section: Section;
}

export class Teardown {
  /** As last applied. */
  view: TeardownView = { cut: 'solid', look: 'studio', explode: 0, isolate: null, section: { axis: 'y', offset: 0 } };
  /** World-space section extras: the cutaway's caps and ghost, and the plane's outline. */
  readonly sectionLayer = new THREE.Group();
  private readonly sectionPlane = new SectionPlane();
  private root: THREE.Object3D | null = null;
  private cutaway: Cutaway | null = null;

  constructor() {
    this.sectionLayer.add(this.sectionPlane.group);
  }

  /** Take on the robot now in `carrier`; the last one gets its own materials back. */
  take({ root, kind }: Assembly, carrier: THREE.Object3D): void {
    this.cutaway?.dispose();
    this.root = root;
    this.sectionPlane.measure(root, carrier);
    this.cutaway = new Cutaway(root, kind);
    this.sectionLayer.add(this.cutaway.section);
  }

  /** `force` re-applies materials even when cut, isolate and look are unchanged (a new robot, a flash undone). */
  apply(view: TeardownView, force = false): void {
    const was = this.view;
    this.view = view;
    this.sectionPlane.group.visible = view.cut === 'section';
    if (!this.root || !this.cutaway) return;
    // Explode and the section's position change every frame on a tour; swapping materials then is wasted work.
    if (force || view.cut !== was.cut || view.isolate !== was.isolate || view.look !== was.look) this.cutaway.apply(view.cut, view.isolate, view.look);
    explodeParts(this.root, view.explode, view.isolate, moduleOf);
  }

  /** Cut where the section stands, each frame once the robot is posed and grounded; returns what cuts, if anything does. */
  cut(holder: THREE.Object3D, carrier: THREE.Object3D, camera: THREE.Camera): Cutaway | null {
    const cutting = this.view.cut === 'section' ? this.cutaway : null;
    if (cutting) {
      // Grounding lifted the holder after its last matrix update; the section copies need this frame's.
      holder.updateMatrixWorld(true);
      cutting.cutAt(this.sectionPlane.place(this.view.section, carrier, camera));
    }
    return cutting;
  }

  /** The section axis that suits the active robot's shape. */
  sectionAxis(): SectionAxis {
    return this.sectionPlane.defaultAxis();
  }

  transparentView(): boolean {
    // Glass and ghosts are transparent; AO would darken them as if they were solid.
    return this.view.cut === 'glass' || !!this.view.isolate;
  }

  /** Briefly paint a part in the accent so it can be found on the model. */
  flash(o: THREE.Object3D): void {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const original = mesh.material;
    mesh.material = new THREE.MeshBasicMaterial({ color: '#d6182b', depthTest: false, transparent: true, opacity: 0.9 });
    mesh.renderOrder = 30;
    window.setTimeout(() => {
      (mesh.material as THREE.Material).dispose();
      mesh.material = original;
      mesh.renderOrder = 0;
      this.apply(this.view, true);
    }, 1100);
  }
}
