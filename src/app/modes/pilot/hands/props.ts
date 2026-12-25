/** What a humanoid's hands hold: loose things of the setting, taken by closing on them and put down by letting go. */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import type { Prop } from '../../../../scene/stage/environment';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import { drawnJaws } from '../../../robots/tools/drawn-jaws';
import { type Fit, fitPart } from '../arm/grip/fit';
import type { Hands, Side } from './hands';

export class HandProps {
  /** What each hand holds, riding a group kept on that hand's frame. */
  readonly held: [Prop | null, Prop | null] = [null, null];
  /** How that lies in a hand with fingers or jaws. */
  private readonly fits: [Fit | null, Fit | null] = [null, null];
  private readonly grasps: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];

  constructor(private readonly viewport: Viewport) {}

  /** Close on the loose object nearest the hand, if one is within a hand's span of it; returns how wide its grip is then (m). */
  grab(s: RobotSession, h: Hands, q: number[], side: Side): number | null {
    this.follow(s, h, q);
    const at = this.viewport.overlay.localToWorld(new THREE.Vector3(...h.tip(q, side)));
    const prop = this.viewport.props().near(at, 0.25 * h.arm(side).length), rig = h.rig(side);
    if (!prop) return null;
    this.viewport.props().take(prop, this.grasps[side]);
    this.held[side] = prop;
    this.fits[side] = rig?.grip ? fitPart(prop.object, rig.grip, rig.tool, h.gaps[side], true, rig.grip.swings ? drawnJaws(s, h.limb(side), q) : undefined) : null;
    return this.fits[side]?.gap ?? null;
  }

  letGo(side: Side): void {
    const prop = this.held[side];
    if (!prop) return;
    this.held[side] = this.fits[side] = null;
    this.viewport.props().put(prop);
  }

  /** Lay what they hold as their fingers or jaws have pushed it. */
  push(h: Hands): void {
    this.fits.forEach((fit, side) => fit?.pushed(h.gaps[side], true));
  }

  /** Keep each grasp group on its hand's frame (robot frame, so it rides the robot as the world moves). */
  follow(s: RobotSession, h: Hands, q: number[]): void {
    for (const side of [0, 1] as Side[]) {
      const g = this.grasps[side];
      if (g.parent !== this.viewport.overlay) this.viewport.overlay.add(g);
      const l = s.limbs[h.limb(side)], T = chainFrames(l.chain, limbQ(l, q)).tip, R = T.R;
      g.matrix.set(R[0], R[1], R[2], T.p[0], R[3], R[4], R[5], T.p[1], R[6], R[7], R[8], T.p[2], 0, 0, 0, 1);
      g.matrix.decompose(g.position, g.quaternion, g.scale);
      g.updateMatrixWorld(true);
    }
  }
}
