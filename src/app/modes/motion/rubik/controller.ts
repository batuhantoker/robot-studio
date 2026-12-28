/**
 * Dactyl in the studio: a Motion preset that bolts a hand palm up to a wall and solves a scrambled cube with
 * Kociemba's two-phase solution, one top turn or regrip at a time. The Shadow hand was made for it; other dexterous
 * hands try, and the bar says how close their fingertips came.
 */
import * as THREE from 'three';
import type { MotionClip, MotionPreset } from '../../../../core/motion/types';
import { jointsFor } from '../../../../core/prosthesis/motors';
import { moveText } from '../../../../core/rubik/cube';
import { solvedPieces } from '../../../../core/rubik/pieces';
import { type CubeAt, type SolveClip, solveClip } from '../../../../core/rubik/timeline';
import { CubeMesh } from '../../../../scene/rubik/cube-mesh';
import type { RobotSession } from '../../../robots/session';
import { acting } from '../../../stage/others/parked';
import type { Snapshot } from '../../../state/live/bus';
import type { Studio } from '../../../studio/studio';
import { type HandMotion, handMotion } from './fingers/motion';
import { Presentation } from './presentation';
import { handRig } from './rig/build';
import type { HandRig } from './rig/types';
import { type Solved, SolverClient } from './solver-client';

export const RUBIK_PRESET = 'rubik';

const BEAT_TEXT: Record<string, string> = {
  cw: 'turning the top clockwise',
  ccw: 'turning the top counter-clockwise',
  yawL: 'regrip: yaw left',
  yawR: 'regrip: yaw right',
  flipFar: 'regrip: roll the far face up',
  flipNear: 'regrip: roll the near face up',
};

export class RubikController {
  private seed = 1 + Math.floor(Math.random() * 1e6);
  private solved: Solved | null = null;
  private clip: SolveClip | null = null;
  private rigs = new WeakMap<RobotSession, HandRig | null>();
  private motion: { session: RobotSession; hand: HandMotion } | null = null;
  private readonly solver = new SolverClient();
  private readonly cube = new CubeMesh();
  private readonly presentation: Presentation;
  private readonly listeners: (() => void)[] = [];
  private last: CubeAt | null = null;

  constructor(private readonly studio: Studio) {
    this.cube.group.matrixAutoUpdate = false;
    this.presentation = new Presentation(studio.viewport, this.cube.group, (s) => this.rig(s), (s) => this.hand(s));
    studio.motion.extras.push((s) => this.presets(s));
    studio.viewport.onFrame((dt) => this.animate(dt));
    studio.bus.on((snap) => this.sync(snap), 1000);
    studio.bus.on(() => this.listeners.forEach((fn) => fn()), 8);
    studio.store.on(['sessionVersion', 'mode', 'duty', 'motion'], () => this.refresh());
  }

  onChange = (fn: () => void) => void this.listeners.push(fn);

  /** The preset is on screen. */
  active = (): boolean => {
    const s = this.studio.session, st = this.studio.store.state;
    return !!s && acting(st) === 'motion' && st.motion.preset === RUBIK_PRESET && !!this.rig(s);
  };

  /** How close this hand's fingertips come to their marks, over the beats solved so far. */
  reach(): string {
    const s = this.studio.session;
    if (!s || this.motion?.session !== s) return '';
    const r = Math.round(this.motion.hand.reach() * 100);
    return `Fingertips on their marks: ${r}%${r < 50 ? ', so the cube is mostly moving by script here' : ''}`;
  }

  newScramble(): void {
    this.seed += 1;
    this.request();
  }

  status(): string {
    if (!this.solved || !this.clip) return 'Solving the scramble…';
    const n = this.solved.solution.length;
    const c = this.last;
    if (!c) return `${n}-move solution`;
    const seg = this.clip.segments[c.segment];
    const kind = seg.beat.kind;
    if (kind === 'scramble') return `Scrambling: ${this.solved.scramble.length} random turns`;
    if (seg.move < 0) return `Scrambled. Kociemba's two-phase solver found ${n} moves`;
    if (seg.move >= n) return `Solved in ${n} moves`;
    return `Move ${seg.move + 1} of ${n} · ${moveText(this.solved.solution[seg.move])} · ${BEAT_TEXT[kind] ?? ''}`;
  }

  private rig(s: RobotSession): HandRig | null {
    if (!this.rigs.has(s)) this.rigs.set(s, handRig(s));
    return this.rigs.get(s)!;
  }

  private presets(s: RobotSession): MotionPreset[] {
    if (!this.rig(s)) return [];
    const clip: MotionClip = {
      get period() {
        return period();
      },
      at: (t) => this.q(s, t),
    };
    const period = () => this.clip?.period ?? 1;
    return [{
      id: RUBIK_PRESET,
      label: 'Rubik’s cube',
      hint: 'Palm up like OpenAI’s Dactyl: solves a scramble with Kociemba’s two-phase algorithm, turning only the top face and regripping between turns. Choreographed: the cube is animated, not simulated; the bar shows how close the fingertips come.',
      prop: true,
      build: () => clip,
    }];
  }

  private hand(s: RobotSession): HandMotion {
    if (this.motion?.session !== s) this.motion = { session: s, hand: handMotion(this.rig(s)!) };
    return this.motion.hand;
  }

  private q(s: RobotSession, t: number): number[] {
    const hand = this.hand(s);
    const c = this.clip?.at(t);
    const u = c ? hand.at(this.clip!.segments[c.segment].beat.kind, c.phase) : hand.cradle;
    return jointsFor(s.prosthesis!, u, s.home);
  }

  private request(): void {
    this.solver.solve(this.seed, (solved) => {
      this.solved = solved;
      this.clip = solveClip(solved.scramble, solved.solution);
      if (this.active()) this.studio.store.set({ time: 0, playing: true });
      this.listeners.forEach((fn) => fn());
    });
  }

  private refresh(): void {
    const s = this.studio.session;
    // A hand left for a robot that has yet to load lies there until it has.
    if (s) this.presentation.follow(s);
    if (this.active() && !this.solved) this.request();
    if (this.active()) this.presentation.begin();
    this.listeners.forEach((fn) => fn());
  }

  private animate(dt: number): void {
    const s = this.studio.session;
    if (s) this.presentation.animate(s, this.active(), dt);
  }

  private sync(snap: Snapshot): void {
    const on = this.active() && snap.session === this.studio.session && this.presentation.down && this.studio.store.state.explode < 0.001;
    this.presentation.showCube(on);
    // The fingertip markers draw over everything; on the cube they read as dirt.
    this.studio.overlays.effectors.group.visible = !on;
    if (!on) return;
    const hand = this.hand(snap.session);
    const c = this.clip?.at(snap.time) ?? { segment: 0, phase: 0, pieces: solvedPieces(), turning: null, R: [1, 0, 0, 0, 1, 0, 0, 0, 1], lift: 0 };
    this.last = this.clip ? c : null;
    this.cube.show(c);
    const palm = hand.palm(snap.q);
    const R = palm.R, k = this.rig(snap.session)!.scale;
    const lift = [R[2] * c.lift * k, R[5] * c.lift * k, R[8] * c.lift * k];
    const M = new THREE.Matrix4().set(
      R[0], R[1], R[2], palm.p[0] + lift[0],
      R[3], R[4], R[5], palm.p[1] + lift[1],
      R[6], R[7], R[8], palm.p[2] + lift[2],
      0, 0, 0, 1,
    );
    const O = c.R;
    M.multiply(new THREE.Matrix4().set(O[0], O[1], O[2], 0, O[3], O[4], O[5], 0, O[6], O[7], O[8], 0, 0, 0, 0, 1).scale(new THREE.Vector3(k, k, k)));
    this.cube.group.matrix.copy(M);
    this.cube.group.matrixWorldNeedsUpdate = true;
  }
}
