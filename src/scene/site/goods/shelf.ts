/** The goods of the built stage as loose parts: hands and grippers take the very thing that is drawn, and lay it back into the stage. */
import * as THREE from 'three';
import { GOODS, type Good, type GoodKind } from '../../../core/site/goods';
import { letGo } from '../../../core/site/run/hands';
import { SLIP } from '../../../core/site/run/lay';
import type { Plant } from '../../../core/site/run/plant';
import { Things } from '../../../core/site/run/things';
import type { Pose } from '../../../core/site/types';
import type { Prop, PropShelf } from '../../stage/props';
import { type GoodsView, poseOf } from './view';

/** How far round the robot in control parts are offered, in its own sizes, and past that (m). */
const FAR = 1.2, ROOM = 0.5;

export class GoodsShelf implements PropShelf {
  /** The robot in control, by its key, and how large it is (m). */
  robot = 'main';
  size = 1;
  things: Things | null = null;
  private plant: Plant | null = null;
  private readonly known = new WeakMap<Good, Prop>();
  /** What a robot holds, and where that lay before. */
  private readonly held = new Map<Prop, { good: Good; was: Pose }>();

  /** `frame` is the stage's. */
  constructor(private readonly frame: THREE.Object3D, private readonly view: Pick<GoodsView, 'of' | 'lay' | 'lift'>) {}

  /** The stage these are the goods of. */
  of(plant: Plant): void {
    if (plant !== this.plant) [this.plant, this.things] = [plant, new Things(plant)];
  }

  has = (prop: Prop): boolean => this.held.has(prop);

  /** Whether it was taken from here, and is drawn by whoever has it. */
  lends = (good: Good): boolean => [...this.held.values()].some((h) => h.good === good);

  inHand(): { prop: Prop | null; gap: number } | null {
    const worker = this.plant?.team.worker(this.robot);
    return worker ? { prop: worker.held && this.propOf(worker.held.good), gap: worker.gap } : null;
  }

  all(): Prop[] {
    const { x, y } = this.frame.worldToLocal(new THREE.Vector3());
    return this.things?.within(x, y, FAR * this.size + ROOM).flatMap((g) => this.propOf(g) ?? []) ?? [];
  }

  near(p: THREE.Vector3, reach: number, only?: (prop: Prop) => boolean): Prop | null {
    const wanted = (g: Good) => { const prop = this.propOf(g); return !!prop && only!(prop); };
    const good = this.things?.near(this.frame.worldToLocal(p.clone()).toArray(), reach, only && wanted);
    return good ? this.propOf(good) : null;
  }

  take(prop: Prop, holder: THREE.Object3D): void {
    const { plant } = this, good = plant && [...plant.goods.values()].find((g) => this.known.get(g) === prop);
    if (!good) return;
    this.held.set(prop, { good, was: plant.poseOf(good) });
    plant.take(good, null, this.robot);
    this.view.lift(prop.object, holder);
  }

  /** Lay it on what is under it. Where it can't lie it is kept; `anyway`, it goes back to where it was, or is gone. */
  put(prop: Prop, anyway = false): boolean {
    const { plant } = this, { good, was } = this.held.get(prop) ?? {};
    let laid = false;
    // After a new start it is another one that has its name.
    if (plant && good && was && plant.goods.get(good.id) === good) {
      // A robot goes back to its work with what it came with.
      laid = (anyway && plant.team.holds(good)) || letGo(plant, good, poseOf(prop.object, this.frame)) || letGo(plant, good, this.under(prop));
      if (!laid && !anyway) return false;
      laid ||= letGo(plant, good, was);
      if (laid) this.view.lay(prop.object, plant.poseOf(good));
      else plant.drop(good);
    }
    this.held.delete(prop);
    if (!laid) prop.object.removeFromParent();
    return true;
  }

  /** Goods are as large as they are. */
  suit(): void {}

  /** Upright on the highest top under its middle. */
  private under({ object }: Prop): Pose {
    const box = new THREE.Box3().setFromObject(object), { x, y, z } = this.frame.worldToLocal(box.getCenter(new THREE.Vector3()).setZ(box.min.z));
    return { x, y, z: this.things!.below(x, y, z + SLIP.by), yaw: poseOf(object, this.frame).yaw };
  }

  private propOf(good: Good): Prop | null {
    const object = this.view.of(good), prop = this.known.get(good);
    if (!object || prop?.object === object) return (object && prop) || null;
    const { label, steel }: GoodKind = GOODS[good.what], made: Prop = { object, label, size: good.size, steel };
    this.known.set(good, made);
    return made;
  }
}
