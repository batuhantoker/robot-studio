/** What an item sees of the rest of the stage, and what it does there. */
import type { Good } from '../goods';
import type { Solid } from '../kind';
import type { Pose } from '../types';
import type { Around, Body, Mate, Say } from './behaviour';
import type { Plant } from './plant';
import { solidsNow } from './shape';

export class Sight implements Around {
  constructor(protected readonly plant: Plant, readonly id: string) {}

  get layout() {
    return this.plant.layout;
  }

  bodies(): Body[] {
    return this.plant.bodies().filter((b) => b.id !== this.id);
  }

  solids(item: string): readonly Solid[] {
    return solidsNow(this.plant, item);
  }

  allGoods(): Good[] {
    return [...this.plant.goods.values()];
  }

  good(id: string): Good | undefined {
    return this.plant.goods.get(id);
  }

  on(who: string): readonly Good[] {
    return this.plant.on(who);
  }

  where(good: Good): Pose {
    return this.plant.poseOf(good);
  }

  says(item: string): Say | null {
    return this.plant.says(item);
  }

  memory(item: string): unknown {
    return this.plant.memory(item);
  }

  offers(item: string): Good[] {
    return this.plant.on(item).filter((g) => this.plant.free(g));
  }

  take(good: Good): boolean {
    return this.plant.take(good, this.id);
  }

  places(good: Good, item: string): Pose[] {
    return this.plant.places(good, item);
  }

  put(good: Good, item: string, at: Pose): boolean {
    return good.on === this.id && this.plant.put(good, item, at);
  }

  shift(from: string, to: string): void {
    for (const good of this.plant.on(from)) if (!good.by) this.plant.move(good, to);
  }

  tell(item: string, order: string): void {
    this.plant.tell(item, order);
  }

  crew(item: string): Mate[] {
    return this.plant.team.crew(item);
  }

  comes(item: string): void {
    this.plant.tally.begun(item);
  }

  goes(item: string): void {
    this.plant.tally.finished(item);
  }
}
