/** The site as it is drawn: every item, and the goods on it, on the stage's floor. */
import * as THREE from 'three';
import type { Solid } from '../../core/site/kind';
import type { Layout, Placed } from '../../core/site/layout';
import type { Plant } from '../../core/site/run/plant';
import type { Standing } from '../../core/site/solids';
import type { Drawing } from './drawing';
import { DRAWS } from './draws';
import { extent } from './extent';
import { GoodsView } from './goods/view';
import { Ghost } from './marks/ghost';
import { Outline } from './marks/outline';
import { release } from './shapes';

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
  /** What stands on the site and the box round each item, round all of them, and round those that throw shadows. */
  solids: readonly Solid[] = [];
  boxes: readonly THREE.Box3[] = [];
  readonly bounds = new THREE.Box3();
  readonly shading = new THREE.Box3();
  private readonly items = new Map<string, Shown>();
  private readonly goods = new GoodsView();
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
    this.boxes = all.map((p) => extent(p.solids));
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
    [...layout.items.keys()].forEach((id, i) => {
      this.bounds.union(this.boxes[i]);
      if (this.items.get(id)!.shades) this.shading.union(this.boxes[i]);
    });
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

  /** Stand everything as it is at this moment. */
  pose(plant: Plant): void {
    for (const [id, { drawing }] of this.items) drawing.pose?.(plant.memory(id), plant.time);
    this.goods.pose(plant);
  }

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
