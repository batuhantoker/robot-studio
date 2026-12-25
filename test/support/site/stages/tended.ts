/** The machines that someone loads through their doors, each on a stage of its own, for the tests of what holds for all of them. */
import type { Good, GoodId } from '@/core/site/goods';
import type { Tended } from '@/core/site/machines/cnc/tended';
import { Plant } from '@/core/site/run/plant';
import type { Settings } from '@/core/site/types';
import { item, site } from '../made';

export interface Machine {
  id: string;
  what: GoodId;
  mark: string;
  doing: string;
  set: Settings;
  /** Solids that are boxes round something finer, so that the part may be in them. */
  coarse: string[];
  /** What its door slides into. */
  pocket?: string;
}

export const MACHINES: Machine[] = [
  { id: 'mill-1', what: 'blank', mark: 'milled', doing: 'Milling', set: {}, coarse: [], pocket: 'pocket' },
  { id: 'mill-1', what: 'blank', mark: 'milled', doing: 'Milling', set: { size: 'large' }, coarse: [], pocket: 'pocket' },
  { id: 'lathe-1', what: 'bar', mark: 'turned', doing: 'Turning', set: {}, coarse: ['turret'] },
  { id: 'lathe-1', what: 'bar', mark: 'turned', doing: 'Turning', set: { conveyor: true }, coarse: ['turret'] },
];
export const FRAME = 1 / 60;

/** What the tests do with one of them. */
export class Tending {
  constructor(private readonly machine: Machine) {}

  siteWith(more: Settings = {}) {
    return site(item(this.machine.id, 1, -2, 0.7, { ...this.machine.set, ...more }));
  }

  plantWith(more: Settings = {}): Plant {
    return new Plant(this.siteWith(more));
  }

  memory(plant: Plant): Tended {
    return plant.memory(this.machine.id) as Tended;
  }

  says(plant: Plant): string {
    return plant.says(this.machine.id)!.text;
  }

  bring(plant: Plant, as: GoodId = this.machine.what): Good {
    const good = plant.make(as, this.machine.id, { x: 0, y: 0, z: 0, yaw: 0 });
    plant.move(good, null);
    return good;
  }

  load(plant: Plant): Good {
    const good = this.bring(plant), { id } = this.machine;
    if (!plant.put(good, id, plant.places(good, id)[0])) throw new Error('the part does not go in');
    return good;
  }

  /** Until something is so, and how long that took. */
  until(plant: Plant, is: (m: Tended) => boolean, most = 700): number {
    const from = plant.time;
    while (!is(this.memory(plant))) {
      plant.advance(FRAME);
      if (plant.time - from > most) throw new Error(`never: ${is}`);
    }
    return plant.time - from;
  }
}

export const isDone = (m: Tended): boolean => m.at === 'open' && m.has === 'done';
