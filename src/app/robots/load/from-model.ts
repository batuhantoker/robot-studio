/** A session for a compiled model: one robot, or one with another standing on it. Every manifest chain becomes a limb. */
import { PLATE } from '../../../cad/assembly/mjcf/attach';
import { buildMjcfAssembly } from '../../../cad/assembly/mjcf/build';
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { toolSite } from '../../../cad/assembly/mjcf/tool';
import { creaseOf, paintAssembly } from '../../../cad/materials/paint/apply';
import type { GripControl } from '../../../cad/parts/effectors/types';
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { limbQ, mergeLimbs } from '../../../core/chain/limbs/types';
import type { Vec3 } from '../../../core/math/linear/vec';
import { bodyOf } from '../../../core/motion/body';
import { jointsFor, motorMap } from '../../../core/prosthesis/motors';
import type { CollisionChecker } from '../../../physics/collision/checker';
import { modelChecker } from '../../../physics/collision/from-model';
import { jointTorqueLimits } from '../../../physics/extract/actuators';
import { readBodies } from '../../../physics/extract/bodies';
import { type ModelChain, type TipSpec, chainFromModel } from '../../../physics/extract/chain/from-model';
import { type ModelRobot, attachedAs, ownName, ownersOf } from '../../../physics/model/attached';
import { followersOf } from '../../../physics/model/followers';
import type { ModelHandle } from '../../../physics/model/handle';
import { OBJ, arrays, state } from '../../../physics/runtime/arrays';
import type { CatalogChain, CatalogRobot } from '../../library/catalog';
import { contactTol } from '../contact';
import { kinematicsAt, restingFloorZ } from '../home/resting-floor';
import { startQpos } from '../home/start';
import type { RobotSession } from '../session';
import type { ToolPlan } from '../tools/plan';

/** A catalog robot in the model; the first stands on the floor, the others on it. */
export interface Member extends ModelRobot {
  robot: CatalogRobot;
  plan: ToolPlan | null;
  /** Joint values to stand with, by name, where the model's own home won't do. */
  home?: Record<string, number>;
}

export type Identity = Pick<RobotSession, 'id' | 'title' | 'category' | 'builtOn' | 'recipe' | 'base' | 'fitted'>;

/** First body under the world, the reference point for models with no movable chain. */
const rootBody = (h: ModelHandle): string => h.name(OBJ.body, Math.min(1, arrays(h.model).nbody - 1)) || 'world';

type Reach = Omit<CatalogChain, 'tip'> & { tip: TipSpec };
/** Steps of a gripper's travel looked at for contacts. */
const OPENINGS = 16;
const sameChain = (a: Reach, b: CatalogChain | null | undefined) => !!b && a.joints.join() === b.joints.join();

export const manifestOf = (robot: CatalogRobot, h: ModelHandle): CatalogChain[] =>
  (robot.chains?.length ? robot.chains : [robot.chain ?? { joints: [], tip: { body: rootBody(h) } }]);

/** A bare arm ends at its flange, also where its manifest only names the link that carries it. */
function toFlange(c: CatalogChain, { id, category }: CatalogRobot, limb: number): Reach {
  const { tip } = c;
  if (category !== 'arm' || 'site' in tip || tip.pos?.some((v) => v !== 0)) return c;
  const flange = armFit(id)?.mounts.find((m) => m.limb === limb && m.body === tip.body);
  return flange ? { ...c, tip: { body: flange.body, pos: flange.pos, exact: true } } : c;
}

/** A chain by the names the model has for one of its robots. */
const inModel = (c: Reach, prefix: string): Reach => ({
  ...c,
  joints: c.joints.map((j) => prefix + j),
  tip: 'site' in c.tip ? { site: prefix + c.tip.site } : { ...c.tip, body: prefix + c.tip.body },
});

/** What a robot reaches with, each by its number in the manifest: a chain through a finger is part of its gripper, one that ends on the way there part of that arm. */
function reachesOf({ robot, plan, prefix }: Member, h: ModelHandle) {
  const { mounts = [] } = plan?.own ?? {}, fingers = mounts.flatMap((m) => m.fingers.map((f) => f.joint));
  const all = [...manifestOf(robot, h), ...plan?.chains ?? []], arms = mounts.map((m) => all[m.limb].joints);
  return all.flatMap((c, limb) => {
    const tooled = !!plan?.limbs.includes(limb), hand = mounts.find((m) => m.limb === limb)?.body;
    if (!hand && (c.joints.some((j) => fingers.includes(j)) || arms.some((a) => c.joints.every((j) => a.includes(j))))) return [];
    // The manifest can end a gripper's chain at the camera on its wrist, and name it for that.
    const name = (hand && 'body' in c.tip && c.name === c.tip.body ? hand : c.name) ?? `chain ${limb + 1}`;
    return [{ ...inModel(tooled ? { ...c, tip: { site: toolSite(limb) } } : toFlange(c, robot, limb), prefix), name, limb }];
  });
}

/** Jaws may touch each other and the wrist behind them: their hulls are wider than what is drawn. */
function freeJaws(collision: CollisionChecker, { min, max, rest, set }: GripControl, arm: ModelChain, home: number[]): void {
  const own = (body: number) => arm.attach[body].joint >= 0;
  for (let k = 0; k <= OPENINGS; k++) {
    set(min + ((max - min) * k) / OPENINGS);
    collision.permit(home, (a, b) => own(a) && own(b));
  }
  set(rest);
}

function tipOf(h: ModelHandle, mc: ModelChain, tip: TipSpec): Vec3 {
  const d = state(h.data);
  if ('site' in tip) {
    const s = h.id(OBJ.site, tip.site);
    return [d.site_xpos[3 * s], d.site_xpos[3 * s + 1], d.site_xpos[3 * s + 2]];
  }
  const b = mc.tipBody;
  const [x, y, z] = mc.tipInBody;
  const r = (i: number) => (h.data as unknown as { xmat: Float64Array }).xmat[9 * b + i];
  return [0, 1, 2].map((k) => d.xpos[3 * b + k] + r(3 * k) * x + r(3 * k + 1) * y + r(3 * k + 2) * z) as Vec3;
}

/** Takes the handle over: disposing of the session frees it. */
export function sessionFromModel(handle: ModelHandle, members: Member[], who: Identity): RobotSession {
  const m = arrays(handle.model), bodies = readBodies(handle), owner = ownersOf(bodies, members);
  const chains = members.flatMap((x, member) => reachesOf(x, handle).map((c) => ({ ...c, member })));
  const first = members.map((_, i) => chains.findIndex((c) => c.member === i));
  const models = chains.map((c) => chainFromModel(handle, c.joints, c.tip, c.name));
  const { joints, limbs, keys } = mergeLimbs(models.map((mc, i) => ({ name: chains[i].name, chain: mc.chain, keys: mc.jointIds })));
  for (const [i, c] of chains.entries()) if (c.member) limbs[i].role = 'arm';

  const rest = startQpos(handle, members, owner);
  const qposAdr = keys.map((j) => m.jnt_qposadr[j]);
  const followers = followersOf(handle, qposAdr);
  const start = qposAdr.map((adr, k) => Math.min(Math.max(rest[adr], joints[k].limits[0]), joints[k].limits[1]));
  const { robot } = members[0], prosthesis = robot.prosthesis && motorMap(robot.prosthesis, joints);
  const home = prosthesis ? jointsFor(prosthesis, prosthesis.motors.map((mo) => mo.home), start) : start;
  const reach = Math.max(0.2, ...limbs.map((l) => Math.hypot(...chainFrames(l.chain, limbQ(l, home)).tip.p)));

  const drawn = members.flatMap(({ plan, prefix }) => plan?.drawn?.parts.map((p) => ({ ...p, name: p.body, body: prefix + p.body })) ?? []);
  const mats = members.find((x) => x.plan?.drawn)?.plan!.drawn!.mats;
  const assembly = buildMjcfAssembly(handle, bodies, models, reach, {
    tools: mats && { mats, parts: drawn }, robots: members.map((x) => ({ root: x.root, prefix: x.prefix, crease: creaseOf(x.robot.id) })),
  });
  const modules = assembly.modules.map((mo) => ({ ...mo, member: owner[bodies.find((b) => b.name === mo.label)?.id ?? 0] }));
  members.forEach((x, i) => paintAssembly(assembly, x.robot, modules.filter((mo) => mo.member === i && mo.label !== PLATE).map((mo) => ({ ...mo, label: ownName(x, mo.label) }))));
  members.forEach(({ plan }, i) => assembly.modules.push(...plan?.modules.map((mo) => ({ ...mo, limb: first[i] + (mo.limb ?? 0) })) ?? []));

  // Open on an arm (a mounted one, or the right one of a pair) rather than whichever leg or wheel the manifest lists first.
  const body = bodyOf({ joints, limbs }, home, who.category), arms = body.parts.filter((p) => p.kind === 'arm');
  const arm = arms.find((p) => limbs[p.limb].role) ?? arms.find((p) => p.side === 'right') ?? arms[0];
  // A prosthesis opens on its manifest chain (the index finger), not on whichever finger reads as an arm.
  const lead = (robot.prosthesis ? undefined : arm?.limb) ?? Math.max(0, chains.findIndex((c) => sameChain(c, robot.chain)));
  // The readout and IK target belong on the working end: a limb with a tool over its part's other chains.
  const rigs = chains.map((c) => members[c.member].plan?.rig(c.limb, attachedAs(handle, members[c.member].prefix), rest) ?? null);
  const tooled = rigs.flatMap((r, i) => (r ? [i] : []));
  const focus = !tooled.length || tooled.includes(lead) ? lead : tooled.find((l) => body.partOf[lead]?.limbs.includes(l)) ?? tooled[0];

  // Settled bases rest on this floor too, so the robot's frame and the world agree at home.
  kinematicsAt(handle, rest, qposAdr, home, followers);
  // A fitted tool doesn't move the floor: the arm stays on its own feet.
  drawn.forEach((t) => (t.group.visible = false));
  assembly.floorZ = restingFloorZ(assembly, limbs.map((l) => chainFrames(l.chain, limbQ(l, home))));
  drawn.forEach((t) => (t.group.visible = true));
  // Robots that settle on the ground are lifted onto it every frame; only bolted ones can dig in, and what rides on a settled one.
  const settles = who.base !== 'fixed', tools = new Map(drawn.map((t) => [handle.id(OBJ.body, t.body), t.name]));
  const collision = modelChecker(handle, {
    qposAdr, rest, followers, home, tol: contactTol(reach), tools: [...tools.keys()], nameOf: (b) => tools.get(b),
    floorZ: settles && members.length < 2 ? null : assembly.floorZ, aboveFloor: settles ? (b) => owner[b] > 0 : undefined,
  });
  rigs.forEach((r, i) => r?.grip && members[chains[i].member].plan?.own && freeJaws(collision, r.grip, models[i], home));
  return {
    ...who, mecanum: robot.tags?.includes('mecanum'), source: 'cad', spec: null, joints, limbs, defaultFocus: focus, handle, assembly, qposAdr,
    dofAdr: keys.map((j) => m.jnt_dofadr[j]),
    torqueLimits: jointTorqueLimits(handle, keys),
    home, rest, followers, collision, prosthesis, rigs, listed: chains.map((c) => c.limb),
    grips: rigs.some((r) => r?.grip) || !!prosthesis,
    mujocoTips: () => models.map((mc, i) => tipOf(handle, mc, chains[i].tip)),
    dispose() {
      collision.dispose();
      assembly.dispose();
      handle.dispose();
    },
  };
}
