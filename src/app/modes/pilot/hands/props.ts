/** What a humanoid's hands hold: loose things of the setting, taken by closing on them and put down by letting go. */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import type { Prop } from '../../../../scene/stage/environment';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import { drawnJaws } from '../../../robots/tools/drawn-jaws';
import { onlySteel } from '../arm/grip/cups';
import { type Fit, fitPart } from '../arm/grip/fit';
import type { Hands, Side } from './hands';

/** The thickest thing (m) an arm without fingers holds with one hand. */
const FIST = 0.16;

export class HandProps {
  /** What each hand holds, riding a group kept on that hand's frame. */
  readonly held: [Prop | null, Prop | null] = [null, null];
  /** How that lies in a hand with fingers or jaws. */
  private readonly fits: [Fit | null, Fit | null] = [null, null];
  /** What keeps a hand from taking a part, or from laying it down. */
  readonly why: [string | null, string | null] = [null, null];
  private readonly grasps: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];

  constructor(private readonly viewport: Viewport) {}

  /** Close on the loose object nearest the hand, if one is within a hand's span of it; returns how wide its grip is then (m). */
  grab(s: RobotSession, h: Hands, q: number[], side: Side): number | null {
    this.follow(s, h, q);
    const at = this.viewport.overlay.localToWorld(new THREE.Vector3(...h.tip(q, side)));
    const rig = h.rig(side), steel = onlySteel({ rig }) ? (p: Prop) => !!p.steel : undefined, prop = this.viewport.props().near(at, 0.25 * h.arm(side).length, steel);
    if (!prop) return null;
    // The parts of a setting are made for hands; those on the stage the user built are as large as they are.
    const most = rig?.grip ? (rig.grip.takes === 'top' ? Infinity : rig.grip.max) : FIST;
    if (this.viewport.site.visible && Math.min(...prop.size) > most) {
      this.why[side] = 'That part is too large for one hand';
      return null;
    }
    this.viewport.props().take(prop, this.grasps[side]);
    this.held[side] = prop;
    this.fits[side] = rig?.grip ? fitPart(prop.object, rig.grip, rig.tool, h.gaps[side], true, rig.grip.swings ? drawnJaws(s, h.limb(side), q) : undefined) : null;
    return this.fits[side]?.gap ?? null;
  }

  /** False where there is no room for it, and the hand keeps it unless it has to go `anyway`. */
  letGo(side: Side, anyway = false): boolean {
    const prop = this.held[side], laid = !prop || this.viewport.props().put(prop, anyway);
    this.why[side] = laid ? null : 'No room for it here';
    if (laid) this.held[side] = this.fits[side] = null;
    return laid;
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
      // The stage it came from may have started over, or be another one.
      if (this.held[side] && this.held[side].object.parent !== g) this.held[side] = this.fits[side] = null;
    }
  }
}
