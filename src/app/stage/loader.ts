/** Loads library entries into sessions, one per stage placement; a newer load for a placement replaces the older. */
import { LIMITS } from '../../core/site/saved';
import type { Catalog } from '../library/catalog';
import { sessionFromEntry } from '../robots/load/from-entry';
import type { RobotSession } from '../robots/session';
import type { LibraryEntry } from '../state/types';

export const MAX_ROBOTS = LIMITS.robots;
// MuJoCo's heap stops at 2 GB. Robots are compiled in heaps of their own, but Physics and the look out for each other need room too.
const HELD_BUDGET = 1200e6;

/** Rough MuJoCo heap a session holds: its model, its MjData and the collision checker's own copy. */
export function heldBytes(s: RobotSession): number {
  const { model, data } = s.handle;
  return model.nbuffer + 2 * (data.nbuffer + data.narena);
}

/** Says over the stage what is loading, until it is null, or what has `failed`. */
export type Status = (text: string | null, failed?: boolean) => void;

interface Opening {
  entry: LibraryEntry;
  session: Promise<RobotSession>;
  onStatus: Status;
  /** Not once the placement has gone another way: it is freed on arrival then, unless it is asked for again. */
  wanted: boolean;
}

export class RobotLoader {
  /** The placement the studio drives. */
  activeKey = 'main';
  private readonly sessions = new Map<string, RobotSession>();
  private readonly entries = new Map<string, LibraryEntry>();
  private readonly tokens = new Map<string, number>();
  private readonly opening = new Map<string, Opening>();

  constructor(private readonly catalog: () => Catalog | null) {}

  get current(): RobotSession | null {
    return this.sessions.get(this.activeKey) ?? null;
  }

  get(key: string): RobotSession | null {
    return this.sessions.get(key) ?? null;
  }

  /** The entry the placement's robot was loaded from, which isn't the one it names while another loads. */
  entry(key: string): LibraryEntry | null {
    return this.entries.get(key) ?? null;
  }

  /** Whether the placement already holds this entry; an edited robot is a new entry object, so it loads again. */
  has(key: string, entry: LibraryEntry): boolean {
    return this.sessions.has(key) && this.entries.get(key) === entry;
  }

  keys(): string[] {
    return [...this.sessions.keys()];
  }

  /** Why no further robot fits on the stage, or null when one does. */
  roomForAnother(): string | null {
    if (this.sessions.size >= MAX_ROBOTS) return `The stage holds up to ${MAX_ROBOTS} robots.`;
    let held = 0;
    for (const s of this.sessions.values()) held += heldBytes(s);
    return held > HELD_BUDGET ? 'Not enough memory for another robot; remove one first.' : null;
  }

  /** Whether a robot is on its way to the placement. */
  opens(key: string): boolean {
    return !!this.opening.get(key)?.wanted;
  }

  /** Whether any robot is on its way. */
  get isOpening(): boolean {
    return [...this.opening.values()].some((o) => o.wanted);
  }

  /** Only the newest request for a placement gets the robot, or hears that it failed; the others get null. */
  async load(entry: LibraryEntry, onStatus: Status, key = this.activeKey): Promise<RobotSession | null> {
    const token = this.bump(key), newest = () => token === this.tokens.get(key);
    const session = await this.opened(entry, onStatus, key).catch((e) => {
      if (newest()) throw e;
    });
    if (!session || !newest()) return null;
    this.retire(this.sessions.get(key));
    this.sessions.set(key, session);
    this.entries.set(key, entry);
    return session;
  }

  /** The placement keeps the robot it has; one still on its way isn't wanted any more. */
  cancel(key: string): void {
    this.bump(key);
    const now = this.opening.get(key);
    if (!now?.wanted) return;
    now.wanted = false;
    this.hush(now);
  }

  /** Drop a placement, and any load still in flight for it. */
  remove(key: string): void {
    this.cancel(key);
    this.retire(this.sessions.get(key));
    this.sessions.delete(key);
    this.entries.delete(key);
  }

  /** A robot asked for again while it opens isn't opened twice. */
  private opened(entry: LibraryEntry, onStatus: Status, key: string): Promise<RobotSession> {
    const now = this.opening.get(key);
    if (now) now.wanted = now.entry === entry;
    if (now?.wanted) return now.session;
    const mine = { entry, onStatus, wanted: true } as Opening;
    mine.session = sessionFromEntry(entry, this.catalog(), (text) => mine.wanted && onStatus(text)).finally(() => {
      if (this.opening.get(key) === mine) this.opening.delete(key);
      if (mine.wanted) this.hush(mine);
    }).then((s) => {
      if (!mine.wanted) s.dispose();
      return s;
    }, (e) => {
      // Its other files still arrive, and would go on being counted over the stage.
      mine.wanted = false;
      throw e;
    });
    this.opening.set(key, mine);
    return mine.session;
  }

  /** What is said over the stage goes with the last robot still wanted. */
  private hush({ onStatus }: Opening): void {
    if (!this.isOpening) onStatus(null);
  }

  private bump(key: string): number {
    const token = (this.tokens.get(key) ?? 0) + 1;
    this.tokens.set(key, token);
    return token;
  }

  private retire(session: RobotSession | undefined): void {
    // Panels may still hold the old snapshot for a frame; free its WASM objects afterwards.
    if (session) setTimeout(() => session.dispose(), 250);
  }
}
