/** Units that come to a robot with some of its work done before, as they do once it stands somewhere else or was steered by hand: it does the rest, and gets out of any row. */
import { afterEach, expect, it, vi } from 'vitest';
import type { PlaceMemory } from '@/core/site/line/places/place';
import { CAR } from '@/core/site/products/car/car';
import { before } from '@/core/site/robots/line/seams/chain';
import { Plan } from '@/core/site/robots/line/seams/plan';
import type { Seamer } from '@/core/site/robots/line/seams/seamer';
import type { Plant } from '@/core/site/run/plant';
import type { Item } from '@/core/site/types';
import { staffed } from '../../../../../support/site/arms';
import { PAINT } from '../../../../../support/site/holder';
import { chain } from '../../../../../support/site/made';

const line = (what: string, set = {}): Item[] => chain({ x: -12, y: 0, yaw: 0 }, ['linestart-1', { what }], ['station-1', set], ['lineend-1', {}]);
const beside = (items: Item[], back = 0) => ({ x: items.find((i) => i.id === 'station-1')!.at.x - back, y: 2.5, yaw: -Math.PI / 2 }), on = { on: 'station-1' };
const BODIES = line('roof'), PRIMED = line('primed', { stops: '2', apart: 1.2 });
const welder = (): Plant => staffed(BODIES, { at: beside(BODIES), set: on, arm: { big: true, up: 0.6 } });
const painter = (): Plant => staffed(PRIMED, { at: beside(PRIMED, 0.2), set: on, arm: { big: true, covers: PAINT, up: 0.8 } });

const unit = (plant: Plant) => plant.goods.get((plant.memory('station-1') as PlaceMemory).rides.at(-1)?.good ?? '');
const until = (plant: Plant, is: () => boolean, most = 90): boolean => {
  for (const { time } = plant; !is() && plant.time - time < most; ) plant.advance(1 / 60);
  return is();
};

/** Nowhere in a row but at its end a way leads out, nor from where the arm backs off to there. */
function onlyEnds(): void {
  const { way } = Plan.prototype;
  vi.spyOn(Plan.prototype, 'way').mockImplementation(function (this: Plan, from, to, stop, fits) {
    const within = this.isReady ? this.deeds[stop].flatMap(before) : [];
    return within.some(({ at }) => at === from || at.out.at(-1) === from.out[0]) ? null : way.call(this, from, to, stop, fits);
  });
}

afterEach(() => vi.restoreAllMocks());

it.each([['weld', welder], ['paint', painter]] as const)('has only the beginning of a row left to %s, and comes out at its end', (does, plantOf) => {
  onlyEnds();
  const plant = plantOf(), robot = plant.team.worker('main') as Seamer;
  expect(until(plant, () => !!robot.gets && !!unit(plant))).toBe(true);
  const [deeds] = robot['task']!.deeds, begins = deeds.findIndex((d, n) => deeds[n + 2]?.hop?.after === deeds[n + 1] && deeds[n + 1].hop?.after === d), left = deeds[begins].i, { id } = unit(plant)!;
  if (does === 'weld') unit(plant)!.begun = { spots: CAR.spots().map((_, i) => i).filter((i) => i !== left) };
  else unit(plant)!.begun = { colour: 'red', strokes: CAR.strokes().map((_, i) => Number(i !== left)) };
  expect(until(plant, () => unit(plant)?.id !== id)).toBe(true);
  expect(plant.tally.of('main').parts).toBe(1);
});
