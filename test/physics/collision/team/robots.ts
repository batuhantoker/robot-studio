/** Robots to put in a team, each with its links as an ordinary model nests them, and places to stand them. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { contactTol, moduleLabel } from '@/app/robots/contact';
import { bodyShapes } from '@/cad/assembly/drawn';
import { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { BodyShape } from '@/core/collision/shape';
import { type Transform, identityTransform, matToQuat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { uniform } from '@/core/math/random/rng';
import { hullMjcf } from '@/core/mjcf/writer/hull';
import { SKIN } from '@/core/mjcf/writer/team';
import { homePose, reachEstimate } from '@/core/robot/config/pose';
import { parseRobot } from '@/core/robot/schema/parse';
import type { RobotSpec } from '@/core/robot/schema/types';
import { hullChecker } from '@/physics/collision/from-hull';
import type { Member, TeamChecker } from '@/physics/collision/team';

type Rng = () => number;

export interface Robot extends Member {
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

export const meshesOf = (shapes: BodyShape[]) => shapes.map((s, i) => `<mesh name="s${i}" scale="1 1 1" vertex="${s.points.join(' ')}"/>`).join('');
const geomsOn = (body: number, shapes: BodyShape[]) => shapes.map((s, i) => {
  if (s.body !== body) return '';
  const { R, p } = s.on?.() ?? identityTransform();
  return `<geom name="s${i}" type="mesh" mesh="s${i}" pos="${p.join(' ')}" quat="${matToQuat(R).join(' ')}" margin="${SKIN}" contype="1" conaffinity="1"/>`;
}).join('');
/** The links of an ordinary model, each with its shapes. `number` is what a robot's own checker calls a link. */
export const dress = (xml: string, shapes: BodyShape[], number: (link: string) => number) =>
  xml.replace(/<body [^>]*?name="([^"]+)"[^>]*>/g, (tag, link) => tag + geomsOn(number(link), shapes));

export async function robot(spec: RobotSpec): Promise<Robot> {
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

export const studio = (id: string) => parseRobot(JSON.parse(readFileSync(`presets/studio/${id}.json`, 'utf8')));

/** Where a robot stands: as `place` takes it, and as a free joint does. */
export function stand(p: Vec3, turn = new THREE.Quaternion()): { at: Transform; free: number[] } {
  const e = new THREE.Matrix4().makeRotationFromQuaternion(turn).elements;
  return { at: { R: [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]], p }, free: [...p, turn.w, turn.x, turn.y, turn.z] };
}
export const spot = (x: number, y = 0, z = 0) => stand([x, y, z]).at;
export const anyTurn = (next: Rng) => new THREE.Quaternion(...[0, 0, 0, 0].map(() => uniform(next, -1, 1))).normalize();
export const anyYaw = (next: Rng) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), uniform(next, -Math.PI, Math.PI));
export const anyPose = (m: Robot, next: Rng) => m.limits.map(([lo, hi]) => uniform(next, Math.max(lo, -4), Math.min(hi, 4)));
export const pairs = (team: TeamChecker) => team.touching().map((t) => `${t.a}${t.b}`);
