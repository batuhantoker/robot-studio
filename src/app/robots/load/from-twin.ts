/** Session for an edited CAD twin: twin spec physics, real meshes bound and stretched per link. */
import { type TwinFit, buildHybridAssembly } from '../../../cad/assembly/hybrid/build';
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { withXml } from '../../../cad/assembly/mjcf/tool';
import { paintAssembly } from '../../../cad/materials/paint/apply';
import { chainFrames } from '../../../core/chain/kinematics/frames';
import { chainFromSpec } from '../../../core/chain/model/from-spec';
import { toMjcf } from '../../../core/mjcf/writer/serial-arm';
import { homePose, reachEstimate, specDofs } from '../../../core/robot/config/pose';
import type { RobotSpec } from '../../../core/robot/schema/types';
import { hullChecker } from '../../../physics/collision/from-hull';
import { chainFromModel } from '../../../physics/extract/chain/from-model';
import { ModelHandle } from '../../../physics/model/handle';
import { OBJ, arrays, state } from '../../../physics/runtime/arrays';
import { type CatalogRobot, fetchRobotFiles } from '../../library/catalog';
import type { TwinRef } from '../../state/types';
import { compileRobot } from '../compile/open';
import { contactTol, moduleLabel } from '../contact';
import { restingFloorZ } from '../home/resting-floor';
import type { RobotSession } from '../session';
import { geomRetires, toolPlan } from '../tools/plan';
import { singleLimb } from './single-limb';
import { restTwin, twinScale } from './twin-rest';

/** The arm's measured flange and what a tool replaces there, when the arm is known; one with its own tool has no seat for another. */
function twinFit(robot: CatalogRobot, ref: TwinRef, cad: ModelHandle): TwinFit {
  const fit = ownTool(robot.id) || fixedTool(robot.id) ? null : armFit(robot.id);
  return {
    mount: fit?.mounts.find((m) => m.limb === ref.chainIndex) ?? null,
    arm: fit,
    hides: fit?.hide ? geomRetires(cad, fit.hide) : undefined,
  };
}

export async function sessionFromTwin(id: string, spec: RobotSpec, ref: TwinRef, robot: CatalogRobot): Promise<RobotSession> {
  // An arm with its own gripper can be on a chain the manifest lacks.
  const plan = toolPlan(robot, null), files = await fetchRobotFiles(robot);
  const cad = await compileRobot(robot.id, plan ? withXml(files, robot.xml, plan.xml) : files, robot.xml);
  const source = [...robot.chains ?? [], ...plan?.chains ?? []][ref.chainIndex] ?? robot.chain;
  if (!source) throw new Error(`${robot.title} has no movable chain to edit`);
  const mc = chainFromModel(cad, source.joints, source.tip, robot.id);
  const rest = restTwin(mc.chain, spec.name);
  const handle = await ModelHandle.fromXml(toMjcf(spec));
  const m = arrays(handle.model);
  const site = handle.id(OBJ.site, 'end_effector');
  const dofs = specDofs(spec);
  const assembly = buildHybridAssembly(spec, rest, cad, mc, twinScale(mc.chain), twinFit(robot, ref, cad));
  paintAssembly(assembly, robot);
  const chain = chainFromSpec(spec);
  const room = assembly.effector ? armFit(robot.id)?.home : undefined;
  // As on the catalog arm: resting against the body at home, a tool's contact would pass for a designed one.
  const home = homePose(spec).map((v, k) => room?.[dofs[k].name] ?? v);
  // A tool doesn't move the floor: the arm stays on its own feet.
  if (assembly.effector) assembly.effector.group.visible = false;
  assembly.floorZ = restingFloorZ(assembly, [chainFrames(chain, home)]);
  if (assembly.effector) assembly.effector.group.visible = true;
  const collision = await hullChecker(chain, assembly.hull ?? [], {
    home, floorZ: assembly.floorZ, tol: contactTol(reachEstimate(spec)), label: moduleLabel(assembly),
  });
  return {
    id,
    title: spec.name,
    source: 'spec',
    category: 'arm',
    base: 'fixed',
    spec,
    ...singleLimb(chain),
    defaultFocus: 0,
    handle,
    assembly,
    qposAdr: dofs.map((d) => m.jnt_qposadr[handle.id(OBJ.joint, d.name)]),
    dofAdr: dofs.map((d) => m.jnt_dofadr[handle.id(OBJ.joint, d.name)]),
    home,
    torqueLimits: spec.links.flatMap((l) => l.dofs.map(() => l.torque_limit)),
    rest: Float64Array.from(m.qpos0),
    collision,
    grips: !!assembly.effector?.grip,
    rigs: [assembly.effector ?? null],
    fitted: null,
    mujocoTips: () => {
      const x = state(handle.data).site_xpos;
      return [[x[3 * site], x[3 * site + 1], x[3 * site + 2]]];
    },
    dispose() {
      collision?.dispose();
      assembly.dispose();
      handle.dispose();
      cad.dispose();
    },
  };
}
