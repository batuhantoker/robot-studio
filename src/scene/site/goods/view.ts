/** The goods on a site, each where it is now. */
import * as THREE from 'three';
import type { Good } from '../../../core/site/goods';
import { idIn } from '../../../core/site/products/all';
import type { Plant } from '../../../core/site/run/plant';
import type { Pose, Site } from '../../../core/site/types';
import { Begun } from '../products/begun';
import { forget, isGone } from '../products/kept';
import { Painting } from '../products/painting';
import { release } from '../shapes';
import { Alike } from './alike';
import { drawGood, lookOf } from './draw';

/** Stand an object at a pose; a tilt lifts its front, a roll its left side. */
export function stand(o: THREE.Object3D, { x, y, z, yaw, tilt = 0, roll = 0 }: Pose): void {
  o.position.set(x, y, z);
  o.rotation.set(roll, -tilt, yaw, 'ZYX');
}

/** How an object stands in `frame`, wherever it rides. */
export function poseOf(o: THREE.Object3D, frame: THREE.Object3D): Pose {
  o.updateWorldMatrix(true, false);
  frame.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  frame.matrixWorld.clone().invert().multiply(o.matrixWorld).decompose(p, q, new THREE.Vector3());
  const { x: roll, y, z: yaw } = new THREE.Euler().setFromQuaternion(q, 'ZYX');
  return { x: p.x, y: p.y, z: p.z, yaw, tilt: -y, roll };
}

interface Shown {
  look: string;
  object: THREE.Object3D;
  /** While it is being painted it looks like no other. */
  painting?: Painting;
}

/** Whether it draws itself. Its own `visible` is for others to set. */
const alone = (object: THREE.Object3D, yes: boolean): void => object.traverse((o) => void (o !== object && (o.visible = yes)));

export class GoodsView {
  readonly group = new THREE.Group();
  private readonly shown = new Map<string, Shown>();
  /** By their look. */
  private readonly alike = new Map<string, { of: string; all: Alike }>();
  private readonly begun = new Begun();
  private own: [Site['products']?, Site['goods']?] = [];

  constructor() {
    this.group.add(this.begun.group);
  }

  /** What shows a good. */
  of(good: Good): THREE.Object3D | undefined {
    return this.shown.get(good.id)?.object;
  }

  /** Among the others on the stage. */
  lay(object: THREE.Object3D, at: Pose): void {
    if (object.parent !== this.group) {
      this.group.add(object);
      alone(object, false);
    }
    stand(object, at);
  }

  /** Into a hand, where it is. */
  lift(object: THREE.Object3D, holder: THREE.Object3D): void {
    holder.attach(object);
    alone(object, true);
  }

  pose(plant: Plant): void {
    for (const id of [...this.shown.keys()]) if (!plant.goods.has(id)) this.remove(id);
    for (const good of plant.goods.values()) {
      const { begun: { strokes, colour = 'blue' } = {} } = good, look = strokes ? `${lookOf(good)} ${colour} grows` : lookOf(good), was = this.shown.get(good.id), rides = was?.object.parent && was.object.parent !== this.group;
      // It rides on the tool that has it, unless that is at work here.
      if (good.by && (rides || !plant.team.holds(good))) continue;
      if (was && was.look !== look) this.remove(good.id);
      let now = this.shown.get(good.id);
      if (!now) {
        const painting = strokes && new Painting(good.what, good.done, colour);
        this.shown.set(good.id, (now = { look, object: painting?.group ?? drawGood(good), painting }));
      }
      now.painting?.goes(strokes!);
      this.lay(now.object, plant.poseOf(good));
    }
    this.forgets(plant);
    const { alike, begun } = this;
    for (const { all } of alike.values()) all.clear();
    begun.clear();
    for (const [id, { look, object, painting }] of this.shown) {
      if (object.parent !== this.group || !object.visible) continue;
      const good = plant.goods.get(id)!;
      object.updateMatrix();
      if (painting) alone(object, true);
      else this.like(good.what, look, object).add(object.matrix);
      begun.add(object.matrix, good);
    }
    for (const { all } of alike.values()) all.done();
    begun.done();
  }

  /** Once the stage has other products or goods of its own: what nobody will see again takes up no room. */
  private forgets({ goods, layout: { site } }: Plant): void {
    const [products, loose] = this.own;
    if (site.products === products && site.goods === loose) return;
    this.own = [site.products, site.goods];
    const stay = new Set([...this.own.flatMap((all) => Object.keys(all ?? {})), ...[...goods.values()].map((g) => idIn(g.what))]);
    for (const [look, { of, all }] of this.alike) if (isGone(of, stay)) {
      all.dispose();
      this.alike.delete(look);
    }
    this.begun.forget(stay);
    forget(stay);
  }

  private like(what: string, look: string, object: THREE.Object3D): Alike {
    const was = this.alike.get(look)?.all;
    if (was) return was;
    const all = new Alike(object);
    this.alike.set(look, { of: idIn(what), all });
    this.group.add(all.group);
    return all;
  }

  private remove(id: string): void {
    const { object, painting } = this.shown.get(id)!;
    release(object);
    painting?.dispose();
    this.shown.delete(id);
  }
}
