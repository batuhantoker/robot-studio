/** The robot on its stand, and a copy of it on a floor once that is asked for: one of the two is in use. */
import { type Transform, quatToMat } from '../../../core/math/linear/transform';
import { type Rig, floorRig, hasCollision } from '../../../physics/control/rig';
import { TrackingSim } from '../../../physics/control/tracking';
import { onFloor } from '../../../physics/model/floor-copy';
import { catalog, fetchRobotFiles } from '../../library/catalog';
import { compileRobot } from '../../robots/compile/open';
import type { RobotSession } from '../../robots/session';
import { ControlLab } from './learn/lab';
import type { LabHooks } from './learn/practice';
import type { PhysicsStage } from './stage';

export interface Bench {
  rig: Rig;
  sim: TrackingSim;
  lab: ControlLab;
}

export class Benches {
  /** Where the simulation has the robot's frame; null on its stand. */
  body: Transform | null = null;
  inUse: Bench | null = null;
  disposed = false;
  private onStand: Bench | null = null;
  private floorBench: Bench | null = null;

  constructor(
    private readonly session: RobotSession,
    private readonly focus: () => number,
    private readonly stage: PhysicsStage,
    private readonly hooks: LabHooks,
  ) {}

  get onFloor(): boolean {
    return !!this.inUse?.rig.stand;
  }

  /** Why this robot can't go on a floor, or null when it can; undefined when the idea doesn't apply. */
  get floorBlock(): string | null | undefined {
    const s = this.session;
    // A drone sitting on the ground would pass the stand test by doing nothing.
    if (s.base === 'fixed' || s.category === 'aerial' || s.source !== 'cad' || ('fitted' in s && s.fitted) || !this.catalogEntry()) return undefined;
    return hasCollision(s.handle) ? null : 'This model has no collision shapes, so nothing on it can touch a floor.';
  }

  open(rig: Rig): void {
    this.onStand = this.inUse = this.benchFor(rig);
  }

  /** Put the robot on the floor or back on its stand; returns why not, if it can't. */
  async setFloor(on: boolean, switched: () => void): Promise<string | null> {
    if (on === this.onFloor || !this.onStand) return null;
    this.inUse?.lab.practice.halt();
    this.inUse?.rig.plant.leave();
    if (on && !this.floorBench) {
      const robot = this.catalogEntry();
      if (!robot) return 'This robot has no model to put on a floor.';
      try {
        const handle = await compileRobot(robot.id, onFloor(await fetchRobotFiles(robot), robot.xml), robot.xml);
        if (this.disposed) {
          handle.dispose();
          return null;
        }
        this.floorBench = this.benchFor(floorRig(this.onStand.rig, handle));
      } catch (e) {
        this.inUse!.rig.plant.enter();
        const why = (e as Error).message ?? String(e);
        return /alloc|memory/i.test(why) ? 'Not enough memory for a second copy of this robot, so it stays on its stand.' : `This model can’t go on a floor: ${why}`;
      }
    }
    this.inUse = on ? this.floorBench : this.onStand;
    if (!on) this.carry(null);
    this.stage.clearRuns();
    switched();
    return null;
  }

  /** Leaving the mode: the shared model goes back to what the other modes expect. */
  release(): void {
    for (const b of [this.onStand, this.floorBench]) {
      b?.lab.practice.halt();
      b?.rig.plant.leave();
    }
    this.stage.clearRuns();
    this.carry(null);
  }

  dispose(): void {
    if (this.disposed) return;
    this.release();
    this.disposed = true;
    this.floorBench?.rig.handle.dispose();
  }

  /** The session's own model is what gets drawn, so the floor copy's pose is carried over to it. */
  draw(q: ArrayLike<number>, root: number[]): void {
    this.onStand!.sim.show(q);
    const lift = this.session.assembly.floorZ - this.inUse!.rig.floorZ;
    this.carry({ R: quatToMat(root.slice(3)), p: [root[0], root[1], root[2] + lift] });
  }

  private carry(pose: Transform | null): void {
    this.body = pose;
    this.stage.setBody(pose);
  }

  private benchFor(rig: Rig): Bench {
    const lab = new ControlLab(this.session, rig, this.focus, this.hooks);
    const sim = new TrackingSim(rig.handle, rig.qposAdr, rig.dofAdr, lab.toGains(lab.gains), rig.rest, {
      driven: rig.plant.driven, held: rig.plant.held, routes: rig.plant.routes, compensate: lab.compensate,
    });
    return { rig, sim, lab };
  }

  private catalogEntry() {
    return catalog()?.robots.find((r) => r.id === this.session.id);
  }
}
