/** The robots that have a job on the stage that is built: each gets to work once it has loaded, and is drawn where that has it. */
import type { Transform } from '../../../core/math/linear/transform';
import { Finisher } from '../../../core/site/robots/cover/finisher';
import type { RobotSession } from '../../robots/session';
import { fittedTool } from '../../robots/tools/fitted';
import type { RobotBase } from '../../state/types';
import type { Studio } from '../../studio/studio';
import { type Hand, handOf } from './hand';
import { Running } from './running';
import { wearsBy } from './wears';

interface AtWork {
  session: RobotSession;
  /** Null for one that can't work. */
  hand: Hand | null;
  tool: Running | null;
  at: Transform;
  /** It is dragged about, and not where the stage has it. */
  up?: boolean;
  /** The arm as it was last asked for, and the whole robot with it like that. */
  arm: readonly number[] | null;
  q: number[];
}

/** So far apart is another place (m, rad). */
const NEAR = 1e-6, LEVEL = 2e-3;

const yawOf = ({ R }: Transform): number => Math.atan2(R[3], R[0]);
const isAt = ({ p: [x, y], ...at }: Transform, base: RobotBase): boolean =>
  Math.hypot(x - base.x, y - base.y) < NEAR && Math.abs(Math.sin((yawOf({ p: [x, y, 0], ...at }) - base.yaw) / 2)) < NEAR;
const alike = (a: Transform, b: Transform): boolean => isAt(a, { x: b.p[0], y: b.p[1], yaw: yawOf(b) }) && Math.abs(a.p[2] - b.p[2]) < LEVEL;

export class Shift {
  private readonly there = new Map<string, AtWork>();
  /** The time of the stage when it was last drawn (s). */
  private time = 0;

  constructor(private readonly studio: Studio) {
    const { store, site: { plant: { team } } } = studio;
    team.wears = (key) => {
      const { site: { robots }, library } = store.state, entry = robots?.find((r) => r.key === key)?.entry;
      return wearsBy(library.find((e) => e.id === entry), fittedTool);
    };
  }

  /** Before anything moves: whoever has come gets to work, and who has gone, or is steered by hand, stops. */
  begins(): void {
    const { store: { state }, site: { plant: { team } }, viewport, crew, session } = this.studio;
    for (const key of this.there.keys()) if (!state.scene.some((r) => r.key === key)) this.ends(key);
    for (const { key, base } of state.scene) {
      const active = key === state.activeKey, robot = active ? session : crew.session(key), at = viewport.placeOf(key), was = this.there.get(key);
      if (!robot || !at || !team.jobOf(key) || (active && state.mode !== 'stage')) {
        if (was) this.ends(key);
      } else if (was?.session !== robot || (was.hand && !team.worker(key))) {
        if (was) this.ends(key);
        this.comes(key, robot, at, active ? state.q : robot.home);
      } else if (was.hand && (was.up || !alike(was.at, at))) {
        Object.assign(was, { at, arm: null, up: !isAt(at, base) });
        was.hand.arm.base = at;
        if (was.up) team.worker(key)!.lifted();
        else team.seat(key, was.hand.arm);
      }
    }
  }

  /** Where a robot is in so many seconds of the stage; null when it isn't at work. */
  at(key: string, ahead: number): number[] | null {
    const on = this.there.get(key), worker = on?.hand && this.studio.site.plant.team.worker(key);
    if (!on?.hand || !worker) return null;
    const arm = ahead > 0 && this.studio.viewport.site.visible ? worker.ahead(ahead) : worker.q;
    if (arm !== on.arm) Object.assign(on, { arm, q: on.hand.whole(arm) });
    return on.q;
  }

  /** Once the stage has gone on: their jaws are as far open as their work has them, and tools run that go over a part. */
  draws(): void {
    const { plant: { team, time } } = this.studio.site, dt = Math.max(0, time - this.time);
    this.time = time;
    for (const [key, { hand, tool, arm }] of this.there) {
      const worker = team.worker(key);
      if (worker instanceof Finisher) tool?.goesOn(dt, worker, arm ?? worker.q);
      else hand?.opens(worker?.gap);
    }
  }

  private comes(key: string, session: RobotSession, at: Transform, q: number[]): void {
    const { team } = this.studio.site.plant, hand = handOf(session, at), fit = typeof hand !== 'string';
    this.there.set(key, { session, hand: fit ? hand : null, tool: fit && hand.arm.covers ? new Running(hand, this.studio.viewport.site.seeThrough) : null, at, arm: null, q });
    if (fit) team.seat(key, hand.arm, hand.own(q));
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
