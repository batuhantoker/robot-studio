/** Contact between the robots on the stage, as they are drawn. */
import { bodyShapes } from '../../cad/assembly/drawn';
import type { Assembly } from '../../cad/assembly/types';
import type { Contact } from '../../core/collision/hull';
import type { BodyShape } from '../../core/collision/shape';
import { type Transform, compose } from '../../core/math/linear/transform';
import { TeamChecker } from '../../physics/collision/team';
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

/** `at` is its own frame on the stage. */
export type Placed = Stand & { at: Transform };

/** Two robots that touch, by key. */
export interface Meeting {
  a: string;
  b: string;
  contact: Contact;
}

/** Worked out the first time a robot shares the stage. */
const known = new WeakMap<Assembly, BodyShape[]>();

function shapesOf({ assembly }: RobotSession): BodyShape[] {
  const shapes = known.get(assembly) ?? bodyShapes(assembly.drawn ?? [], moduleLabel(assembly));
  known.set(assembly, shapes);
  return shapes;
}

export class StageCheck {
  private team: TeamChecker | null = null;
  private robots: RobotSession[] = [];

  /** `placeOf` is where a robot stands as drawn; null when it isn't on the stage. `failed` hears when the check gives up, and when it is back. */
  constructor(private readonly placeOf: (key: string) => Transform | null, private readonly failed: (failed: boolean) => void = () => {}) {}

  placed(stands: Stand[]): Placed[] {
    return stands.flatMap((r) => {
      const at = this.placeOf(r.key);
      return at ? [{ ...r, at: r.body ? compose(at, r.body) : at }] : [];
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
      keys[i] = r.key;
      team.place(i, r.q, r.at);
    }
    try {
      return team.touching().map(({ a, b, contact }) => ({ a: keys[a], b: keys[b], contact }));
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

  /** The model is built again only when robots come or go. */
  private fit(sessions: RobotSession[]): void {
    if (sessions.length === this.robots.length && sessions.every((s) => this.robots.includes(s))) return;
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
    this.team = null;
    this.failed(true);
  }
}
