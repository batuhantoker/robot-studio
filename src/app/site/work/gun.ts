/** The gun of a robot that welds: it shuts on the sheets and opens again, and its sparks stay where they were made while the arm goes on. */
import type * as THREE from 'three';
import { SPOT } from '../../../core/robot/effectors/spot';
import type { Welder } from '../../../core/site/robots/line/seams/welder';
import { glowAt } from './glow';
import type { Hand } from './hand';

export class Gun {
  /** What its sparks fly from. */
  private lit: Welder['flash'] = null;

  /** `sparks` is where they are drawn, in the frame of the stage. */
  constructor(private readonly hand: Pick<Hand, 'arm' | 'rig'>, private readonly sparks: THREE.Object3D) {}

  /** As it is at that time of the stage (s). */
  goesOn(time: number, { gap, flash }: Pick<Welder, 'gap' | 'flash'>): void {
    const { arm, rig: { run } } = this.hand, { within = 1, after = 0 } = run?.lays ?? {}, since = flash ? time - flash.since : Infinity;
    if (since >= after) this.stops();
    else if (flash !== this.lit && run?.glow) glowAt(run.glow, this.sparks, arm, (this.lit = flash)!.q);
    run?.set(1 - gap / within, this.lit ? SPOT.shuts + since : 0, 0);
  }

  /** No more sparks; somebody else may have use for them now. */
  stops(): void {
    const { glow } = this.hand.rig.run ?? {};
    this.lit = null;
    if (glow?.parent === this.sparks) glow.removeFromParent();
  }
}
