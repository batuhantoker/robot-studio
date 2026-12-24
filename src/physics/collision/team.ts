/** Do robots touch each other? One small model holds shapes round all that is drawn of them, posed from each robot's own checker. */
import type { Contact } from '../../core/collision/hull';
import type { BodyShape } from '../../core/collision/shape';
import { type Transform, compose, matToQuat, quatToMat } from '../../core/math/linear/transform';
import { SKIN, type TeamBody, teamBodies, teamMjcf } from '../../core/mjcf/writer/team';
import { ModelHandle } from '../model/handle';
import { arrays, state } from '../runtime/arrays';
import type { CollisionChecker } from './checker';
import { dropped, eachContact } from './contacts';

/** What poses a robot, and what stands for it. */
export interface Member {
  checker: CollisionChecker;
  shapes: BodyShape[];
}

/** Two robots touching, by their place in the team (a < b), and the parts that went deepest. */
export interface Touch {
  a: number;
  b: number;
  contact: Contact;
  /** Air between those parts (m), below 0 in each other; -Infinity for robots that stand in each other. */
  dist: number;
}

/** The deepest of the `count` contacts of a pair of robots, the geom of the lower one first. */
interface Meeting {
  pair: number;
  g1: number;
  g2: number;
  dist: number;
  count: number;
}

/** Two robots with more contacts than this stand in each other. */
const CROWD = 100;
/** An arena of this many bytes doesn't grow any more. */
const ROOMY = 32 * 2 ** 20;

/** Carry the body at `o` in `pose` on to where `t` has it in its own frame. */
function ride(pose: Float64Array, o: number, t: Transform): void {
  const { R, p } = compose({ R: quatToMat(pose.subarray(o + 3, o + 7)), p: [pose[o], pose[o + 1], pose[o + 2]] }, t);
  pose.set([...p, ...matToQuat(R)], o);
}

/** The lowest point (m) of the shapes on bodies in these poses. */
function lowest(bodies: TeamBody[], pose: Float64Array): number {
  let low = Infinity;
  bodies.forEach(({ shapes }, n) => {
    const [h, w, x, y, z] = pose.subarray(7 * n + 2, 7 * n + 7), a = 2 * (x * z - w * y), b = 2 * (y * z + w * x), c = 1 - 2 * (x * x + y * y);
    for (const { points: p } of shapes) for (let i = 0; i < p.length; i += 3) low = Math.min(low, h + a * p[i] + b * p[i + 1] + c * p[i + 2]);
  });
  return low;
}

export class TeamChecker {
  private handle: ModelHandle;
  /** Per robot: its bodies, their free joints as one run of qpos, and where that run starts. */
  private readonly slots: { bodies: TeamBody[]; pose: Float64Array; adr: number }[] = [];
  /** Which robot each shape belongs to, by geom id. */
  private readonly owner: number[] = [];
  private readonly shapes: BodyShape[] = [];
  /** Pairs of robots last seen standing in each other. */
  private crowd: Meeting[] = [];
  private masks = '';

  constructor(private readonly robots: Member[]) {
    const each = robots.map((r) => r.shapes), order = teamBodies(each);
    this.handle = ModelHandle.compile(robots[0].checker.handle.mj, teamMjcf(each));
    let adr = 0;
    robots.forEach((_, robot) => {
      const bodies = order.filter((b) => b.robot === robot);
      this.slots.push({ bodies, pose: new Float64Array(7 * bodies.length), adr });
      adr += 7 * bodies.length;
      for (const s of bodies.flatMap((b) => b.shapes)) {
        this.shapes.push(s);
        this.owner.push(robot);
      }
    });
  }

  /** Put robot `i` in pose `q`, its own frame at `at`; on its `feet`, whatever that height is, its lowest point is on the floor (z = 0). */
  place(i: number, q: number[], at: Transform, feet = false): void {
    const { xpos, xquat } = this.robots[i].checker.frames(q);
    const { bodies, pose, adr } = this.slots[i], { R, p } = at, [w, x, y, z] = matToQuat(R);
    bodies.forEach(({ body, on }, n) => {
      const [px, py, pz] = [xpos[3 * body], xpos[3 * body + 1], xpos[3 * body + 2]];
      const [bw, bx, by, bz] = [xquat[4 * body], xquat[4 * body + 1], xquat[4 * body + 2], xquat[4 * body + 3]];
      for (let k = 0; k < 3; k++) pose[7 * n + k] = p[k] + R[3 * k] * px + R[3 * k + 1] * py + R[3 * k + 2] * pz;
      pose[7 * n + 3] = w * bw - x * bx - y * by - z * bz;
      pose[7 * n + 4] = w * bx + x * bw + y * bz - z * by;
      pose[7 * n + 5] = w * by - x * bz + y * bw + z * bx;
      pose[7 * n + 6] = w * bz + x * by - y * bx + z * bw;
      if (on) ride(pose, 7 * n, on());
    });
    const low = feet ? lowest(bodies, pose) : 0;
    for (let n = 0; n < bodies.length; n++) pose[7 * n + 2] -= low;
    // To MuJoCo a shape at NaN is near every other one, so such a pose is left out and the last good one stays.
    if (pose.every(Number.isFinite)) state(this.handle.data).qpos.set(pose, adr);
  }

  /** Every pair of robots that touches as placed. */
  touching(): Touch[] {
    const { mj, model, data } = this.handle, n = this.robots.length, pairs = (n * (n - 1)) / 2;
    mj.mj_kinematics(model, data);
    // Robots in each other have thousands of contacts: while the same two parts still touch, they are not counted again.
    // Parts in exactly the same place are 0 apart to MuJoCo; any that are clear come out at the limit given here.
    this.crowd = this.crowd.filter((m) => mj.mj_geomDistance(model, data, m.g1, m.g2, 3 * SKIN, null) < 2 * SKIN);
    const met = [...this.crowd];
    // A look with no room for every contact still finds some pairs for certain, and the next one leaves those out.
    for (let looks = pairs + 3; looks > 0 && met.length < pairs; looks--) {
      this.leaveOut(met);
      const all = this.collide();
      const found = this.deepest().filter((m) => !met.some((x) => x.pair === m.pair)), crowds = found.filter((m) => m.count > CROWD);
      // Only these two parts are followed from now on, and others may go deeper.
      for (const m of crowds) m.dist = -Infinity;
      this.crowd.push(...crowds);
      // Where contacts are missing, the other pairs may go deeper than found: the next look, without the crowds, tells.
      met.push(...(all || !crowds.length ? found : crowds));
      if (all || (!found.length && !this.enlarge())) break;
    }
    const part = (g: number) => this.shapes[g].part;
    return met.sort((x, y) => x.pair - y.pair)
      .map(({ g1, g2, dist }) => ({ a: this.owner[g1], b: this.owner[g2], contact: { a: part(g1), b: part(g2) }, dist }));
  }

  dispose(): void {
    this.handle.dispose();
  }

  /** Have MuJoCo skip these pairs of robots. */
  private leaveOut(met: Meeting[]): void {
    const masks = this.robots.map((_, i) => ((1 << this.robots.length) - 1) & ~(1 << i));
    for (const { g1, g2 } of met) {
      const a = this.owner[g1], b = this.owner[g2];
      masks[a] &= ~(1 << b);
      masks[b] &= ~(1 << a);
    }
    const key = masks.join();
    if (key === this.masks) return;
    this.masks = key;
    const { geom_conaffinity: geoms, body_conaffinity: bodies, geom_bodyid: bodyOf } = arrays(this.handle.model);
    this.owner.forEach((robot, g) => (geoms[g] = bodies[bodyOf[g]] = masks[robot]));
  }

  /** False when some contacts found no room. */
  private collide(): boolean {
    const { mj, model, data } = this.handle, before = dropped(data);
    try {
      mj.mj_collision(model, data);
    } catch (e) {
      if (!this.enlarge()) throw e;
      return this.collide();
    }
    return dropped(data) === before;
  }

  /** The deepest contact of each pair of robots the last look found. */
  private deepest(): Meeting[] {
    const { owner } = this, met = new Map<number, Meeting>();
    eachContact(this.handle.data, (i, j, dist) => {
      const [g1, g2] = owner[i] < owner[j] ? [i, j] : [j, i], pair = owner[g1] * this.robots.length + owner[g2];
      const m = met.get(pair);
      if (!m) met.set(pair, { pair, g1, g2, dist, count: 1 });
      else {
        m.count++;
        if (dist < m.dist) Object.assign(m, { g1, g2, dist });
      }
    });
    return [...met.values()];
  }

  /** A last resort: MuJoCo throws when it runs out, and every throw costs it stack that it never gets back. */
  private enlarge(): boolean {
    const { mj, model, data } = this.handle;
    if (model.narena >= ROOMY) return false;
    model.narena *= 4;
    this.handle = new ModelHandle(mj, model, new mj.MjData(model));
    state(this.handle.data).qpos.set(state(data).qpos);
    data.delete();
    mj.mj_kinematics(model, this.handle.data);
    return true;
  }
}
