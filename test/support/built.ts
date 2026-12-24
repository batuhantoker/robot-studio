/** Robots built from the library's parts: on their own, or in control on the real stage. Only where the pack is. */
import type { Catalog } from '@/app/robots/catalog';
import { sessionFromBuild } from '@/app/robots/from-build';
import { sessionFromCatalog } from '@/app/robots/from-catalog';
import type { RobotSession } from '@/app/robots/session';
import type { RobotBuild } from '@/core/build/recipe';
import { fetchFromPack, robots } from './pack';
import { openStudio } from './studio';

export type Parts = [base: string, arm: string, tool: RobotBuild['tool'], yaw?: number];

const recipe = ([base, arm, tool, yaw = 0]: Parts): RobotBuild => ({ base, arm, tool, at: { x: 0, y: 0, yaw }, load: 1 });

export function built(...parts: Parts): Promise<RobotSession> {
  fetchFromPack();
  return sessionFromBuild('mine:x', 'Test', recipe(parts), { robots } as Catalog);
}

/** A robot of the library as it comes, to compare with. */
export function fromLibrary(id: string, tool: RobotBuild['tool'] = null): Promise<RobotSession> {
  fetchFromPack();
  return sessionFromCatalog(robots.find((r) => r.id === id)!, undefined, tool);
}

/** The joints of its arm, and those of the base it stands on. */
export function halves(s: RobotSession): { arm: number[]; base: number[] } {
  const arm = [...new Set(s.limbs.flatMap((l) => (l.role === 'arm' ? l.index : [])))];
  return { arm, base: s.joints.map((_, i) => i).filter((i) => !arm.includes(i)) };
}

export async function stageBuilt(...parts: Parts) {
  fetchFromPack();
  const stage = await openStudio('ur5e'), { studio } = stage, id = studio.builds.add(recipe(parts));
  while (studio.session?.id !== id) await new Promise((done) => setImmediate(done));
  await stage.settle();
  return { ...stage, s: studio.session, ...halves(studio.session) };
}
