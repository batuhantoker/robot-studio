/** Contact between the robots on the stage, as they are drawn. */
import { bodyShapes } from '../../cad/assembly/drawn';
import type { Assembly } from '../../cad/assembly/types';
import type { Contact } from '../../core/collision/hull';
import type { BodyShape } from '../../core/collision/shape';
import { type Transform, compose } from '../../core/math/linear/transform';
import { TeamChecker } from '../../physics/collision/team';
import { groundingOf } from '../robots/body';
import { moduleLabel } from '../robots/contact';
import type { RobotSession } from '../robots/session';

/** A robot at one moment. */
export interface Stand {
  key: string;
  session: RobotSession;
  q: number[];
  /** Its frame on its placement, where a clip carries the body. */
  body: Transform | null;
  /** Follows a path or a motion, so what it touches by itself counts too. */
  running: boolean;
  /** MuJoCo moves it, and nothing can hold it back. */
  simulated?: boolean;
}

/** `at` is its own frame on the stage, `jaws` where the parts are that move without a joint. */
export type Placed = Stand & { at: Transform; jaws?: number[] };

/** Two robots that touch, by key, and the air between them (m), as `Touch` has it. */
export interface Meeting {
  a: string;
  b: string;
  contact: Contact;
  dist: number;
}

/** Worked out the first time a robot shares the stage. */
const known = new WeakMap<Assembly, BodyShape[]>();

export function shapesOf({ assembly }: RobotSession): BodyShape[] {
  const shapes = known.get(assembly) ?? bodyShapes(assembly.drawn, moduleLabel(assembly));
  known.set(assembly, shapes);
  return shapes;
}

const jaws = new WeakMap<Assembly, (() => Transform)[]>();

function jawsOf({ assembly }: RobotSession): number[] {
  const own = jaws.get(assembly) ?? [...new Set(assembly.drawn.flatMap((d) => d.on ?? []))];
  jaws.set(assembly, own);
  return own.map((at) => at()).flatMap(({ p, R }) => [...p, ...R]);
}

export class StageCheck {
  private team: TeamChecker | null = null;
  private robots: RobotSession[] = [];

  /** `placeOf` is where a robot stands as drawn; null when it isn't on the stage. `failed` hears when the check gives up, and when it is back. `isComing` says whether more robots are on their way. */
  constructor(private readonly placeOf: (key: string) => Transform | null, private readonly failed: (failed: boolean) => void = () => {}, private readonly isComing: () => boolean = () => false) {}

  placed(stands: Stand[]): Placed[] {
    return stands.flatMap((r) => {
      const at = this.placeOf(r.key);
      return at ? [{ ...r, at: r.body ? compose(at, r.body) : at, jaws: jawsOf(r.session) }] : [];
    });
  }

  meetings(stage: Placed[]): Meeting[] {
    const solid = stage.filter((r) => r.session.collision);
    if (solid.length < 2) {
      // An empty stage is a flight: the robots come back to it.
      if (stage.length) this.dispose();
      return [];
    }
    this.fit(solid.map((r) => r.session));
    const { team } = this;
    if (!team) return [];
    const keys: string[] = [];
    for (const r of solid) {
      const i = this.robots.indexOf(r.session);
      if (i < 0) continue;
      keys[i] = r.key;
      // As drawn, the height of a robot on its feet is still that of the frame before.
      team.place(i, r.q, r.at, !r.body && groundingOf(r.session) === 'settle');
    }
    try {
      return team.touching().map((t) => ({ ...t, a: keys[t.a], b: keys[t.b] }));
    } catch (e) {
      this.fail(e);
      return [];
    }
  }

  dispose(): void {
    this.team?.dispose();
    this.team = null;
    this.robots = [];
    this.failed(false);
  }

  /** The model is built again only when robots come or go: when several come, once for all of them, and those that were there are looked after meanwhile. */
  private fit(sessions: RobotSession[]): void {
    const isThere = this.robots.every((s) => sessions.includes(s));
    if (isThere && (sessions.length === this.robots.length || this.isComing())) return;
    this.dispose();
    this.robots = sessions;
    try {
      this.team = new TeamChecker(sessions.map((s) => ({ checker: s.collision!, shapes: shapesOf(s) })));
    } catch (e) {
      this.fail(e);
    }
  }

  /** The stage goes on without the check until its robots change. */
  private fail(e: unknown): void {
    console.error('contact between the robots on the stage', e);
    this.team?.dispose();
    this.team = null;
    this.failed(true);
  }
}
