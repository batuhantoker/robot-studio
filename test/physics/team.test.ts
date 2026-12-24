import { existsSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { CatalogRobot } from '@/app/robots/catalog';
import { contactTol, moduleLabel } from '@/app/robots/contact';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import { bodyShapes } from '@/cad/assembly/drawn';
import { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { BodyShape } from '@/core/collision/shape';
import { type Transform, applyTransform, compose, identityTransform, matToQuat, quatToMat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng, uniform } from '@/core/math/random/rng';
import { hullMjcf } from '@/core/mjcf/writer/hull';
import { SKIN } from '@/core/mjcf/writer/team';
import { homePose, reachEstimate } from '@/core/robot/config/pose';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { hullChecker } from '@/physics/collision/from-hull';
import { type Member, TeamChecker } from '@/physics/collision/team';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ, arrays, state } from '@/physics/runtime/arrays';
import { presetSpec } from '../support/fixtures';
import { allJointsRobot, withEffector } from '../support/robots';

type Rng = () => number;

interface Robot extends Member {
  home: number[];
  limits: [number, number][];
  /** Its size (m). */
  reach: number;
  /** Its links as an ordinary model nests them, with the same shapes on them and every name prefixed. */
  links: (prefix: string) => string;
  /** The meshes those shapes are made of, where the links don't bring them. */
  meshes?: (prefix: string) => string;
  joints: string[];
  /** Opens its gripper by so much (m). */
  open?: (gap: number) => void;
}

const meshesOf = (shapes: BodyShape[]) => shapes.map((s, i) => `<mesh name="s${i}" scale="1 1 1" vertex="${s.points.join(' ')}"/>`).join('');
const geomsOn = (body: number, shapes: BodyShape[]) => shapes.map((s, i) => {
  if (s.body !== body) return '';
  const { R, p } = s.on?.() ?? identityTransform();
  return `<geom name="s${i}" type="mesh" mesh="s${i}" pos="${p.join(' ')}" quat="${matToQuat(R).join(' ')}" margin="${SKIN}" contype="1" conaffinity="1"/>`;
}).join('');
/** The links of an ordinary model, each with its shapes. `number` is what a robot's own checker calls a link. */
const dress = (xml: string, shapes: BodyShape[], number: (link: string) => number) =>
  xml.replace(/<body [^>]*?name="([^"]+)"[^>]*>/g, (tag, link) => tag + geomsOn(number(link), shapes));

async function robot(spec: RobotSpec): Promise<Robot> {
  const assembly = buildSpecAssembly(spec), chain = chainFromSpec(spec), hull = assembly.hull!, label = moduleLabel(assembly), reach = reachEstimate(spec);
  const checker = await hullChecker(chain, hull, { home: homePose(spec), floorZ: null, tol: contactTol(reach), label });
  const shapes = bodyShapes(assembly.drawn!, label), prefixed = (prefix: string, xml: string) => xml.replace(/ (name|mesh)="/g, ` $1="${prefix}`);
  const bare = hullMjcf(chain, []).match(/<worldbody>(.*)<\/worldbody>/s)![1];
  return {
    checker: checker!, shapes, home: homePose(spec), limits: chain.joints.map((j) => j.limits), reach,
    links: (prefix) => prefixed(prefix, geomsOn(0, shapes) + dress(bare, shapes, (link) => Number(link.slice(1)) + 1)),
    meshes: (prefix) => prefixed(prefix, meshesOf(shapes)),
    joints: chain.joints.map((_, k) => `j${k}`),
    open: assembly.effector?.grip?.set,
  };
}

const studio = (id: string) => parseRobot(JSON.parse(readFileSync(`presets/studio/${id}.json`, 'utf8')));

/** Where a robot stands: as `place` takes it, and as a free joint does. */
function stand(p: Vec3, turn = new THREE.Quaternion()): { at: Transform; free: number[] } {
  const e = new THREE.Matrix4().makeRotationFromQuaternion(turn).elements;
  return { at: { R: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], p }, free: [...p, turn.w, turn.x, turn.y, turn.z] };
}
const spot = (x: number, y = 0, z = 0) => stand([x, y, z]).at;
const anyTurn = (next: Rng) => new THREE.Quaternion(...[0, 0, 0, 0].map(() => uniform(next, -1, 1))).normalize();
const anyYaw = (next: Rng) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), uniform(next, -Math.PI, Math.PI));
const anyPose = (m: Robot, next: Rng) => m.limits.map(([lo, hi]) => uniform(next, Math.max(lo, -4), Math.min(hi, 4)));
const pairs = (team: TeamChecker) => team.touching().map((t) => `${t.a}${t.b}`);

/** The same robots as anyone would write them down: one model, links nested on their joints, each base free to stand anywhere. */
class Ordinary {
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
function* trials(robots: Robot[], both: Ordinary, n: number, seed: number) {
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

describe('two robots touch exactly when one ordinary model holding both says so', () => {
  const models: Record<string, () => RobotSpec> = {
    'a three-link arm': () => presetSpec('spatial_3link'), 'a six-link arm': () => presetSpec('spatial_6link'),
    'one with every kind of joint': allJointsRobot, 'one with a gripper': () => withEffector('parallel'),
  };
  it.each([
    ['a three-link arm', 'a six-link arm'],
    ['one with a gripper', 'one with a gripper'],
    ['one with every kind of joint', 'a three-link arm'],
  ])('%s and %s', async (...names) => {
    const robots = [await robot(models[names[0]]()), await robot(models[names[1]]())];
    const both = new Ordinary(await ModelHandle.fromXml(Ordinary.xml(robots)), robots);
    let touched = 0;
    for (const { got, anew, want } of trials(robots, both, 400, 4)) {
      expect([got.length, anew.length]).toEqual(want.length ? [1, 1] : [0, 0]);
      if (!want.length) continue;
      touched++;
      expect(got[0]).toMatchObject({ a: 0, b: 1 });
      // Where the pose before had them deep in each other, it may still name the parts from then, as long as those touch.
      expect(want).toContainEqual(expect.objectContaining(got[0].contact));
      expect(anew[0].contact).toEqual({ a: want[0].a, b: want[0].b });
    }
    expect(touched).toBeGreaterThan(100);
    expect(touched).toBeLessThan(300);
    both.dispose();
    robots.forEach((r) => r.checker.dispose());
  });
});

describe('a team of spec robots', () => {
  let arm: Robot, small: Robot;
  beforeAll(async () => {
    [arm, small] = [await robot(studio('panda')), await robot(presetSpec('spatial_3link'))];
  });
  afterAll(() => [arm, small].forEach((m) => m.checker.dispose()));
  // A checker only lends its pose while `place` runs, so one can stand in for several robots of a kind.
  const team = (n: number, m = arm) => new TeamChecker(Array.from({ length: n }, () => m));

  it('names only the two that meet, the lower one first', () => {
    const t = new TeamChecker([small, arm, small]);
    t.place(0, small.home, spot(0));
    t.place(1, arm.home, spot(0, 5));
    t.place(2, small.home, spot(0.02));
    expect(t.touching()).toEqual([expect.objectContaining({ a: 0, b: 2 })]);
    t.place(2, small.home, spot(0.02, 10));
    expect(t.touching()).toEqual([]);
    t.place(0, small.home, spot(0.02, 5));
    expect(t.touching()).toEqual([expect.objectContaining({ a: 0, b: 1 })]);
    t.dispose();
  });

  it('leaves a robot that is folded into itself to its own checker', () => {
    const next = rng(2), t = team(2);
    let folded = 0;
    for (let i = 0; i < 400 && folded < 20; i++) {
      const q = anyPose(arm, next);
      if (!arm.checker.hit(q)) continue;
      folded++;
      t.place(0, q, spot(0));
      t.place(1, q, spot(5));
      expect(t.touching()).toEqual([]);
    }
    expect(folded).toBe(20);
    t.dispose();
  });

  /** The corners of each shape as the model has them. */
  const corners = (t: TeamChecker): Vec3[][] => {
    const { model, data } = t['handle'], m = arrays(model), { geom_xpos: p, geom_xmat: R } = data as unknown as { geom_xpos: Float64Array; geom_xmat: Float64Array };
    return Array.from(m.geom_dataid, (mesh, g) => {
      const at: Transform = { R: [...R.slice(9 * g, 9 * g + 9)] as Transform['R'], p: [...p.slice(3 * g, 3 * g + 3)] as Vec3 };
      return Array.from({ length: m.mesh_vertnum[mesh] }, (_, i) => 3 * (m.mesh_vertadr[mesh] + i)).map((v) => applyTransform(at, [m.mesh_vert[v], m.mesh_vert[v + 1], m.mesh_vert[v + 2]]));
    });
  };
  const furthest = (a: Vec3[], b: Vec3[]) => Math.max(...a.map((v, i) => Math.hypot(v[0] - b[i][0], v[1] - b[i][1], v[2] - b[i][2])));

  it('puts every shape where its own robot has it, turned, tilted and lifted along', () => {
    const next = rng(6), robots = [arm, small, arm], t = new TeamChecker(robots);
    const stands = robots.map(() => stand([uniform(next, -2, 2), uniform(next, -2, 2), uniform(next, -1, 1)], anyTurn(next)));
    const poses = robots.map((r) => anyPose(r, next));
    robots.forEach((_, r) => t.place(r, poses[r], stands[r].at));
    t.touching();
    const placed = corners(t);
    expect([0, 1, 2].map((r) => t['owner'].filter((o) => o === r).length)).toEqual(robots.map((r) => r.shapes.length));
    robots.forEach((r, i) => {
      const { xpos, xquat } = r.checker.frames(poses[i]);
      t['owner'].forEach((o, g) => {
        if (o !== i) return;
        const { body, on, points } = t['shapes'][g], link: Transform = { R: quatToMat(xquat.slice(4 * body, 4 * body + 4)), p: [...xpos.slice(3 * body, 3 * body + 3)] as Vec3 };
        const at = compose(compose(stands[i].at, link), on?.() ?? identityTransform());
        const own = Array.from({ length: points.length / 3 }, (_, k) => applyTransform(at, [points[3 * k], points[3 * k + 1], points[3 * k + 2]]));
        expect(furthest(placed[g], own)).toBeLessThan(2e-6);
      });
    });
    t.dispose();
  });

  it('has the jaws of each robot where that one holds them', async () => {
    const pair = [await robot(withEffector('parallel')), await robot(withEffector('parallel'))], t = new TeamChecker(pair);
    const look = () => {
      pair.forEach((r, i) => t.place(i, r.home, spot(5 * i)));
      t.touching();
      return corners(t);
    };
    pair.forEach((r) => r.open!(0.01));
    const shut = look();
    pair[0].open!(0.05);
    look().forEach((now, g) => {
      // Each jaw gives half the opening, and nothing else moves.
      const moves = t['owner'][g] === 0 && !!t['shapes'][g].on;
      expect(furthest(now, shut[g])).toBeCloseTo(moves ? 0.02 : 0, 6);
    });
    expect(t['shapes'].filter((s) => s.on).length).toBeGreaterThanOrEqual(4);
    t.dispose();
    pair.forEach((r) => r.checker.dispose());
  });

  describe('standing in each other', () => {
    const everyone = ['01', '02', '03', '12', '13', '23'];

    it('is found for every pair, once, however often it is asked and wherever they go next', () => {
      const t = team(4), room = t['handle'].model.narena;
      const line = (gap: number[]) => gap.forEach((x, r) => t.place(r, arm.home, spot(x)));
      for (let i = 0; i < 60; i++) {
        line([0, 0.001 * i, 0, 0]);
        expect(pairs(t)).toEqual(everyone);
      }
      line([0, 3, 0, 3]);
      expect(pairs(t)).toEqual(['02', '13']);
      line([0, 3, 6, 9]);
      expect(pairs(t)).toEqual([]);
      line([0, 0, 0, 9]);
      expect(pairs(t)).toEqual(['01', '02', '12']);
      // MuJoCo never ran out: each time it does, it throws.
      expect(t['handle'].model.narena).toBe(room);
      t.dispose();
    });

    it('is counted once, and then only checked, even in exactly the same place', async () => {
      const rig = await robot(studio('double_pendulum'));
      for (const m of [arm, rig]) {
        const t = team(4, m), collide = vi.spyOn(t['handle'].mj, 'mj_collision');
        for (let r = 0; r < 4; r++) t.place(r, m.home, spot(0));
        expect(pairs(t)).toEqual(everyone);
        const passes = collide.mock.calls.length;
        for (let i = 0; i < 5; i++) expect(pairs(t)).toEqual(everyone);
        expect(collide.mock.calls.length).toBe(passes);
        collide.mockRestore();
        t.dispose();
      }
      rig.checker.dispose();
    });

    /** A team whose MuJoCo has next to no memory for contacts. */
    const cramped = (n: number) => {
      const t = team(n), { mj, model, data } = t['handle'];
      model.narena = 2 ** 16;
      data.delete();
      t['handle'] = new ModelHandle(mj, model, new mj.MjData(model));
      return t;
    };

    it('is found when memory runs out, and everyone stays where they were put', () => {
      const t = cramped(3);
      [0, 0, 9].forEach((x, r) => t.place(r, arm.home, spot(x)));
      expect(pairs(t)).toEqual(['01']);
      expect(t['handle'].model.narena).toBeGreaterThan(2 ** 16);
      t.place(2, arm.home, spot(0));
      expect(pairs(t)).toEqual(['01', '02', '12']);
      t.dispose();
    });

    it('ends its search even if the pairs it leaves out keep coming back', () => {
      const t = cramped(4);
      t['leaveOut'] = () => {};
      for (let r = 0; r < 4; r++) t.place(r, arm.home, spot(0));
      const found = pairs(t);
      expect(found.length).toBeGreaterThan(0);
      expect(found).toEqual([...new Set(found)]);
      t.dispose();
    });

    it('passes on the error of a MuJoCo that is out of memory for good, after a few tries', () => {
      const t = team(2), { mj } = t['handle'];
      [0, 0].forEach((x, r) => t.place(r, arm.home, spot(x)));
      const collide = vi.spyOn(mj, 'mj_collision').mockImplementation(() => { throw new Error('out of memory'); });
      expect(() => t.touching()).toThrow('out of memory');
      expect(collide.mock.calls.length).toBeLessThan(5);
      collide.mockRestore();
      expect(pairs(t)).toEqual(['01']);
      t.dispose();
    });
  });

  it('keeps a robot where it was when its pose is no number', () => {
    const t = team(2);
    t.place(0, arm.home, spot(0));
    t.place(1, arm.home, spot(5));
    t.place(1, arm.home.map(() => NaN), spot(0));
    expect(pairs(t)).toEqual([]);
    t.dispose();
  });

  it('leaves MuJoCo in one piece after hundreds of looks', async () => {
    const t = team(2);
    for (let i = 0; i < 400; i++) {
      t.place(0, arm.home, spot(0));
      t.place(1, arm.home, spot(i % 2 ? 5 : 0.01 * (i % 7)));
      expect(pairs(t)).toEqual(i % 2 ? [] : ['01']);
    }
    t.dispose();
    const h = await ModelHandle.fromXml('<mujoco><worldbody><geom size="1"/></worldbody></mujoco>');
    expect(arrays(h.model).ngeom).toBe(1);
    h.dispose();
  });
});

// public/robots is fetched locally, never committed, so these only run where the pack is.
const ROOT = 'public/robots/';
const pack = existsSync(`${ROOT}index.json`);

describe.skipIf(!pack)('real robots', () => {
  const robots: CatalogRobot[] = pack ? JSON.parse(readFileSync(`${ROOT}index.json`, 'utf8')).robots : [];
  const entry = (id: string) => robots.find((r) => r.id === id)!;
  beforeAll(() => {
    globalThis.fetch = (async (u: string) => new Response(readFileSync(ROOT + String(u).replace(/^.*?robots\//, '')))) as typeof fetch;
  });

  it.each([
    ['armor-ur5e', 'armor-kinova-gen3'],
    ['kuka_iiwa14', 'armor-fanuc-lrmate-200id'],
  ])('%s and %s touch when one ordinary model of both says so', async (...ids) => {
    const sessions = [await sessionFromCatalog(entry(ids[0]), undefined, null), await sessionFromCatalog(entry(ids[1]), undefined, null)];
    const files = new Map(ids.flatMap((id) => entry(id).files.map((f): [string, Uint8Array] => [f, readFileSync(ROOT + f)])));
    const robots = sessions.map((s, i): Robot => {
      const { xml } = entry(ids[i]), shapes = bodyShapes(s.assembly.drawn!, moduleLabel(s.assembly)), text = readFileSync(ROOT + xml, 'utf8');
      files.set(xml, new TextEncoder().encode(dress(text, shapes, (link) => s.handle.id(OBJ.body, link)).replace('<asset>', `<asset>${meshesOf(shapes)}`)));
      expect(shapes.every((x) => x.body > 0)).toBe(true);
      return {
        checker: s.collision!, shapes, home: s.home, limits: s.joints.map((j) => j.limits), reach: 1,
        links: (prefix) => `<attach model="${prefix}" body="${s.handle.name(OBJ.body, 1)}" prefix="${prefix}"/>`,
        joints: s.joints.map((j) => j.name),
      };
    });
    files.set('both.xml', new TextEncoder().encode(Ordinary.xml(robots, ids.map((id, r) => `<model name="r${r}_" file="${entry(id).xml}"/>`).join(''))));
    const both = new Ordinary(await ModelHandle.fromFiles(files, 'both.xml'), robots);
    let touched = 0;
    for (const { got, anew, want } of trials(robots, both, 400, 5)) {
      expect([got.length, anew.length]).toEqual(want.length ? [1, 1] : [0, 0]);
      if (!want.length) continue;
      touched++;
      expect(want).toContainEqual(expect.objectContaining(got[0].contact));
    }
    expect(touched).toBeGreaterThan(100);
    expect(touched).toBeLessThan(300);
    both.dispose();
    sessions.forEach((s) => s.dispose());
  });
});
