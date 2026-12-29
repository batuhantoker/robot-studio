/** Runs a site and writes down what must never happen where trucks drive: that one stands in something or somebody, or gets anywhere but by driving there. */
import { into, out, turned } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { boxOf } from '@/core/site/run/lay';
import type { Plant } from '@/core/site/run/plant';
import { solidsNow } from '@/core/site/run/shape';
import { overlap } from '@/core/site/solids';
import type { PalletMemory } from '@/core/site/storage/pallet';
import type { TruckMemory } from '@/core/site/trucks/memory';
import { besideIt } from '@/core/site/trucks/ways/fits';
import { TURN } from '@/core/site/trucks/ways/run';
import type { Spot } from '@/core/site/types';

/** The fastest one is set to (m/s); how near its box comes to the middle of somebody (m), how deep what only touches may seem to be, and how far from its own middle a load may be. */
const FAST = 2, NEAR = 0.2, TOUCH = 0.005, ON = 1.3;
const HZ = 30;

export const memoryOf = (plant: Plant, id: string): TruckMemory => plant.memory(id) as TruckMemory;
export const placeOf = (plant: Plant, id: string): Spot => out(plant.layout.items.get(id)!.item.at, memoryOf(plant, id).at);
const ofKind = ({ layout }: Plant, kind: string): string[] => [...layout.items].filter(([, p]) => p.kind.id === kind).map(([id]) => id);

export class TruckWatch {
  /** What went wrong, each once, and when. */
  readonly wrong = new Map<string, string>();
  /** How often a pallet has been changed for another, and for how long at the most one waited while no truck got on (s). */
  changed = 0;
  longest = 0;
  private readonly last = new Map<string, Spot>();
  private readonly away = new Set<string>();
  private stands = 0;
  private steps = 0;

  constructor(readonly plant: Plant) {}

  run(seconds: number, before = (): void => {}): this {
    for (let i = 0; i < Math.round(seconds * HZ); i++) {
      before();
      this.plant.advance(1 / HZ);
      this.look();
    }
    return this;
  }

  private tell(what: string, more: string): void {
    if (!this.wrong.has(what)) this.wrong.set(what, `${more}, at ${this.plant.time.toFixed(2)} s`);
  }

  private look(): void {
    const { plant } = this, trucks = ofKind(plant, 'truck'), waits = ofKind(plant, 'pallet').filter((id) => {
      const { there, done } = plant.memory(id) as PalletMemory;
      if (there && this.away.delete(id)) this.changed++;
      if (!there) this.away.add(id);
      return !there || done > 3;
    });
    let isOn = false;
    for (const id of trucks) {
      const here = placeOf(plant, id), was = this.last.get(id);
      this.last.set(id, here);
      if (was) {
        const by = Math.hypot(here.x - was.x, here.y - was.y), round = Math.abs(turned(here.yaw - was.yaw));
        if (by > (1.05 * FAST) / HZ) this.tell(`${id} jumps`, `${by.toFixed(3)} m`);
        if (round > (1.4 * TURN) / HZ) this.tell(`${id} spins`, `${round.toFixed(3)} rad`);
        isOn ||= by > 1e-4 || round > 1e-4;
      }
      for (const b of plant.bodies()) if (b.part === undefined && besideIt(here, b.x, b.y) <= NEAR) this.tell(`${id} touches ${b.id}`, memoryOf(plant, id).does);
      if (this.steps % 3 === 0) this.meets(id);
    }
    this.steps++;
    this.stands = isOn || !waits.length ? 0 : this.stands + 1 / HZ;
    this.longest = Math.max(this.longest, this.stands);
  }

  /** It and what it has on its forks against all there is, but for the pallet it is at. */
  private meets(id: string): void {
    const { plant } = this, m = memoryOf(plant, id), goods = [...plant.goods.values()], solid = (g: (typeof goods)[number]) => boxOf(g, plant.poseOf(g)) as Solid;
    const own = [...solidsNow(plant, id), ...plant.on(id).map((g) => ({ ...solid(g), part: g.id }))], tell = (s: Solid, what: string) => {
      for (const o of own) if (overlap(s, o) > TOUCH) this.tell(`${o.part} of ${id} in ${what}`, `${overlap(s, o).toFixed(3)} m, ${m.does}`);
    };
    for (const [other, { kind }] of plant.layout.items) {
      if (other === id || kind.id === 'pallet' || (kind.group === 'people' && kind.id !== 'truck')) continue;
      for (const s of solidsNow(plant, other)) if (!s.mark && s.part !== 'dock plate') tell(s, `${s.part} of ${other}`);
    }
    const here = placeOf(plant, id), { x, y } = here;
    for (const dock of ofKind(plant, 'dock')) {
      const p = into(plant.layout.items.get(dock)!.item.at, here);
      // Over the plate it only gets in line.
      if (p.x > 0 && p.x < 3 && Math.abs(p.y) < 1.2 && Math.abs(Math.sin(p.yaw)) > 0.15) this.tell(`${id} turns in the lorry`, m.does);
    }
    for (const g of plant.on(id)) { const p = plant.poseOf(g); if (Math.hypot(p.x - x, p.y - y) > ON) this.tell(`the load of ${id} isn’t on it`, m.does); }
    for (const g of goods) if (g.on !== id && g.on !== m.place && g.on !== m.in) tell(solid(g), `${g.what} on ${g.on}`);
  }
}
