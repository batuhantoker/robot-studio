/** The robots that have a job on the stage that is built: each gets to work once it has loaded, and is drawn where that has it. */
import type { Transform } from '../../../core/math/linear/transform';
import { Finisher } from '../../../core/site/robots/cover/finisher';
import { Sprayer } from '../../../core/site/robots/line/seams/sprayer';
import { Welder } from '../../../core/site/robots/line/seams/welder';
import type { RobotSession } from '../../robots/session';
import type { Mode, RobotBase } from '../../state/types';
import type { Studio } from '../../studio/studio';
import { viewCell } from '../place';
import { Gun } from './gun';
import { type Hand, handOf } from './hand';
import { Running } from './running';
import { wearsBy } from './wears';

interface AtWork {
  session: RobotSession;
  /** Null for one that can't work. */
  hand: Hand | null;
  tool: Running | Gun | null;
  at: Transform;
  /** It is dragged about, and not where the stage has it. */
  up?: boolean;
  /** The arm as it was last asked for, and the whole robot with it like that. */
  arm: readonly number[] | null;
  q: number[];
}

/** Modes that have a thing of their own for its hand. */
const EMPTY: readonly Mode[] = ['task', 'physics'];

/** So far apart is another place, and one where nobody carries it but puts it at once (m, rad). */
const NEAR = 1e-6, LEVEL = 2e-3, FAR = 0.1, TURNED = 0.2;

const yawOf = ({ R }: Transform): number => Math.atan2(R[3], R[0]);
const isAt = ({ p: [x, y], ...at }: Transform, base: RobotBase): boolean =>
  Math.hypot(x - base.x, y - base.y) < NEAR && Math.abs(Math.sin((yawOf({ p: [x, y, 0], ...at }) - base.yaw) / 2)) < NEAR;
const isFar = (a: Transform, b: Transform): boolean => Math.hypot(...a.p.map((v, i) => v - b.p[i])) > FAR || Math.abs(Math.sin((yawOf(a) - yawOf(b)) / 2)) > TURNED / 2;
const alike = (a: Transform, b: Transform): boolean => isAt(a, { x: b.p[0], y: b.p[1], yaw: yawOf(b) }) && Math.abs(a.p[2] - b.p[2]) < LEVEL;

export class Shift {
  private readonly there = new Map<string, AtWork>();
  /** Those that have been seen standing there without a job: whoever else gets to work has only just come. */
  private readonly stood = new WeakSet<RobotSession>();
  /** The time of the stage when it was last drawn (s). */
  private time = 0;
  /** The robot whose place the camera was last set for, and the stage it was on. */
  private seen: { session: RobotSession; on: string } | null = null;

  constructor(private readonly studio: Studio) {
    const { store, site: { plant: { team } } } = studio;
    team.wears = (key) => {
      const { site: { robots }, library } = store.state, { entry, set } = robots?.find((r) => r.key === key) ?? {};
      return wearsBy(library.find((e) => e.id === entry), set);
    };
  }

  /** Before anything moves: whoever has come gets to work, who has gone stops, and one that is steered by hand is led by it. */
  begins(): void {
    const { store: { state }, site, site: { plant: { team } }, viewport, crew, session } = this.studio;
    // Or one that has only just been put there would keep clear of where it stood before.
    site.findsRobots();
    for (const key of this.there.keys()) if (!state.scene.some((r) => r.key === key)) this.ends(key);
    for (const { key, base } of state.scene) {
      const active = key === state.activeKey, robot = active ? session : crew.session(key), at = viewport.placeOf(key), was = this.there.get(key);
      if (!robot || !at || !team.jobOf(key)) {
        if (was) this.ends(key);
        if (robot) this.stood.add(robot);
      } else if (was?.session !== robot || (was.hand && !team.has(key))) {
        if (was) this.ends(key);
        this.comes(key, robot, at, active ? state.q : robot.home);
      } else if (was.hand && (was.up || !alike(was.at, at))) {
        const isPut = !was.up && isFar(was.at, at);
        Object.assign(was, { at, arm: null, up: !isAt(at, base) });
        was.hand.arm.base = at;
        if (was.up) team.worker(key)!.lifted();
        else team.seat(key, was.hand.arm, undefined, isPut);
      }
    }
    this.leads();
    team.appear();
  }

  /** The robot in control does its job in every mode, until somebody steers it by hand. Where another setting is shown it has none. */
  private leads(): void {
    const { store, bus: { latest }, session, viewport: { site: { visible } }, site: { plant: { team } } } = this.studio, { activeKey, duty, mode, q, site: { name: on } } = store.state;
    for (const [key, { hand }] of this.there) {
      const isLed = key === activeKey && (duty === 'off' || !visible);
      if (isLed && (!visible || EMPTY.includes(mode))) team.empties(key);
      if (hand) team.leads(key, isLed ? hand.own(latest?.session === session ? latest!.q : q) : null);
    }
    if (!session) return;
    const hand = visible ? this.there.get(activeKey)?.hand : null;
    store.set({ duty: hand ? duty ?? 'on' : undefined });
    if (!hand || (this.seen?.session === session && this.seen.on === on)) return;
    // For when the stage is left. In another mode the view is the user's, once there is one.
    if (mode === 'stage' || !this.seen) viewCell(this.studio, hand.arm);
    this.seen = { session, on };
  }

  /** Where a robot is in so many seconds of the stage; null when it isn't at work. */
  at(key: string, ahead: number): number[] | null {
    const on = this.there.get(key), worker = on?.hand && this.studio.site.plant.team.worker(key);
    if (!on?.hand || !worker || worker.isLed) return null;
    const arm = ahead > 0 && this.studio.viewport.site.visible ? worker.ahead(ahead) : worker.q;
    if (arm !== on.arm) Object.assign(on, { arm, q: on.hand.whole(arm) });
    return on.q;
  }

  /** Once the stage has gone on: their jaws are as far open as their work has them, and tools run that do something to a part. */
  draws(): void {
    const { site: { plant: { team, time } }, viewport: { site: { shelf } } } = this.studio, dt = Math.max(0, time - this.time);
    this.time = time;
    for (const [key, { hand, tool, arm }] of this.there) {
      const worker = team.worker(key);
      if (tool instanceof Gun) {
        if (worker instanceof Welder && !worker.isLed) tool.goesOn(time, worker);
        else tool.stops();
      } else if (worker instanceof Finisher || worker instanceof Sprayer) tool?.goesOn(dt, worker, arm ?? worker.q);
      // Steered by hand its jaws are the mode's, but for what they hold.
      else if (!worker?.isLed || (worker.held && !shelf.lends(worker.held.good))) hand?.opens(worker?.gap, worker?.cups);
    }
  }

  private comes(key: string, session: RobotSession, at: Transform, q: number[]): void {
    const { site: { plant: { team } }, viewport: { site: { seeThrough } } } = this.studio, hand = handOf(session, at), fit = typeof hand !== 'string', Tool = !fit ? null : hand.arm.covers ? Running : hand.arm.welds ? Gun : null;
    this.there.set(key, { session, hand: fit ? hand : null, tool: fit && Tool ? new Tool(hand, seeThrough) : null, at, arm: null, q });
    if (fit) team.seat(key, hand.arm, hand.own(q), !this.stood.has(session));
    else team.dismiss(key, hand);
  }

  /** It stays as it is, with nothing in its hand. */
  private ends(key: string): void {
    const { store, session, site: { plant: { team } } } = this.studio, on = this.there.get(key)!, q = on.hand && this.at(key, 0);
    this.there.delete(key);
    team.dismiss(key);
    on.hand?.opens();
    on.tool?.stops();
    if (q && key === store.state.activeKey && session === on.session) store.set({ q: [...q] });
  }
}
