/** All math-in-3D overlays, sized to the robot and refreshed from each frame's snapshot. */
import * as THREE from 'three';
import type { RobotSession } from '../../app/robots/session';
import type { Snapshot } from '../../app/state/live/bus';
import type { Overlays as Flags, Mode } from '../../app/state/types';
import { positionJacobian } from '../../core/chain/kinematics/jacobian';
import { limbQ } from '../../core/chain/limbs/types';
import type { ChainFrames } from '../../core/chain/model/types';
import type { Vec3 } from '../../core/math/linear/vec';
import { PALETTE } from '../stage/palette';
import type { Stage } from '../stage/renderer';
import { EffectorsOverlay } from './handles/effectors';
import { TargetOverlay } from './handles/target';
import { AxesOverlay } from './math/axes';
import { ComOverlay } from './math/com';
import { EllipsoidOverlay } from './math/ellipsoid';
import { WorkspaceOverlay } from './math/workspace';
import { FanOverlay } from './paths/fan';
import { RunsOverlay } from './paths/runs';
import { StopsOverlay } from './paths/stops';
import { TrailOverlay } from './paths/trail';

const TOUCH = 1.7;

/** One origin/axis per robot joint, taken from the first limb that contains it. */
function jointFrames(session: RobotSession, limbs: ChainFrames[]): ChainFrames {
  const origins: Vec3[] = [], axes: Vec3[] = [], frames = [] as ChainFrames['frames'];
  session.limbs.forEach((l, i) => l.index.forEach((j, k) => {
    if (origins[j]) return;
    origins[j] = limbs[i].origins[k];
    axes[j] = limbs[i].axes[k];
    frames[j] = limbs[i].frames[k];
  }));
  return { origins, axes, frames, pre: [], tip: limbs[0].tip };
}

export class OverlaySet {
  readonly group = new THREE.Group();
  readonly axes = new AxesOverlay();
  readonly com = new ComOverlay();
  readonly effectors = new EffectorsOverlay();
  readonly ellipsoids = new THREE.Group();
  private ellipsoidList: EllipsoidOverlay[] = [];
  readonly trail = new TrailOverlay();
  /** Physics mode: where the tool should go, against the trail of where it went. */
  readonly goal = new TrailOverlay(PALETTE.ink, 0.45);
  readonly runs = new RunsOverlay();
  readonly fan = new FanOverlay();
  readonly stops = new StopsOverlay();
  readonly workspace = new WorkspaceOverlay();
  readonly target: TargetOverlay;
  reach = 0.5;
  private touch = false;
  private comCount = -1;

  constructor(stage: Stage, onTarget: (p: Vec3) => void) {
    this.target = new TargetOverlay(stage.camera, stage.renderer.domElement, stage.controls, onTarget);
    this.group.add(this.axes.group, this.com.group, this.effectors.group, this.ellipsoids, this.trail.group, this.goal.group, this.runs.group, this.fan.group, this.stops.group, this.workspace.group, this.target.group);
  }

  /** Touch screens get larger handles: stop badges and the IK gizmo. */
  setTouch(on: boolean): void {
    this.touch = on;
    this.stops.setScale(this.reach, on ? TOUCH : 1);
    this.target.gizmo.setSize(on ? 1.1 : 0.7);
  }

  rebuild(session: RobotSession, reach: number): void {
    this.reach = reach;
    this.axes.rebuild(session.joints.length, reach);
    this.effectors.rebuild(session.limbs.map((l) => positionJacobian(l.chain, limbQ(l, session.home)).flat().some((v) => Math.abs(v) > 1e-6)), reach);
    this.ellipsoids.clear();
    this.ellipsoidList = session.limbs.map(() => {
      const e = new EllipsoidOverlay();
      e.setScale(reach / Math.sqrt(session.limbs.length));
      this.ellipsoids.add(e.group);
      return e;
    });
    this.target.setScale(reach);
    this.stops.setScale(reach, this.touch ? TOUCH : 1);
    this.comCount = -1;
    this.trail.clear();
    this.goal.clear();
    this.runs.clear();
    this.fan.show(null, 0);
    this.workspace.clear();
  }

  update(snap: Snapshot, flags: Flags, focusJoint: number, mode: Mode): void {
    this.axes.group.visible = flags.frames;
    this.com.group.visible = flags.com;
    this.ellipsoids.visible = flags.ellipsoid;
    this.trail.group.visible = flags.trail;
    this.goal.group.visible = this.runs.group.visible = flags.trail && mode === 'physics';
    this.workspace.group.visible = flags.workspace;
    // Hidden, the gizmo must not catch drags; disabled mid-drag, it would swallow the release and keep orbit locked.
    if (!this.target.gizmo.dragging) this.target.group.visible = this.target.gizmo.enabled = mode === 'ik';
    this.stops.group.visible = mode === 'trajectory';
    const limbs = snap.posed.limbs;
    this.effectors.update(limbs, snap.focus);
    if (flags.frames) {
      const focusIndex = snap.session.limbs[snap.focus]?.index[focusJoint] ?? -1;
      this.axes.update(jointFrames(snap.session, limbs), focusIndex);
    }
    if (flags.com) {
      if (this.comCount !== snap.gravity.loads.length) {
        this.com.rebuild(snap.gravity.loads.map((l) => -l.force[2] / 9.81), this.reach);
        this.comCount = snap.gravity.loads.length;
      }
      this.com.update(snap.gravity);
    }
    if (flags.ellipsoid) limbs.forEach((f, i) => this.ellipsoidList[i]?.update(f.tip.p, snap.limbs[i].svd));
  }
}
