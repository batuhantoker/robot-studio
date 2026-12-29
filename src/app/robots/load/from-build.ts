/** Session for a robot built from two of the library: the arm compiled onto the base, as one model. */
import { ARM, withArm } from '../../../cad/assembly/mjcf/attach';
import { withXml } from '../../../cad/assembly/mjcf/tool';
import { armSeat, plateUnder } from '../../../core/build/mount';
import { armPart, basePart } from '../../../core/build/parts/table';
import type { RobotBuild } from '../../../core/build/recipe';
import { letMeet } from '../../../physics/collision/riders';
import { readBodies } from '../../../physics/extract/bodies';
import { ALONE, attachedAs, ownersOf } from '../../../physics/model/attached';
import { OBJ } from '../../../physics/runtime/arrays';
import { type Catalog, fetchRobotFiles } from '../../library/catalog';
import { compileRobots } from '../compile/open';
import { clearHome } from '../home/clear';
import type { RobotSession } from '../session';
import { retireGeoms, toolPlan, wakeHull } from '../tools/plan';
import { type Member, sessionFromModel } from './from-model';

/** Beside the base's own file, which its includes and mesh folders are named from. */
const MAIN = 'built.xml';

export async function sessionFromBuild(id: string, title: string, build: RobotBuild, catalog: Catalog | null, onProgress?: (d: number, t: number) => void): Promise<RobotSession> {
  if (!catalog) throw new Error('the list of robots didn’t load. Check your connection and try again.');
  const find = (part: string) => catalog.robots.find((r) => r.id === part);
  const base = find(build.base), arm = find(build.arm), deck = basePart(build.base), foot = armPart(build.arm);
  if (!base || !arm || !deck || !foot) throw new Error(`its ${!base || !deck ? 'base' : 'arm'} isn’t in the library any more.`);

  const done = new Map<string, number>(), total = base.files.length + arm.files.length;
  const fetchPart = (r: typeof base) => fetchRobotFiles(r, (d) => (done.set(r.id, d), onProgress?.([...done.values()].reduce((a, b) => a + b), total)));
  const [baseFiles, armFiles] = await Promise.all([fetchPart(base), fetchPart(arm)]);

  const plan = toolPlan(arm, build.tool), main = base.xml.replace(/[^/]+$/, MAIN);
  const up = '../'.repeat(base.xml.split('/').length), body = foot.foot.body;
  const files = new Map([
    [arm.id, plan ? withXml(armFiles, arm.xml, plan.xml) : armFiles],
    [base.id, withArm(new Map(baseFiles).set(main, baseFiles.get(base.xml)!), main, {
      file: `${up}${arm.id}/${arm.xml}`, body, onto: deck.deck.body, at: armSeat(deck, foot, build.at), plate: plateUnder(deck, foot, build.at),
    })],
  ]);
  const handle = await compileRobots(files, `${base.id}/${main}`);
  try {
    const root = handle.id(OBJ.body, ARM + body), mounted = { root, prefix: ARM };
    if (plan?.drawn) wakeHull(handle);
    if (plan?.hide) retireGeoms(attachedAs(handle, ARM), plan.hide);
    const owner = ownersOf(readBodies(handle), [ALONE, mounted]);
    letMeet(handle, owner);
    const below: Member = { ...ALONE, robot: base, plan: null }, above: Member = { ...mounted, robot: arm, plan, home: { ...foot.foot.home, ...plan?.home } };
    return sessionFromModel(handle, [below, { ...above, home: { ...above.home, ...clearHome(handle, [below, above], owner) } }], {
      id, title, builtOn: base.id, recipe: build, category: base.category ?? 'mobile', base: base.base ?? 'mobile', fitted: plan?.drawn ? build.tool : null,
    });
  } catch (e) {
    handle.dispose();
    throw e;
  }
}
