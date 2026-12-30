/** Real robots at a line that cars stop at, and what touches what there, which nothing ever may. */
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { Touches } from '@/app/site/trial/touches';
import type { Good } from '@/core/site/goods';
import { type Rides, standing } from '@/core/site/line/places/rides';
import { RIDES } from '@/core/site/line/places/size';
import { outside } from '@/core/site/products/car/body/surface';
import type { AtLine } from '@/core/site/robots/line/at-line';
import { heldBar, offFrom } from '@/core/site/robots/moves/panel';
import type { Plant } from '@/core/site/run/plant';
import { robots } from '../../pack';
import type { line } from './line';

/** Lets it run for so long, and tells what touched what; `each` gets the time and the cars at the place. */
export async function watched({ x, ...at }: ReturnType<typeof line>, seconds: number, each: (plant: Plant, cars: readonly Good[], workers: readonly AtLine[]) => void): Promise<{ wrong: string[]; workers: AtLine[] }> {
  const { plant, crew, dispose } = await opened(at, { robots } as Catalog, { behind: 0 }), { kind, it: made } = plant.layout.items.get('station-1')!, stops = kind.stops!(made);
  const workers = crew.map((c) => plant.team.worker(c.key) as AtLine), touches = new Touches(plant, crew), wrong = new Set<string>();
  const beside = [...plant.layout.items.values()].filter((i) => i.kind.brings || i.kind.glues).flatMap((i) => i.solids);
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    if (i % 4) continue;
    const m = plant.memory('station-1') as Rides, ride = standing(m), isMoving = m.rides.some((r) => r.v > 0);
    each(plant, m.rides.flatMap((r) => plant.goods.get(r.good) ?? []), workers);
    touches.look();
    for (const { key, arm, q, held, says } of workers) {
      const panel = held?.fixed && heldBar(arm, q, held, held.fixed), isPutOn = /^(Puts|Bolts) the/.test(says.text);
      for (const bar of [...arm.bars(q), ...(panel ? [{ ...panel, tool: true }] : [])]) for (const { from, to, wide } of bar.fine?.() ?? [bar]) for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const p = from.map((v, k) => v + u * (to[k] - v)) as [number, number, number], [px, py, pz] = p;
        if (isMoving && Math.abs(py) - wide < 0.95 && pz - wide < 2.1) wrong.add(`${key} is in the way`);
        // A gun that welds reaches round the sheets, a panel is put onto it, and a wheel into its arch.
        if (ride && !(bar.tool && (arm.welds || isPutOn)) && outside([px - x - stops[ride.stop], py, pz - RIDES]) < wide) wrong.add(`${key} touches the car: ${says.text}`);
        if (!bar.tool) for (const s of beside) if (offFrom(s, p) < wide) wrong.add(`${key} touches ${s.part}: ${says.text}`);
      }
    }
  }
  for (const { robot, part, touches: what, at: when } of touches.all) wrong.add(`${part} of ${robot} touches ${what} at ${when.toFixed(1)} s`);
  touches.dispose();
  dispose();
  return { wrong: [...wrong], workers };
}
