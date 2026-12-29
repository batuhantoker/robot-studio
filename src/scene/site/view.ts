/** The site as it is drawn: every item, and the goods on it, on the stage's floor. */
import * as THREE from 'three';
import type { Solid } from '../../core/site/kind';
import type { Layout, Placed } from '../../core/site/layout';
import type { Plant } from '../../core/site/run/plant';
import type { Standing } from '../../core/site/solids';
import type { Drawing } from './drawing';
import { DRAWS } from './draws';
import { extent } from './extent';
import { GoodsShelf } from './goods/shelf';
import { GoodsView } from './goods/view';
import { Ghost } from './marks/ghost';
import { Outline } from './marks/outline';
import { release } from './shapes';

/** A top this little above a point is still under it, and this little of a thing in front of one doesn't hide it (m). */
const TINY = 0.001, IN = 0.05;

interface Shown {
  /** Its kind and settings: as long as they stay the same, so does the drawing. */
  as: string;
  drawing: Drawing;
  shades: boolean;
}

/** Whether any of it throws a shadow: a hall and what is only painted on the floor don't. */
function throwsShadow({ group, seeThrough }: Drawing): boolean {
  let any = false;
  for (const o of [group, seeThrough]) o?.traverse(({ castShadow }) => void (any ||= castShadow));
  return any;
}

export class SiteView {
  /** Their frame is the stage's, and they move together: solid things, and what is seen through. */
  readonly group = new THREE.Group();
  readonly seeThrough = new THREE.Group();
  /** What stands on the site and the box round each item, without what lies beyond the hall; then the boxes round everything, and round all that throws shadows. */
  solids: readonly Solid[] = [];
  boxes: readonly THREE.Box3[] = [];
  readonly bounds = new THREE.Box3();
  readonly shading = new THREE.Box3();
  private readonly items = new Map<string, Shown>();
  private readonly goods = new GoodsView();
  /** Its goods, for robots to take. */
  readonly shelf = new GoodsShelf(this.group, this.goods);
  private readonly outlines = { picked: [] as Outline[], blamed: [] as Outline[], pointed: [] as Outline[] };
  private readonly ghost = new Ghost();
  private readonly eye = new THREE.Vector3();

  constructor() {
    this.group.add(this.goods.group);
    this.seeThrough.add(this.ghost.group);
    this.visible = false;
  }

  get visible(): boolean {
    return this.group.visible;
  }

  set visible(on: boolean) {
    this.group.visible = this.seeThrough.visible = on;
  }

  /** Bring what is drawn in line with the site: only what has changed is drawn anew. */
  show(layout: Layout): void {
    const all = [...layout.items.values()];
    this.solids = all.flatMap((p) => p.solids);
    this.boxes = all.map((p) => extent(p.solids.filter((s) => !s.beyond)));
    for (const id of this.items.keys()) if (!layout.items.has(id)) this.remove(id);
    for (const [id, placed] of layout.items) {
      const as = JSON.stringify([placed.kind.id, placed.it]);
      if (this.items.get(id)?.as !== as) {
        this.remove(id);
        this.add(id, as, placed);
      }
      const { x, y, yaw } = placed.item.at, { group, seeThrough } = this.items.get(id)!.drawing;
      for (const o of [group, seeThrough]) {
        o?.position.set(x, y, 0);
        o?.rotation.set(0, 0, yaw);
      }
    }
    for (const box of [this.bounds, this.shading]) box.makeEmpty();
    for (const { item: { id }, solids } of all) {
      const box = extent(solids);
      this.bounds.union(box);
      if (this.items.get(id)!.shades) this.shading.union(box);
    }
  }

  /** Mark what is picked, and nothing else. */
  pick(things: readonly Standing[]): void {
    this.mark('picked', things);
  }

  /** The same for what is pointed at. */
  point(things: readonly Standing[]): void {
    this.mark('pointed', things);
  }

  /** The line of what is picked, round what is in each other's way. */
  blame(things: readonly Standing[]): void {
    this.mark('blamed', things);
  }

  /** Show things pale that aren't there yet, and nothing else. */
  imagine(things: readonly Placed[]): void {
    this.ghost.show(things);
  }

  /** Stand everything as it is at this moment; `robot` is the one in control. */
  pose(plant: Plant, robot = 'main'): void {
    this.shelf.of(plant);
    this.shelf.robot = robot;
    for (const [id, { drawing }] of this.items) drawing.pose?.(plant.memory(id), plant.time);
    this.goods.pose(plant);
  }

  /** The highest top at or below `z` under a point of the scene, goods and people included, else the floor. */
  supportBelow(x: number, y: number, z: number): number {
    const p = this.group.worldToLocal(new THREE.Vector3(x, y, z)), top = this.shelf.things?.below(p.x, p.y, p.z + TINY) ?? 0;
    return this.group.localToWorld(p.setZ(top)).z;
  }

  /** What a ray of the scene meets first, and whether that is a top. */
  hit({ origin, direction }: THREE.Ray): { point: THREE.Vector3; top: boolean } | null {
    const from = this.group.worldToLocal(origin.clone()), to = this.group.worldToLocal(origin.clone().add(direction)).sub(from);
    const hit = this.shelf.things?.hit(from.toArray(), to.toArray());
    return hit ? { point: origin.clone().addScaledVector(direction, hit.t), top: hit.top } : null;
  }

  /** Whether something stands between the eye and a point of the scene. */
  hides = (eye: THREE.Vector3, p: THREE.Vector3): boolean => {
    if (!this.visible) return false;
    const to = p.clone().sub(eye), far = to.length(), hit = this.hit(new THREE.Ray(eye, to.normalize()));
    return !!hit && hit.point.distanceTo(eye) < far - IN;
  };

  /** The place is looked at from here, in the scene's own frame. */
  look(from: THREE.Vector3): void {
    if (!this.visible) return;
    for (const { drawing } of this.items.values()) drawing.seen?.(drawing.group.worldToLocal(this.eye.copy(from)));
    this.seeThrough.worldToLocal(this.eye.copy(from));
    for (const o of [...this.outlines.picked, ...this.outlines.blamed]) o.seen(this.eye);
  }

  private mark(look: keyof SiteView['outlines'], things: readonly Standing[]): void {
    const lines = this.outlines[look];
    while (lines.length < things.length) {
      const line = new Outline(look === 'pointed' ? look : 'picked');
      lines.push(line);
      // Not a part of the place: ambient occlusion passes it by.
      this.seeThrough.add(line.group);
    }
    lines.forEach((o, i) => o.show(things[i] ?? null));
  }

  private add(id: string, as: string, { item, it }: Placed): void {
    const drawing = DRAWS[item.kind](it);
    this.group.add(drawing.group);
    if (drawing.seeThrough) this.seeThrough.add(drawing.seeThrough);
    this.items.set(id, { as, drawing, shades: throwsShadow(drawing) });
  }

  private remove(id: string): void {
    const drawing = this.items.get(id)?.drawing;
    if (!drawing) return;
    release(drawing.group);
    if (drawing.seeThrough) release(drawing.seeThrough);
    this.items.delete(id);
  }
}
