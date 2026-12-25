/** Robots built from the library's parts, or of it as they come: on their own, or in control on the real stage. Only where the pack is. */
import type { Catalog } from '@/app/library/catalog';
import { buildEntries } from '@/app/library/entries';
import { sessionFromBuild } from '@/app/robots/load/from-build';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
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

/** The stage with the robot in control that `pick` asks for by its id. */
async function staged(pick: (stage: Awaited<ReturnType<typeof openStudio>>) => string) {
  fetchFromPack();
  const stage = await openStudio('ur5e'), { studio } = stage, id = pick(stage);
  while (studio.session?.id !== id) await new Promise((done) => setImmediate(done));
  await stage.settle();
  return { ...stage, s: studio.session };
}

export async function stageBuilt(...parts: Parts) {
  const stage = await staged(({ studio }) => studio.builds.add(recipe(parts)));
  return { ...stage, ...halves(stage.s) };
}

export const stageFromLibrary = (id: string) => staged(({ store }) => {
  store.set({ library: buildEntries({ robots } as Catalog, []), activeId: `cad:${id}` });
  return id;
});
