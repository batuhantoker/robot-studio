/** The tool of a robot that goes over a part: it comes up to speed and to a stop again, with its mist or light where its tip is. */
import type * as THREE from 'three';
import type { Finisher } from '../../../core/site/robots/cover/finisher';
import { glowAt } from './glow';
import type { Hand } from './hand';

/** It takes so long to be up to speed, and to stop (s). */
const RAMP = 0.35;

export class Running {
  private power = 0;
  private t = 0;

  /** `mists` is where its mist or light is drawn, in the frame of the stage. */
  constructor(private readonly hand: Pick<Hand, 'arm' | 'rig'>, private readonly mists: THREE.Object3D) {}

  /** `dt` seconds of the stage later, with the arm at `q`. */
  goesOn(dt: number, { runs, hits, finish: { off }, color }: Pick<Finisher, 'runs' | 'hits' | 'finish'> & { color?: string }, q: readonly number[]): void {
    const { arm, rig: { run } } = this.hand;
    if (!run || (!runs && !this.power)) return;
    this.power = Math.min(1, Math.max(0, this.power + (runs ? dt : -dt) / RAMP));
    this.t += this.power * dt;
    // A part shows itself where light falls on it.
    run.set(this.power, this.t, hits && !run.sees ? off : Infinity);
    if (!run.glow) return;
    if (runs) run.tint?.(color);
    if (this.power) glowAt(run.glow, this.mists, arm, q);
    else run.glow.removeFromParent();
  }

  /** Still at once. */
  stops(): void {
    const { run } = this.hand.rig;
    this.power = this.t = 0;
    run?.set(0, 0, Infinity);
    run?.tint?.();
    run?.glow?.removeFromParent();
  }
}
