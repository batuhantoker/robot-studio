/** The camera over a built stage: all of the place, one thing brought close, straight down as on a drawing, and back again. */
import type * as THREE from 'three';
import { turned } from '../../../core/site/frames';
import type { Spot } from '../../../core/site/types';
import type { Aim } from '../../site/aim';
import type { SiteView } from '../../site/view';
import type { Stage } from '../../stage/renderer';
import { type Company, Fits, type Side } from './fits';
import { Hands } from './hands';
import { LENS, type Look, alike, axes, boxIn, corners, eyeOf, sees } from './look';
import { Move } from './move';
import { Rig } from './rig';

/** The first look: from the side a robot is shown from, but higher, as a place is read from above. */
const FIRST = { turn: Math.atan2(-0.68, 0.62), lift: 0.6 };
/** One thing is looked at from at least so far up (rad), over what stands in front of it. */
const LIFTED = 0.28;
/** So much room is round what is brought close, in sizes of it, and round where the work is on a stage that opens. Seconds it takes to glide along to something out of view. */
const CLOSE = 1.5, ROUND = 1.7, GLIDE = 0.4;

export class SiteCamera {
  private readonly rig: Rig;
  private readonly fits: Fits;
  private readonly move: Move;
  private readonly hands: Hands;
  /** The look to go back to from straight above. */
  private below: Look | null = null;
  /** The look that brought something close, and the one before that. */
  private near: { to: () => Look; back: Look } | null = null;
  /** While the stage is worked on: whether it still is, and the camera and its target before that, in the scene's frame. */
  private work: { on: () => boolean; before: THREE.Vector3[] } | null = null;
  /** How the stage was seen when it was last worked on. */
  private kept: { look: Look; down: number | null; below: Look | null } | null = null;
  private readonly heard: ((above: boolean) => void)[] = [];

  /** `shown` says whether a built stage is what is drawn. */
  constructor(
    private readonly stage: Stage,
    private readonly site: Pick<SiteView, 'group' | 'solids' | 'boxes' | 'bounds' | 'look'>,
    aim: Aim,
    company: Company,
    private readonly shown: () => boolean,
  ) {
    this.rig = new Rig(stage, site, company.robots);
    this.fits = new Fits(this.rig, stage, site, company);
    this.move = new Move(this.rig);
    this.hands = new Hands(this.rig, aim, site.group, {
      canvas: stage.renderer.domElement, roots: () => [site.group, ...company.robots()], free: () => shown() && stage.controls.enabled, hold: () => this.move.hold(),
    });
  }

  get above(): boolean {
    return this.rig.down !== null;
  }

  /** The stage is what the user works on now. */
  get working(): boolean {
    return !!this.work;
  }

  /** Told whenever the view from above begins or ends. */
  onAbove(fn: (above: boolean) => void): void {
    this.heard.push(fn);
  }

  /** The stage is worked on for as long as `on` says so. It is seen as it was left, or all of it the first time. */
  enter(on: () => boolean): void {
    this.work ??= { on, before: this.rig.placed };
    const { kept } = this, still = kept && this.rig.range().expandByScalar(1).containsPoint(kept.look.target);
    if (still) this.lay(kept.down, kept.below);
    this.move.go(still ? () => kept.look : this.fits.whole(FIRST));
  }

  /** All of the place, and the second time back to where the camera was. */
  whole(): void {
    this.visit(this.fits.whole(this.move.goal));
  }

  /** The same for some of what stands there, in the stage's frame. */
  close(box: THREE.Box3): void {
    this.visit(this.about(box, CLOSE));
  }

  /** All of the place, or some of it with what is round that, however often it is asked for. */
  all(box?: THREE.Box3, from: Side & { room?: number } = this.move.goal): void {
    this.near = null;
    this.move.go(box ? this.about(box, from.room ?? ROUND, from) : this.fits.whole(from));
  }

  private about(box: THREE.Box3, room: number, { turn, lift }: Side = this.move.goal): () => Look {
    const points = corners(box);
    return () => this.fits.look(points, { turn, lift: Math.max(lift, LIFTED) }, room);
  }

  /** Glide along to something that is out of view. */
  show(box: THREE.Box3): void {
    const now = this.move.goal, points = corners(box);
    if (sees(now, points, this.fits.frame)) return;
    const { target, size } = this.fits.look(points, now, 1.2);
    this.move.go(() => ({ ...now, target, size: Math.max(now.size, size) }), GLIDE);
  }

  /** Straight down on about as much of the floor as was in view, or back to where the camera was. */
  lookDown(on = !this.above): void {
    if (on === this.above) return;
    const now = this.move.goal, { below } = this;
    if (!on) {
      this.lay(null);
      return this.move.go(() => below!);
    }
    const { turn, size: most } = this.fits.above(), size = now.size / Math.max(Math.sin(now.lift), 0.3);
    this.lay(turn, now);
    this.move.go(size < 0.7 * most ? () => ({ ...now, size }) : this.fits.whole(now));
  }

  /** Half the height of what is seen (m), for steps of a size that suits it. */
  get size(): number {
    return this.rig.look().size;
  }

  /** Along the floor by so many metres, to the right of the picture and up in it. */
  shift(right: number, up: number): void {
    this.move.hold();
    this.rig.shift(right, up);
  }

  /** The spot on the floor that the view is about, and the quarter turn that looks to the right of the picture. */
  middle(): Spot {
    const now = this.move.goal, eye = eyeOf(now), back = axes(now)[2], far = eye.z / back.z;
    const { x, y } = far > 0 && far < 2 * eye.distanceTo(now.target) ? eye.addScaledVector(back, -far) : now.target;
    return { x, y, yaw: turned((Math.round(now.turn / (Math.PI / 2)) + 1) * (Math.PI / 2)) };
  }

  /** Somebody frames something. While the stage is worked on, that is kept for later, and `box`, in the scene's frame, only comes into view. */
  aside(frame: () => void, box?: THREE.Box3): void {
    this.settle();
    if (!this.work) return frame();
    const now = this.rig.look();
    this.rig.place({ ...now, lens: LENS });
    frame();
    this.work.before = this.rig.placed;
    this.rig.place(now);
    if (box) this.show(boxIn(this.site.group, box));
  }

  /** Somebody keeps the view, or takes the camera: they find it at the end of its way. */
  settle(): void {
    if (this.work && !this.work.on()) this.leave();
    if (!this.work) this.move.finish();
  }

  /** Once a frame, before the controls have their turn. */
  step(dt: number): void {
    if (!this.shown()) return this.end();
    if (this.work && !this.work.on()) this.leave();
    if (this.stage.controls.enabled && !this.move.step(dt)) {
      this.hands.step(dt);
      this.rig.put(this.rig.look());
    }
    this.rig.take();
  }

  /** Once the camera is where the frame is seen from. */
  look(): void {
    if (!this.shown()) return;
    this.site.look(this.stage.camera.position);
    this.rig.planes();
  }

  private visit(to: () => Look): void {
    const now = this.move.goal, { near } = this, back = near && alike(near.to(), now) ? near.back : null;
    const there = back && alike(to(), now);
    this.near = there ? null : { to, back: back ?? now };
    this.move.go(there ? () => back : to);
  }

  private leave(): void {
    const back = this.rig.look(this.work!.before, LENS);
    this.kept = { look: this.move.goal, down: this.rig.down, below: this.below };
    this.work = null;
    this.lay(null);
    this.move.go(() => back);
  }

  /** Something else is drawn from now on. */
  private end(): void {
    if (this.work) this.leave();
    this.move.finish();
    this.rig.release();
  }

  private lay(down: number | null, below: Look | null = null): void {
    const was = this.above;
    this.rig.down = down;
    this.below = below;
    this.near = null;
    if (was !== this.above) this.heard.forEach((fn) => fn(this.above));
  }
}
