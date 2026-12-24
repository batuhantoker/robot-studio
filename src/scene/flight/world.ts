/**
 * The place an aerial robot flies: an airfield in rolling country under an open sky, with its own sun, haze and
 * ring course. It replaces the studio set while flying. The sun's shadow follows the craft, so it stays sharp
 * on the ground below at any height.
 */
import * as THREE from 'three';
import { Course, layGates } from './course';
import { PAD_AT, createField, createPad } from './field/field';
import { createSky } from './sky';
import { RUNWAY, createLake, createTerrain, heightAt } from './terrain';
import { createTrees } from './trees';

export interface FlightSetup {
  wing: boolean;
  span: number;
  /** Cruise speed (m/s) and the height it hovers or cruises at (m above the ground). */
  cruise: number;
  hover: number;
}

export interface FlightStart {
  /** Where the craft's lowest point starts, and its heading. */
  at: THREE.Vector3;
  yaw: number;
  airborne: boolean;
}

const SUN = new THREE.Vector3(-0.52, -0.5, 0.69).normalize();
const HAZE = new THREE.Color('#c4d4e3');

export class FlightWorld {
  readonly group = new THREE.Group();
  readonly course = new Course();
  readonly fog = new THREE.Fog(HAZE, 200, 2400);
  /** How far the view reaches (m), for the camera's far plane. */
  range = 2400;
  private readonly sun = new THREE.DirectionalLight('#fff1dc', 2.1);
  private readonly field = createField();
  private pad: THREE.Mesh | null = null;
  private saved: { fog: THREE.Scene['fog']; environment: number } | null = null;

  constructor() {
    this.group.name = 'flight-world';
    const hemi = new THREE.HemisphereLight('#d6e6f7', '#6c7b4b', 0.9);
    hemi.position.set(0, 0, 1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.radius = 2;
    this.group.add(hemi, this.sun, this.sun.target, createSky(SUN), createTerrain(), createLake(new THREE.Color('#9fbcd6'), SUN), this.field.group, createTrees(), this.course.group);
  }

  /** Ground or roof height under a point. */
  groundAt = (x: number, y: number): number => Math.max(heightAt(x, y), this.field.roofAt(x, y) ?? -Infinity);

  /** The top of a building at a point, or null in the open. */
  roofAt(x: number, y: number): number | null {
    return this.field.roofAt(x, y);
  }

  /** Lay out the start, the pad and the course for a craft, and size the view to how fast it goes. */
  setup(o: FlightSetup): FlightStart {
    this.range = THREE.MathUtils.clamp(o.cruise * 130, 700, 2600);
    this.fog.near = 0.3 * this.range;
    this.fog.far = this.range;
    if (this.pad) {
      this.pad.geometry.dispose();
      this.pad.removeFromParent();
      this.pad = null;
    }
    let start: FlightStart;
    if (o.wing) {
      const x = -RUNWAY.length / 2 - 140;
      start = { at: new THREE.Vector3(x, 0, heightAt(x, 0) + Math.max(2 * o.cruise, 30)), yaw: 0, airborne: true };
    } else {
      const r = THREE.MathUtils.clamp(o.span * 2.2, 0.5, 6);
      this.pad = createPad(r);
      this.pad.position.set(PAD_AT.x, PAD_AT.y, 0.03);
      this.group.add(this.pad);
      start = { at: new THREE.Vector3(PAD_AT.x, PAD_AT.y, 0.03), yaw: 0, airborne: false };
    }
    const ring = o.wing ? THREE.MathUtils.clamp(o.span * 3, 5, 9) : THREE.MathUtils.clamp(o.span * 3.2, 0.6, 4);
    const lo = o.wing ? 30 : Math.max(o.hover * 0.8, ring * 1.4);
    const hi = o.wing ? 44 : Math.max(o.hover * 2.2, lo + ring);
    const loop = o.wing ? THREE.MathUtils.clamp(o.cruise * 9, 120, 220) : THREE.MathUtils.clamp(o.cruise * 9, 25, 110);
    this.course.lay(layGates({ start: start.at.clone().setZ(0), yaw: start.yaw, loop, ring, height: [lo, hi] }, heightAt));
    return start;
  }

  attach(scene: THREE.Scene): void {
    if (this.saved) return;
    this.saved = { fog: scene.fog, environment: scene.environmentIntensity };
    scene.fog = this.fog;
    scene.environmentIntensity = 0.5;
  }

  detach(scene: THREE.Scene): void {
    if (!this.saved) return;
    scene.fog = this.saved.fog;
    scene.environmentIntensity = this.saved.environment;
    this.saved = null;
  }

  /** Keep the sun's shadow on the craft (centre and radius), and move what moves. */
  update(dt: number, focus: THREE.Vector3, radius: number): void {
    const r = Math.max(radius, 0.05) * 1.6, back = Math.max(20 * r, 6);
    this.sun.position.copy(focus).addScaledVector(SUN, back);
    this.sun.target.position.copy(focus);
    this.sun.target.updateMatrixWorld();
    const cam = this.sun.shadow.camera;
    const below = Math.max(focus.z - heightAt(focus.x, focus.y), 0) / SUN.z;
    if (cam.right !== r || cam.far < back + below + r) {
      cam.left = cam.bottom = -r;
      cam.right = cam.top = r;
      cam.near = Math.max(0.01, back - 4 * r);
      cam.far = back + below + 4 * r + 10;
      cam.updateProjectionMatrix();
      this.sun.shadow.normalBias = 0.01 * r;
    }
    this.field.update(dt);
    this.course.update(dt);
  }
}
