/** Lists every base and arm that do each purpose without a word from the builder, and the most each of them lifts or pushes. */
import fs from 'node:fs';
import { it } from 'vitest';
import { takesTool } from '@/app/library/builder/tool-weight';
import type { CatalogRobot } from '@/app/library/catalog';
import { ownTool } from '@/cad/assembly/mjcf/own-tools';
import { readRecipe, recipeText } from '@/core/build/link';
import type { RobotBuild } from '@/core/build/recipe';
import { ARM_IDS, BASE_IDS, armPart, basePart } from '@/core/build/parts/table';
import { PURPOSES, PURPOSE_IDS, type PurposeId } from '@/core/purpose/table';
import type { EffectorKind } from '@/core/robot/schema/types';
import { type Spot, bestSpot } from './spot';

const ROBOTS = (process.env.ROBOTS ?? 'public/robots').replace(/\/*$/, '/');
const OUT = '.cache/purpose.md';
/** Tried from the top (kg), beside the figures of the purpose. */
const LOADS = [60, 50, 40, 32, 25, 20, 16, 12.5, 10, 8, 6, 5, 4, 3, 2, 1, 0.5];
const FORCES = [15, 20, 30, 40, 50, 60].map((n) => Math.round((1000 * n) / 9.81) / 1000).reverse();

const cm = (m: number | null) => (m === null ? '-' : Math.round(100 * m));

/** One line of a table; the arm where it stands best. */
function line(b: Pick<RobotBuild, 'base' | 'arm' | 'tool' | 'load'>, s: Spot): string {
  const text = recipeText({ ...b, at: { x: s.x, y: 0, yaw: 0 } });
  return `| ${text} | ${armPart(b.arm)!.foot.reach.toFixed(2)} | ${cm(s.table)} | ${cm(s.floor)} | ${s.top.toFixed(1)} | ${cm(s.margin)}, ${cm(s.jolted)} |`;
}

/** The robots offered now, each moved to the best spot there is for it today. */
function offered(id: PurposeId): string[] {
  const { robots, goal } = PURPOSES[id];
  return robots.flatMap((r) => {
    if (!('build' in r)) return [];
    const b = readRecipe(r.build)!, spot = bestSpot(basePart(b.base)!, armPart(b.arm)!, b.tool, b.load, goal === 'pallet');
    return spot ? line(b, spot) : `| ${r.build} | no spot any more |`;
  });
}

it('lists the robots for each purpose', () => {
  const { robots } = JSON.parse(fs.readFileSync(`${ROBOTS}index.json`, 'utf8')) as { robots: CatalogRobot[] };
  // Only what may be passed on.
  const free = (id: string) => !!robots.find((r) => r.id === id)?.license?.spdx;
  const bases = BASE_IDS.filter(free).map((id) => basePart(id)!), arms = ARM_IDS.filter(free).map((id) => armPart(id)!), lines: string[] = [];
  for (const id of PURPOSE_IDS) {
    const { name, tools, pushes, work, goal } = PURPOSES[id];
    const head = ['| recipe | arm reaches | table ahead | floor ahead | top | to tipping, in a stop |', '|---|---|---|---|---|---|'];
    lines.push(`\n## ${name}\n`, 'Offered now, at the best spot for each:\n', ...head, ...offered(id), '\nAll that do it, with the most each lifts or pushes (kg, m, cm):\n', ...head);
    for (const base of bases) {
      for (const arm of arms) {
        const own = !takesTool(arm.id), kinds: (EffectorKind | null)[] = own ? (work === 'move' && ownTool(arm.id) ? [null] : []) : tools.map((t) => (t === 'flange' ? null : t));
        for (const tool of kinds) {
          for (const load of pushes ? FORCES : LOADS) {
            const spot = bestSpot(base, arm, tool, load, goal === 'pallet');
            if (!spot) continue;
            lines.push(line({ base: base.id, arm: arm.id, tool, load }, spot));
            break;
          }
        }
      }
    }
  }
  fs.mkdirSync('.cache', { recursive: true });
  fs.writeFileSync(OUT, `${lines.join('\n')}\n`);
});
