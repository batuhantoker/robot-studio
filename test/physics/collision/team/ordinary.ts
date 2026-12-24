/** The same robots as one ordinary MuJoCo model, and what it and a team checker say of them in random poses. */
import { rng, uniform } from '@/core/math/random/rng';
import { TeamChecker } from '@/physics/collision/team';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';
import { type Robot, anyPose, anyTurn, anyYaw, stand } from './robots';

/** The same robots as anyone would write them down: one model, links nested on their joints, each base free to stand anywhere. */
export class Ordinary {
  /** Whose shape each geom is, and the part's name; null for geoms that a robot's own model brings along. */
  private readonly parts: ({ robot: number; name: string } | null)[];

  constructor(private readonly h: ModelHandle, private readonly robots: Robot[]) {
    const { ngeom, geom_contype, geom_conaffinity } = arrays(h.model);
    this.parts = Array.from({ length: ngeom }, (_, g) => {
      const [, robot, i] = h.name(OBJ.geom, g).match(/^r(\d)_s(\d+)$/) ?? [];
      if (i) return { robot: Number(robot), name: robots[Number(robot)].shapes[Number(i)].part };
      geom_contype[g] = geom_conaffinity[g] = 0;
      return null;
    });
  }

  static xml(robots: Robot[], models = ''): string {
    const bases = robots.map((r, i) => `<body name="r${i}_"><freejoint/><inertial pos="0 0 0" mass="1" diaginertia="1 1 1"/>${r.links(`r${i}_`)}</body>`);
    const assets = robots.map((r, i) => r.meshes?.(`r${i}_`) ?? '').join('') + models;
    return `<mujoco><compiler angle="radian"/><option><flag multiccd="disable"/></option><size memory="64M"/><asset>${assets}</asset><worldbody>${bases.join('')}</worldbody></mujoco>`;
  }

  /** The parts of the two robots that touch, deepest first. */
  touching(stands: number[][], q: number[][]): { a: string; b: string; depth: number }[] {
    const { h, robots } = this, { qpos } = state(h.data), m = arrays(h.model), found = [];
    robots.forEach((r, i) => {
      qpos.set(stands[i], m.jnt_qposadr[m.body_jntadr[h.id(OBJ.body, `r${i}_`)]]);
      r.joints.forEach((name, k) => (qpos[m.jnt_qposadr[h.id(OBJ.joint, `r${i}_${name}`)]] = q[i][k]));
    });
    h.mj.mj_kinematics(h.model, h.data);
    h.mj.mj_collision(h.model, h.data);
    const all = h.data.contact;
    for (let i = 0; i < all.size(); i++) {
      const c = all.get(i)!, [a, b] = [this.parts[c.geom1]!, this.parts[c.geom2]!].sort((x, y) => x.robot - y.robot);
      if (a.robot !== b.robot) found.push({ a: a.name, b: b.name, depth: -c.dist });
      c.delete();
    }
    all.delete();
    return found.sort((x, y) => y.depth - x.depth);
  }

  dispose(): void {
    this.h.dispose();
  }
}

/** Random poses and places of two robots, half of them upright on the floor: what both models say. */
export function* trials(robots: Robot[], both: Ordinary, n: number, seed: number) {
  const next = rng(seed), team = new TeamChecker(robots), far = (robots[0].reach + robots[1].reach) / 2;
  for (let i = 0; i < n; i++) {
    const upright = i % 2 === 0, turn = upright ? anyYaw : anyTurn;
    const stands = robots.map((_, r) => stand([r * uniform(next, 0, 0.45) * far, uniform(next, -0.1, 0.1) * far, upright ? 0 : uniform(next, -0.1, 0.1) * far], turn(next)));
    const q = robots.map((r) => anyPose(r, next));
    robots.forEach((_, r) => team.place(r, q[r], stands[r].at));
    const got = team.touching();
    team['crowd'] = [];
    yield { got, anew: team.touching(), want: both.touching(stands.map((s) => s.free), q) };
  }
  team.dispose();
}
