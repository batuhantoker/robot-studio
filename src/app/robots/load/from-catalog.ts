/** Session for a real robot, compiled from its own MJCF. */
import { withXml } from '../../../cad/assembly/mjcf/tool';
import type { EffectorKind } from '../../../core/robot/schema/types';
import { chainFromModel } from '../../../physics/extract/chain/from-model';
import { ALONE } from '../../../physics/model/attached';
import { type CatalogRobot, fetchRobotFiles } from '../../library/catalog';
import { cadTitle } from '../../library/entries';
import { compileRobot } from '../compile/open';
import type { RobotSession } from '../session';
import { fittedTool } from '../tools/fitted';
import { retireGeoms, toolPlan, wakeHull } from '../tools/plan';
import { manifestOf, sessionFromModel } from './from-model';

export async function sessionFromCatalog(robot: CatalogRobot, onProgress?: (d: number, t: number) => void, kind: EffectorKind | null = fittedTool(robot.id)): Promise<RobotSession> {
  const plan = toolPlan(robot, kind);
  const files = await fetchRobotFiles(robot, onProgress);
  const handle = await compileRobot(robot.id, plan ? withXml(files, robot.xml, plan.xml) : files, robot.xml);
  if (plan?.drawn) wakeHull(handle);
  if (plan?.hide) retireGeoms(handle, plan.hide);
  const session = sessionFromModel(handle, [{ ...ALONE, robot, plan }], {
    id: robot.id, title: cadTitle(robot), category: robot.category ?? 'arm', base: robot.base ?? 'fixed', fitted: plan?.drawn ? kind : null,
  });
  if (plan) session.bareChains = manifestOf(robot, handle).map((c, i) => chainFromModel(handle, c.joints, c.tip, c.name ?? `chain ${i + 1}`).chain);
  return session;
}
