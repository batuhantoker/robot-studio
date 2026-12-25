/** The robots that aren't in control: loaded, stood in their places, moved and removed as the scene says. */
import * as THREE from 'three';
import { solidBox } from '../../../cad/common/lowest';
import type { Viewport } from '../../../scene/viewport/viewport';
import type { MotionPlayer } from '../../modes/motion/player';
import { groundingOf } from '../../robots/body';
import type { RobotSession } from '../../robots/session';
import { raise } from '../../robots/stand';
import type { Store } from '../../state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '../../state/types';
import type { RobotLoader, Status } from '../loader';
import { SPACING, setBase, setEntry, standOf, switchTo } from '../scene';
import type { Crew } from './crew';
import { programOf } from './program';

export class Bystanders {
  /** Bystanders loading, or that couldn't be loaded, by placement, so a sync doesn't start them again. */
  private readonly loading = new Map<string, LibraryEntry>();
  /** Frame every robot once they all stand: after an add, and when a saved stage comes back. */
  private frameNext: boolean;
  /** Placements just added, until their robots have loaded and found room. */
  private readonly adding = new Set<string>();

  constructor(
    private readonly store: Store<StudioState>, private readonly viewport: Viewport, private readonly loader: RobotLoader, private readonly crew: Crew,
    private readonly extras: MotionPlayer['extras'], private readonly status: Status,
  ) {
    this.frameNext = store.state.scene.length > 1;
  }

  /** A robot is about to be added at `key`. */
  expect(key: string): void {
    this.frameNext = true;
    this.adding.add(key);
  }

  /** A robot has loaded; one just added finds room. */
  arrived(key: string): void {
    if (this.adding.has(key)) this.makeRoom(key);
  }

  /** A robot that couldn't be loaded waits until it is taken; one picked in the place of another leaves it to that one. */
  failed(key: string, entry: LibraryEntry, why: string): void {
    const { store } = this, there = this.loader.entry(key);
    if (!store.state.scene.some((r) => r.key === key)) return;
    this.loading.set(key, entry);
    if (there && there.id !== entry.id && store.state.library.some((e) => e.id === there.id)) setEntry(store, key, there.id);
    // The robot driven so far is still in the holder.
    if (store.state.activeKey === key) switchTo(store, this.viewport.activeKey);
    // The Build tab shows it, of the robot in control: another's reason has no place there.
    if (store.state.activeId === entry.id) store.set({ draftError: why });
    this.status(`${entry.title} could not be loaded: ${why}`, true);
  }

  /** `time` and `motion` carry on what the robot was just doing in control; one with no fields of its own holds `q`. */
  standBy(r: SceneRobot, s: RobotSession, time?: number, motion?: MotionPlayer, q = s.home): void {
    const parked = r.parked?.q.length === s.joints.length ? r.parked : null;
    raise(s, standOf(r));
    this.viewport.addBystander(r.key, s.assembly, groundingOf(s), r.base);
    this.crew.join(r.key, { session: s, program: parked && programOf(s, parked, motion, this.extras), q: parked?.q ?? q, focus: parked?.focus ?? s.defaultFocus }, time);
  }

  /** The usual spacing suits arms; a bigger robot stands clear of the others by its size, in steps of 50 mm. */
  private makeRoom(key: string): void {
    this.adding.delete(key);
    const { scene } = this.store.state, me = scene.find((r) => r.key === key);
    const reach = (k: string) => {
      const s = this.loader.get(k);
      return s ? solidBox(s.assembly.root).getBoundingSphere(new THREE.Sphere()).radius : 0;
    };
    if (!me) return;
    const y = Math.max(...scene.filter((r) => r !== me).map((r) => r.base.y + Math.max(SPACING, reach(r.key) + reach(key))));
    if (y > me.base.y) setBase(this.store, key, { ...me.base, y: Math.ceil(y * 20) / 20 });
  }

  /** Bring the robots that aren't driven in line with the scene: load, stand, move and remove them. */
  syncBystanders(): void {
    const s = this.store.state;
    const others = s.scene.filter((r) => r.key !== s.activeKey);
    for (const key of this.viewport.bystanderKeys()) {
      if (others.some((r) => r.key === key)) continue;
      this.viewport.removeBystander(key);
      this.crew.leave(key);
    }
    // The robot still in the holder goes when the next one swaps in.
    for (const key of this.loader.keys()) if (key !== this.viewport.activeKey && !s.scene.some((r) => r.key === key)) this.loader.remove(key);
    for (const key of this.loading.keys()) if (!s.scene.some((r) => r.key === key)) this.loading.delete(key);
    let moved = false;
    for (const r of others) {
      const entry = s.library.find((e) => e.id === r.entryId);
      if (!entry || r.key === this.viewport.activeKey) continue;
      if (!this.loader.has(r.key, entry)) {
        void this.loadBystander(r.key, entry);
        continue;
      }
      const session = this.loader.get(r.key)!;
      // An edited robot comes back as a new session, which takes over where the old one was.
      if (this.crew.session(r.key) === session) {
        raise(session, standOf(r));
        this.viewport.placeBystander(r.key, r.base);
      } else this.standBy(r, session, this.crew.leave(r.key)?.time);
      moved = true;
      this.arrived(r.key);
    }
    const active = s.scene.find((r) => r.key === s.activeKey), driven = active && this.loader.get(active.key);
    const here = this.viewport.placement;
    if (active && driven && this.viewport.activeKey === active.key && raise(driven, standOf(active))) this.viewport.restand();
    if (active && this.viewport.activeKey === active.key && (active.base.x !== here.x || active.base.y !== here.y || active.base.yaw !== here.yaw)) {
      this.viewport.setAnchor(active.base);
      moved = true;
    }
    if (moved) this.viewport.refitStage();
    this.frameWhenAllStand();
  }

  /** Frame every robot once all of them stand on the stage, after one was added or a saved stage came back. */
  private frameWhenAllStand(): void {
    if (!this.frameNext || !this.loader.current || this.viewport.bystanderKeys().length < this.store.state.scene.length - 1) return;
    this.frameNext = false;
    if (this.store.state.mode !== 'stage') this.viewport.frameAll();
  }

  private async loadBystander(key: string, entry: LibraryEntry): Promise<void> {
    if (this.loading.get(key) === entry) return;
    this.loading.set(key, entry);
    try {
      await this.loader.load(entry, this.status, key);
    } catch (e) {
      this.failed(key, entry, (e as Error).message);
      return;
    }
    if (this.loader.has(key, entry) && this.loading.get(key) === entry) this.loading.delete(key);
    this.syncBystanders();
  }
}
