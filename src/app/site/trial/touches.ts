/** What robots run into on a stage that isn't shown: each other, all that stands and lies there, and what goes by on a line. */
import { typeOf } from '../../../core/site/goods';
import { productOf } from '../../../core/site/products/all';
import { aOf } from '../../../core/site/products/words';
import { struckBy } from '../../../core/site/robots/line/units';
import type { Plant } from '../../../core/site/run/plant';
import { Things } from '../../../core/site/run/things';
import { scrapes } from '../../collision/scenery';
import { type Placed, StageCheck } from '../../collision/stage';
import type { Member } from './crew';

export interface Touch {
  /** A robot by its key, and the part of it that touches. */
  robot: string;
  part: string;
  /** Another robot, a thing by its id, or a good by what it is. */
  touches: string;
  /** When it first did (s). */
  at: number;
}

export class Touches {
  private readonly met = new Map<string, Touch>();
  private readonly things: Things;
  private readonly check: StageCheck;

  constructor(private readonly plant: Plant, private readonly crew: readonly Member[]) {
    const at = new Map(crew.map((c) => [c.key, c.at]));
    this.things = new Things(plant);
    this.check = new StageCheck((key) => at.get(key) ?? null);
  }

  get all(): Touch[] {
    return [...this.met.values()];
  }

  /** Once the stage has gone on. */
  look(): void {
    const { plant, crew, check, things } = this, { team, time } = plant;
    const stands = check.placed(crew.map(({ key, session, hand }) => {
      const worker = team.worker(key);
      if (worker) hand?.opens(worker.gap, worker.cups);
      return { key, session, q: hand && worker ? hand.whole(worker.q) : session.home, body: null, running: !!worker };
    }));
    for (const robot of stands) for (const { part, id } of this.scraped(robot, things)) this.meets(robot.key, part, id, time);
    for (const { a, b, contact } of check.meetings(stands)) this.meets(a, contact.a, b, time);
    for (const { key } of crew) {
      const worker = team.worker(key), unit = worker && struckBy(plant, worker);
      if (unit) this.meets(key, 'arm', aOf(productOf(unit.what)), time);
    }
  }

  dispose(): void {
    this.check.dispose();
  }

  /** Its own stand is a part of it, and what it holds is meant to touch. */
  private scraped(robot: Placed, things: Things): { part: string; id: string }[] {
    const held = this.plant.team.worker(robot.key)?.held?.good, near = things.all().filter((t) => t.id !== robot.key && (!held || t.good !== held));
    return scrapes([robot], near).map(({ part, id }) => {
      const good = near.find((t) => t.id === id)?.good;
      return { part, id: good ? `a ${typeOf(good.what).label.toLowerCase()}` : id };
    });
  }

  private meets(robot: string, part: string, touches: string, at: number): void {
    const id = `${robot} ${touches}`;
    if (!this.met.has(id)) this.met.set(id, { robot, part, touches, at });
  }
}
