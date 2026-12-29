/** Real robots at a line that cars stop at, and what touches what there, which nothing ever may. */
import { StageCheck } from '@/app/collision/stage';
import type { Catalog } from '@/app/library/catalog';
import { opened } from '@/app/site/trial/open';
import { outside } from '@/core/site/car/body/surface';
import { type Cars, standing } from '@/core/site/car/places/cars';
import { RIDES } from '@/core/site/car/places/size';
import type { Good } from '@/core/site/goods';
import type { AtCar } from '@/core/site/robots/car/at-car';
import { carriedTo } from '@/core/site/robots/moves/held';
import { barOf, offFrom } from '@/core/site/robots/moves/panel';
import type { Plant } from '@/core/site/run/plant';
import type { Site } from '@/core/site/types';
import { robots } from '../../pack';
import { chain, item, site } from '../made';

type Set = Readonly<Record<string, string | number | boolean>>;

/** A robot beside the line, turned to it: where it stands from the middle of the place, and the conveyor that brings it panels, from its foot on and outwards. */
export interface Foot {
  entry: string;
  at: readonly [number, number];
  set: Set;
  brings?: { what: string; at: readonly [number, number] };
}

/** One on either side. */
export const both = (entry: string, [x, y]: readonly [number, number], set: Set): Foot[] => [y, -y].map((side) => ({ entry, at: [x, side], set }));

/** A line with one place for cars that come like that. */
export function line(what: string, place: Set, feet: readonly Foot[]): Site & { x: number } {
  const items = chain({ x: -12, y: 0, yaw: 0 }, ['carsin-1', { what }], ['carline-1', place], ['carsout-1', {}]), mid = items.find((i) => i.id === 'carline-1')!.at.x;
  const yawOf = ({ at: [, y] }: Foot) => (-Math.sign(y) * Math.PI) / 2;
  const lines = feet.flatMap((f, k) => (f.brings ? [item(`hangers-${k + 1}`, mid + f.at[0] + f.brings.at[0], f.at[1] + Math.sign(f.at[1]) * f.brings.at[1], yawOf(f), { brings: f.brings.what })] : []));
  return { x: mid, ...site(...items, ...lines), robots: feet.map((f, k) => ({ key: k ? `r${k + 1}` : 'main', entry: `cad:${f.entry}`, at: { x: mid + f.at[0], y: f.at[1], yaw: yawOf(f) }, set: { on: 'carline-1', ...(f.brings && { from: `hangers-${k + 1}` }), ...f.set } })) };
}

/** Lets it run for so long, and tells what touched what; `each` gets the time and the cars at the place. */
export async function watched({ x, ...at }: ReturnType<typeof line>, seconds: number, each: (plant: Plant, cars: readonly Good[], workers: readonly AtCar[]) => void): Promise<{ wrong: string[]; workers: AtCar[] }> {
  const { plant, crew, dispose } = await opened(at, { robots } as Catalog, { behind: 0 }), { kind, it: made } = plant.layout.items.get('carline-1')!, stops = kind.cars!(made);
  const workers = crew.map((c) => plant.team.worker(c.key) as AtCar), bases = new Map(crew.map((c) => [c.key, c.at])), check = new StageCheck((key) => bases.get(key)!), wrong = new Set<string>();
  const beside = [...plant.layout.items.values()].filter((i) => i.kind.panels).flatMap((i) => i.solids);
  for (let i = 0; i < 60 * seconds; i++) {
    plant.advance(1 / 60);
    if (i % 4) continue;
    const m = plant.memory('carline-1') as Cars, ride = standing(m), isMoving = m.rides.some((r) => r.v > 0);
    each(plant, m.rides.flatMap((r) => plant.goods.get(r.good) ?? []), workers);
    const stands = crew.map(({ key, session, hand }, k) => { hand!.opens(workers[k].gap); return { key, session, q: hand!.whole(workers[k].q), body: null, running: true }; });
    for (const { contact: { a, b } } of check.meetings(check.placed(stands))) wrong.add(`${a} ↔ ${b}`);
    for (const { key, arm, q, held, says } of workers) {
      const panel = held?.fixed && barOf(carriedTo(arm, q, held.fixed), held.good.size), isPutOn = says.text.startsWith('Puts');
      for (const bar of [...arm.bars(q), ...(panel ? [{ ...panel, tool: true }] : [])]) for (const { from, to, wide } of bar.fine?.() ?? [bar]) for (const u of [0, 0.25, 0.5, 0.75, 1]) {
        const p = from.map((v, k) => v + u * (to[k] - v)) as [number, number, number], [px, py, pz] = p;
        if (isMoving && Math.abs(py) - wide < 0.95 && pz - wide < 2.1) wrong.add(`${key} is in the way`);
        // A gun that welds reaches round the sheets, and a panel is put onto it.
        if (ride && !(bar.tool && (arm.welds || isPutOn)) && outside([px - x - stops[ride.stop], py, pz - RIDES]) < wide) wrong.add(`${key} touches the car: ${says.text}`);
        if (!bar.tool) for (const s of beside) if (offFrom(s, p) < wide) wrong.add(`${key} touches ${s.part}: ${says.text}`);
      }
    }
  }
  check.dispose();
  dispose();
  return { wrong: [...wrong], workers };
}
