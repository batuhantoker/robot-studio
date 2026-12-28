/** The loose parts of a setting: taken by hands and grippers, put back down, and sized for the gripper in control. */
import * as THREE from 'three';
import { dispose } from './scenery/setting';

/** A loose object in a setting: what to call it and its full size (m). */
export interface Prop {
  object: THREE.Object3D;
  label: string;
  size: [number, number, number];
  /** Steel, so a magnet holds it. */
  steel?: boolean;
}

export interface PropShelf {
  /** Loose objects still in the setting (not held). */
  all(): Prop[];
  /** The one nearest a world point, within `reach` of its surface; `only` those. */
  near(p: THREE.Vector3, reach: number, only?: (prop: Prop) => boolean): Prop | null;
  /** Give it to `holder`, which it then rides with; it keeps its place in the world. */
  take(prop: Prop, holder: THREE.Object3D): void;
  /** Back into the setting, upright on whatever stands below it. False when there is no room for it, and it is kept; `anyway`, it is let go of all the same. */
  put(prop: Prop, anyway?: boolean): boolean;
  /** What the robot in control has in its hand from its work, and how far that is open (m); null for one that has none. */
  inHand?(): { prop: Prop | null; gap: number } | null;
  /** Make every part between these widths (m) across its narrower side, where it stands; null for as they come. */
  suit(widths: [number, number] | null): void;
}

export interface Shelf extends PropShelf {
  /** Take stock of the parts in a setting that was just built. */
  stock(setting: THREE.Object3D | null): void;
}

const { clamp } = THREE.MathUtils;
const across = (size: Prop['size']) => Math.min(size[0], size[1]);
/** Parts grow until this share of the way to the next. */
const ROOM = 0.95;

/** Bigger or smaller by `k` about its foot; its shapes change, so that all who measure them see it. */
function resize(p: Prop, k: number): void {
  p.object.traverse((o) => {
    (o as THREE.Mesh).geometry?.scale(k, k, k);
    if (o !== p.object) o.position.multiplyScalar(k);
  });
  p.object.position.z += ((k - 1) * p.size[2]) / 2;
  p.size = p.size.map((v) => v * k) as Prop['size'];
}

/** `group` holds the setting; `below` is the highest top under a point. */
export function createShelf(group: THREE.Group, below: (x: number, y: number, z: number) => number): Shelf {
  let loose: Prop[] = [], widths: [number, number] | null = null;
  const box = new THREE.Box3(), spot = new THREE.Vector3();
  const inSetting = (o: THREE.Object3D) => { for (let n: THREE.Object3D | null = o; n; n = n.parent) if (n === group) return true; return false; };
  const middle = (p: Prop) => p.object.getWorldPosition(new THREE.Vector3()).setZ(0);

  const shelf: Shelf = {
    all: () => loose.filter((p) => inSetting(p.object)),
    near(p, reach, only = () => true) {
      let best: Prop | null = null, d = reach;
      for (const q of shelf.all().filter(only)) {
        const gap = box.setFromObject(q.object).distanceToPoint(p);
        if (gap <= d) [best, d] = [q, gap];
      }
      return best;
    },
    take(prop, holder) {
      holder.attach(prop.object);
    },
    put(prop) {
      // Dropped after its setting was rebuilt: there is nothing left to put it back into.
      if (!loose.includes(prop)) {
        prop.object.removeFromParent();
        dispose(prop.object);
        return true;
      }
      group.updateMatrixWorld(true);
      group.attach(prop.object);
      const o = prop.object;
      o.rotation.set(0, 0, new THREE.Euler().setFromQuaternion(o.quaternion, 'ZYX').z);
      o.updateMatrixWorld(true);
      box.setFromObject(o).getCenter(spot);
      o.removeFromParent();
      const floor = below(spot.x, spot.y, box.min.z);
      group.add(o);
      o.position.z += (floor - box.min.z) / Math.max(group.getWorldScale(spot).z, 1e-9);
      return true;
    },
    suit(next) {
      widths = next;
      const [least, most] = next ?? [0, Infinity];
      for (const p of shelf.all()) {
        const made: Prop['size'] = p.object.userData.prop.size, at = middle(p);
        const room = ROOM * Math.min(...shelf.all().map((q) => (q === p ? Infinity : middle(q).distanceTo(at))));
        const k = clamp(across(made), least, most) / across(made);
        resize(p, (Math.min(k, Math.max(room / Math.max(made[0], made[1]), 1)) * across(made)) / across(p.size));
      }
    },
    stock(setting) {
      loose = [];
      setting?.traverse((o) => o.userData.prop && loose.push({ object: o, ...o.userData.prop }));
      shelf.suit(widths);
    },
  };
  return shelf;
}

/** The parts of a setting, or the goods of the built stage while that is shown. What was taken goes back to where it came from. */
export const eitherShelf = (built: PropShelf & { has(prop: Prop): boolean }, setting: PropShelf, onStage: () => boolean): PropShelf => {
  const now = () => (onStage() ? built : setting);
  return {
    all: () => now().all(), near: (p, reach, only) => now().near(p, reach, only), take: (prop, holder) => now().take(prop, holder), inHand: () => now().inHand?.() ?? null,
    put: (prop, anyway) => (built.has(prop) ? built : setting).put(prop, anyway),
    // Kept for when it is stocked again.
    suit: (widths) => setting.suit(widths),
  };
};
