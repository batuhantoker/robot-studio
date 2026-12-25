/** Runs a site and writes down what must never happen to people and to what they carry, besides what must never happen to goods. */
import { out, turned } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { solidsOn } from '@/core/site/layout';
import { boxRound } from '@/core/site/people/hands/lean';
import { ARMS } from '@/core/site/people/hands/reach';
import { PERSON } from '@/core/site/people/person';
import type { WalkerMemory } from '@/core/site/people/walk/walker';
import { fromSolid } from '@/core/site/people/ways/floor';
import type { Plant } from '@/core/site/run/plant';
import { overlap, topOf } from '@/core/site/solids';
import type { Spot } from '@/core/site/types';
import { Watch } from '../../../support/site/watch';

/** The fastest somebody goes (m/s) and turns (rad/s). */
const FAST = { by: 1.9, turn: 3.4 };
/** The nearest the middle of a body comes to a thing (m), and how deep what only touches may seem to be. */
const NEAR = 0.235, TOUCH = 0.002;
/** For so long nobody tries to get on from the same place, and it only counts as something they wait for once they have said so for this long (s). */
const TRIES = 20, SAYS = 3;

interface Thing {
  id: string;
  solids: readonly Solid[];
}

interface Seen {
  id: string;
  m: WalkerMemory;
  at: Spot;
}

export const memoryOf = (plant: Plant, id: string): WalkerMemory => plant.memory(id) as WalkerMemory;

export class PeopleWatch {
  readonly wrong: Map<string, string>;
  /** The longest anybody stood who wanted to go on (s), and how far all of them went (m). */
  longest = 0;
  walked = 0;
  /** The least air between two people, and between somebody and a robot (m). */
  nearest = Infinity;
  toRobot = Infinity;
  private readonly goods: Watch;
  private last = new Map<string, Spot>();
  private readonly stood = new Map<string, number>();
  /** Where they have been trying to get on, for how long, and for how long now they have had a reason to stay (s). */
  private readonly tries = new Map<string, { x: number; y: number; long: number; rests: number }>();
  /** What stood in something else as it was put there by hand, or as they took it. */
  private readonly put = new Set<string>();
  private readonly held = new Map<string, string | undefined>();

  constructor(private readonly plant: Plant) {
    this.goods = new Watch(plant);
    this.wrong = this.goods.wrong;
    this.look(0);
  }

  /** On by so many seconds, with a look after every frame, and `before` done before each. */
  run(seconds: number, before = (): void => {}): this {
    for (let i = 0; i < Math.round(seconds * 30); i++) {
      before();
      this.goods.run(1 / 30);
      this.look(1 / 30);
    }
    return this;
  }

  /** After a change made by hand, anyone may be anywhere. */
  changed(): this {
    this.goods.changed();
    this.last = new Map();
    this.look(0);
    return this;
  }

  private tell(what: string, more: string): void {
    if (!this.wrong.has(what)) this.wrong.set(what, `${more}, at ${this.plant.time.toFixed(2)} s`);
  }

  /** Whether one thing has come into another by itself, and wasn't put there. */
  private comesIn(key: string, isIn: boolean, isFirst: boolean): boolean {
    if (!isIn) this.put.delete(key);
    else if (isFirst) this.put.add(key);
    return isIn && !this.put.has(key);
  }

  private look(dt: number): void {
    const { plant } = this, items = [...plant.layout.items.values()];
    const folk = items.filter((p) => p.kind.group === 'people').map(({ item: { id, at } }): Seen => ({ id, m: memoryOf(plant, id), at: out(at, memoryOf(plant, id).at) }));
    const things = items.filter((p) => p.kind.group !== 'people').map((p): Thing => ({ id: p.item.id, solids: (p.solids.some((s) => s.moves) ? solidsOn(p, plant.memory(p.item.id)) : p.solids).filter((s) => !s.mark) }));
    folk.forEach((a, i) => {
      for (const b of folk.slice(0, i)) this.nearest = Math.min(this.nearest, this.airTo(a, { ...b.at, id: b.id, r: PERSON.r }));
      for (const r of plant.robots) this.toRobot = Math.min(this.toRobot, this.airTo(a, r));
      for (const { id, solids } of things) {
        const met = solids.find((s) => s.at.z < 1.9 && topOf(s) > 0.05 && fromSolid(s, a.at.x, a.at.y) < NEAR);
        if (this.comesIn(`${a.id} in ${id}`, !!met, !this.last.has(a.id))) this.tell('somebody walks into a thing', `${a.id} into ${id}, ${met!.part}`);
      }
      const far = a.m.hands ? Math.hypot(a.m.hands[0], a.m.hands[1]) : 0;
      if (far > ARMS + 0.02) this.tell('arms get longer than they are', `${a.id} ${a.m.deed?.does} ${a.m.deed?.step} ${far.toFixed(2)} m`);
      this.moves(a, dt);
      this.getsOn(a, dt);
      this.carries(a, folk, things);
    });
    this.last = new Map(folk.map(({ id, at }) => [id, at]));
  }

  private airTo({ id, at }: Seen, o: { id: string; x: number; y: number; r: number }): number {
    const air = Math.hypot(at.x - o.x, at.y - o.y) - PERSON.r - o.r;
    if (this.comesIn([id, o.id].sort().join(' and '), air < -1e-6, !this.last.has(id))) this.tell('two stand in each other', `${id} and ${o.id}`);
    return air;
  }

  private moves({ id, m, at }: Seen, dt: number): void {
    const was = this.last.get(id);
    if (!was) return;
    const by = Math.hypot(at.x - was.x, at.y - was.y), turn = Math.abs(turned(at.yaw - was.yaw)), stood = by < 0.002 && m.walk ? (this.stood.get(id) ?? 0) + dt : 0;
    if (by > FAST.by * dt) this.tell('somebody jumps', `${id} by ${by.toFixed(3)} m`);
    if (turn > FAST.turn * dt) this.tell('somebody spins', `${id} by ${turn.toFixed(3)} rad`);
    this.walked += by;
    this.stood.set(id, stood);
    this.longest = Math.max(this.longest, stood);
  }

  /** Whoever wants to go somewhere, or to set something down, gets on with it or says what keeps them. */
  private getsOn({ id, m, at }: Seen, dt: number): void {
    const was = this.tries.get(id), { state, text } = this.plant.says(id)!, rests = state !== 'works' || !(m.walk || m.load || m.deed) ? (was?.rests ?? 0) + dt : 0;
    if (!was || rests > SAYS || Math.hypot(at.x - was.x, at.y - was.y) > 0.3 || m.deed?.step === 'grips' || m.deed?.step === 'opens' || this.last.size === 0) return void this.tries.set(id, { x: at.x, y: at.y, long: 0, rests });
    [was.rests, was.long] = [rests, was.long + dt];
    if (was.long > TRIES) this.tell('somebody tries for ever', `${id} at ${at.x.toFixed(2)}, ${at.y.toFixed(2)}: ${text}`);
  }

  /** What they hold lies between their hands, and in nothing and nobody. */
  private carries({ id, m, at }: Seen, folk: readonly Seen[], things: readonly Thing[]): void {
    const good = this.plant.on(id)[0], isFirst = !this.last.has(id) || this.held.get(id) !== good?.id;
    this.held.set(id, good?.id);
    if (!good) return;
    const round = boxRound(good.size, this.plant.poseOf(good)), box: Solid = { part: 'load', shape: 'box', ...round }, high = round.at.z + round.size[2] / 2;
    const [x, y, z] = m.hands ?? [NaN, NaN, NaN], hands = out(at, { x, y, yaw: 0 }), slack = m.load?.grip.some((g) => g > 0) ? 0.03 : 0.005;
    if (!(Math.hypot(hands.x - round.at.x, hands.y - round.at.y) < slack && Math.abs(z - high) < Math.max(round.size[2] / 2, 0.05) + 0.001)) this.tell('a good isn’t between the hands', `${id}, ${good.id}`);
    for (const { id: on, solids } of things) {
      const met = solids.find((s) => overlap(s, box) > TOUCH);
      if (this.comesIn(`${good.id} in ${on}`, !!met, isFirst)) this.tell('a carried good is in a thing', `${good.id} of ${id} in ${on}, ${met!.part}`);
    }
    for (const o of folk) if (this.comesIn(`${good.id} in ${o.id}`, PERSON.r - fromSolid(box, o.at.x, o.at.y) > TOUCH, isFirst)) this.tell('a carried good is in somebody', `${good.id} of ${id} in ${o.id}`);
  }
}
