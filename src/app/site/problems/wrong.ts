/** What is wrong with the stage now: each problem once it has stayed for a moment, and what its button does. */
import { mended, problems } from '../../../core/site/check/all';
import { left } from '../../../core/site/check/left';
import { type Problem, about } from '../../../core/site/check/problem';
import { stuck } from '../../../core/site/check/stuck';
import type { Layout } from '../../../core/site/layout';
import type { Site } from '../../../core/site/types';
import type { SiteController } from '../controller';

/** So long something has been wrong before it is told, and so long someone hasn't got on or something is left out (ms). */
const STAYS = 300, STUCK = 3000;

/** What stands or is made differently than before; nothing when all of it does, as on another stage. */
function moved(was: Layout | null, { site: { items, robots = [] } }: Layout): string[] {
  const ids = items.filter((i) => was?.items.get(i.id)?.item !== i).map((i) => i.id), before = was?.site.robots ?? [];
  const those = robots.filter((r) => { const o = before.find((b) => b.key === r.key); return o && (o.at.x !== r.at.x || o.at.y !== r.at.y || o.at.yaw !== r.at.yaw); });
  return ids.length < items.length || ids.length === 1 ? [...ids, ...those.map((r) => r.key)] : [];
}

export class Wrong {
  private layout: Layout | null = null;
  private still: Problem[] = [];
  private last: readonly string[] = [];
  private readonly since = new Map<string, number>();
  private told: ReadonlySet<string> = new Set();

  /** `busy` while something is in hand: until it is let go only what was told before stays. `touching` is what robots run into. */
  constructor(private readonly site: Pick<SiteController, 'plant' | 'standings'>, private readonly busy: () => boolean, private readonly touching: (last: readonly string[]) => readonly Problem[] = () => []) {}

  /** The worst first. Ask a few times a second. */
  look(now: number): Problem[] {
    const { plant } = this.site, { layout } = plant;
    if (layout !== this.layout) {
      const ids = moved(this.layout, layout);
      if (ids.length) this.last = ids;
      [this.layout, this.still] = [layout, problems(layout, this.site.standings(), this.last)];
    }
    const said = new Set(this.still.map((p) => about(p)[0])), slow = [...stuck(plant, this.site.standings()), ...left(plant)].filter((p) => !said.has(about(p)[0])), all = [...this.touching(this.last), ...this.still, ...slow], busy = this.busy();
    for (const id of this.since.keys()) if (!all.some((p) => p.id === id)) this.since.delete(id);
    for (const { id } of all) if (!this.since.has(id) || (busy && !this.told.has(id))) this.since.set(id, now);
    const shown = all.filter((p) => now - this.since.get(p.id)! >= (slow.includes(p) ? STUCK : STAYS));
    this.told = new Set(shown.map((p) => p.id));
    return shown;
  }

  /** The stage with a problem put right, as everything stands now; null when nothing helps. */
  mend({ id }: Problem): Site | null {
    const { plant, plant: { layout } } = this.site, robots = this.site.standings(), problem = [...this.touching(this.last), ...problems(layout, robots, this.last), ...stuck(plant, robots)].find((p) => p.id === id);
    return problem?.tries ? mended(problem, layout, robots) : null;
  }
}
