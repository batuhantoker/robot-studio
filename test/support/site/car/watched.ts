/** Real robots at a line that cars stop at, and what touches what there, which nothing ever may. */
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { Touches } from '@/app/site/trial/touches';
import type { Vec3 } from '@/core/math/linear/vec';
import type { Good } from '@/core/site/goods';
import { type Rides, standing } from '@/core/site/line/places/rides';
import { RIDES } from '@/core/site/line/places/size';
import { isWhole } from '@/core/site/products/all';
import { outside } from '@/core/site/products/car/body/surface';
import type { Bar } from '@/core/site/robots/arm/types';
import type { AtLine } from '@/core/site/robots/line/at-line';
import { dots, heldBar, offFrom } from '@/core/site/robots/moves/panel';
import type { Plant } from '@/core/site/run/plant';
import { robots } from '../../pack';
import type { line } from './line';

/** Whether some of a bar is there. What it is round is in all of it, and in one of its finer ones. */
function isAt(bar: Bar, is: (p: Vec3, wide: number) => boolean): boolean {
  const by = (b: Bar) => dots(b, 0.06).some((p) => is(p, b.wide));
  return by(bar) && (!bar.fine || bar.fine().some(by));
}

/** Lets it run for so long, and tells what touched what; `each` gets the time and the cars at the place. */
export async function watched({ x: _, ...at }: ReturnType<typeof line>, seconds: number, each: (plant: Plant, cars: readonly Good[], workers: readonly AtLine[]) => void): Promise<{ wrong: string[]; workers: AtLine[] }> {
  const { plant, crew, dispose } = await opened(at, { robots } as Catalog, { behind: 0 });
  const workers = crew.map((c) => plant.team.worker(c.key) as AtLine), touches = new Touches(plant, crew), wrong = new Set<string>();
  const beside = [...plant.layout.items.values()].filter((i) => i.kind.brings || i.kind.glues).flatMap((i) => i.solids);
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    if (i % 4) continue;
    const m = plant.memory('station-1') as Rides, stands = standing(m)?.good, isMoving = m.rides.some((r) => r.v > 0), cars = [...plant.goods.values()].filter((g) => isWhole(g.what)).map((g) => ({ id: g.id, at: plant.poseOf(g) }));
    each(plant, m.rides.flatMap((r) => plant.goods.get(r.good) ?? []), workers);
    touches.look();
    for (const { key, arm, q, held, says } of workers) {
      const panel = held?.fixed && heldBar(arm, q, held, held.fixed), isPutOn = /^(Puts|Bolts) the/.test(says.text);
      for (const bar of [...arm.bars(q), ...(panel ? [{ ...panel, tool: true as const }] : [])]) {
        if (isMoving && isAt(bar, ([, y, z], wide) => Math.abs(y) - wide < 0.95 && z - wide < 2.1)) wrong.add(`${key} is in the way`);
        // A gun that welds reaches round the sheets, a panel is put onto it, and a wheel into its arch.
        for (const { id, at: car } of cars) if (!(bar.tool && id === stands && (arm.welds || isPutOn)) && isAt(bar, ([px, py, z], wide) => outside([px - car.x, py - car.y, z - RIDES]) < wide)) wrong.add(`${key} touches ${id === stands ? 'the car' : 'a car that goes by'}: ${says.text}`);
        if (!bar.tool) for (const s of beside) if (isAt(bar, (p, wide) => offFrom(s, p) < wide)) wrong.add(`${key} touches ${s.part}: ${says.text}`);
      }
    }
  }
  for (const { robot, part, touches: what, at: when } of touches.all) wrong.add(`${part} of ${robot} touches ${what} at ${when.toFixed(1)} s`);
  touches.dispose();
  dispose();
  return { wrong: [...wrong], workers };
}
