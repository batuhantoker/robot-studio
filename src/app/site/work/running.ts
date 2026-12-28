/** The tool of a robot that goes over a part: it comes up to speed and to a stop again, with its mist or light where its tip is. */
import * as THREE from 'three';
import { matVec } from '../../../core/math/linear/mat3';
import { applyTransform } from '../../../core/math/linear/transform';
import { cross } from '../../../core/math/linear/vec';
import { pointsAt } from '../../../core/site/robots/arm/aim';
import type { Finisher } from '../../../core/site/robots/cover/finisher';
import type { Hand } from './hand';

/** It takes so long to be up to speed, and to stop (s). */
const RAMP = 0.35;

export class Running {
  private power = 0;
  private t = 0;

  /** `mists` is where its mist or light is drawn, in the frame of the stage. */
  constructor(private readonly hand: Pick<Hand, 'arm' | 'rig'>, private readonly mists: THREE.Object3D) {}

  /** `dt` seconds of the stage later, with the arm at `q`. */
  goesOn(dt: number, { runs, hits, finish: { off } }: Pick<Finisher, 'runs' | 'hits' | 'finish'>, q: readonly number[]): void {
    const { rig: { run } } = this.hand;
    if (!run || (!runs && !this.power)) return;
    this.power = Math.min(1, Math.max(0, this.power + (runs ? dt : -dt) / RAMP));
    this.t += this.power * dt;
    // A part shows itself where light falls on it.
    run.set(this.power, this.t, hits && !run.sees ? off : Infinity);
    if (!run.glow) return;
    if (this.power) this.stands(run.glow, q);
    else run.glow.removeFromParent();
  }

  /** Still at once. */
  stops(): void {
    const { run } = this.hand.rig;
    this.power = this.t = 0;
    run?.set(0, 0, Infinity);
    run?.glow?.removeFromParent();
  }

  private stands(mist: THREE.Object3D, q: readonly number[]): void {
    const { arm, arm: { base } } = this.hand, { p, way, side: across } = pointsAt(arm, q), [out, side] = [way, across].map((v) => matVec(base.R, v));
    this.mists.add(mist);
    mist.position.set(...applyTransform(base, p));
    mist.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...side), new THREE.Vector3(...out), new THREE.Vector3(...cross(side, out))));
  }
}
