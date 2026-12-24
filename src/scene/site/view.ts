/** The site as it is drawn: every item, and the goods on it, on the stage's floor. */
import * as THREE from 'three';
import type { Layout, Placed } from '../../core/site/layout';
import type { Plant } from '../../core/site/run/plant';
import type { Standing } from '../../core/site/solids';
import type { Drawing } from './drawing';
import { DRAWS } from './draws';
import { GoodsView } from './goods/view';
import { Outline } from './marks/outline';
import { release } from './shapes';

interface Shown {
  /** Its kind and settings: as long as they stay the same, so does the drawing. */
  as: string;
  drawing: Drawing;
}

export class SiteView {
  /** Their frame is the stage's, and they move together: solid things, and what is seen through. */
  readonly group = new THREE.Group();
  readonly seeThrough = new THREE.Group();
  private readonly items = new Map<string, Shown>();
  private readonly goods = new GoodsView();
  private readonly outlines: Outline[] = [];
  private layout: Layout | null = null;
  private readonly eye = new THREE.Vector3();

  constructor() {
    this.group.add(this.goods.group);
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
    this.layout = layout;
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
  }

  /** Mark what is picked, and nothing else. */
  pick(things: readonly Standing[]): void {
    while (this.outlines.length < things.length) {
      const line = new Outline();
      this.outlines.push(line);
      // Not a part of the place: ambient occlusion passes it by.
      this.seeThrough.add(line.group);
    }
    this.outlines.forEach((o, i) => o.show(things[i] ?? null));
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
  }

  /** How far the site goes from a spot on the stage (m); 0 when nothing stands on it. */
  reach(x: number, y: number): number {
    const all = [...(this.layout?.items.values() ?? [])].flatMap((p) => p.solids);
    return Math.max(0, ...all.map(({ at, size }) => Math.hypot(at.x - x, at.y - y) + Math.hypot(size[0], size[1]) / 2));
  }

  /** The box round everything that stands on the site, in the scene's own frame, with the floor at least `room` metres around a spot. */
  box({ x, y }: { x: number; y: number }, room: number): THREE.Box3 {
    const box = new THREE.Box3();
    for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) box.expandByPoint(new THREE.Vector3(x + i * room, y + j * room, 0));
    for (const { at, size } of [...(this.layout?.items.values() ?? [])].flatMap((p) => p.solids)) {
      const r = Math.hypot(size[0], size[1]) / 2;
      box.union(new THREE.Box3(new THREE.Vector3(at.x - r, at.y - r, at.z), new THREE.Vector3(at.x + r, at.y + r, at.z + size[2])));
    }
    this.group.updateWorldMatrix(true, false);
    return box.applyMatrix4(this.group.matrixWorld);
  }

  private add(id: string, as: string, { item, it }: Placed): void {
    const drawing = DRAWS[item.kind](it);
    this.group.add(drawing.group);
    if (drawing.seeThrough) this.seeThrough.add(drawing.seeThrough);
    this.items.set(id, { as, drawing });
  }

  private remove(id: string): void {
    const drawing = this.items.get(id)?.drawing;
    if (!drawing) return;
    release(drawing.group);
    if (drawing.seeThrough) release(drawing.seeThrough);
    this.items.delete(id);
  }
}
