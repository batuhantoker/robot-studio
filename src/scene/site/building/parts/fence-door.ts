/** Draws the sliding door of a fence, seen from the post it shuts against: the rail over the posts, the leaf that hangs on it, its handle and its switch. */
import * as THREE from 'three';
import type { FenceMemory } from '../../../../core/site/building/fence';
import { CATCH, DOOR, type Door, POST, TRACK, slid } from '../../../../core/site/building/parts/fence-door';
import { PAINT } from '../../paints';
import { bar, block, drum, merged, moving } from '../../shapes';
import { lamp } from './lamp';
import { framed } from './panel';
import { tube } from './post';

/** The handle's lower end and its length, and the switch's lower end (m). */
const HAND = 0.98, GRIP = 0.15, SWITCH = 1.28;
const PIPE = 0.04, BAR = 0.0075;

function ball(parent: THREE.Object3D, r: number, m: THREE.Material, x: number, y: number, z: number): void {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

/** What stays: the rail, held at each post, a guide under the leaf, and what it shuts against. */
function fixed(parent: THREE.Object3D, { bay, hand }: Door, held: readonly number[]): void {
  const black = PAINT.plastic(), steel = PAINT.steel(), y = hand * DOOR.off, end = held.at(-1)!, long = end - held[0] + POST;
  block(parent, [long, PIPE, PIPE], black, (end + held[0]) / 2, y, TRACK.z + 0.005);
  for (const x of held) {
    tube(parent, [0.036, TRACK.size, TRACK.size], steel, x, y, TRACK.z);
    block(parent, [0.036, DOOR.off + 0.03, TRACK.z - DOOR.tall], steel, x, (y * (DOOR.off - 0.01)) / (2 * DOOR.off), DOOR.tall);
    drum(parent, 0.009, 0.008, steel, x, 0, TRACK.z, 0.009, 6);
  }
  const between = bay + POST / 2;
  block(parent, [0.05, 0.078, 0.04], black, between, hand * (POST / 2 + 0.039), 0.05);
  for (const s of [-1, 1]) {
    drum(parent, 0.011, 0.035, steel, between, y + s * 0.0225, 0.09, 0.011, 14);
    block(parent, [CATCH.reach + 0.03, 0.006, CATCH.tall], black, CATCH.reach / 2 - 0.015, y + s * 0.018, CATCH.z);
  }
  block(parent, [0.03, 0.042, CATCH.tall], black, -0.018, y, CATCH.z);
}

/** `still` and `seen` get what stands and the wire. Returns what slides the leaf. */
export function slidingDoor(still: THREE.Object3D, seen: THREE.Object3D, door: Door, held: readonly number[]): (m: FenceMemory) => void {
  const { bay, hand } = door, y = hand * DOOR.off, wide = bay + DOOR.over - DOOR.from, middle = DOOR.from + wide / 2, edge = -wide / 2 + 0.015, black = PAINT.plastic(), steel = PAINT.steel();
  fixed(still, door, held);
  const [leaf, wires] = [still, seen].map((parent) => {
    const g = new THREE.Group();
    g.position.set(middle, y, 0);
    parent.add(g);
    return g;
  });
  framed(leaf, wires, wide, DOOR.low, DOOR.high, (DOOR.low + DOOR.tall) / 2);
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 - 0.13);
    block(leaf, [0.09, 0.026, 0.06], black, x, 0, DOOR.high - 0.075);
    drum(leaf, 0.005, TRACK.z - DOOR.high + 0.005, steel, x, 0, DOOR.high, 0.005, 10);
    drum(leaf, 0.011, 0.008, steel, x, 0, DOOR.high, 0.011, 6);
  }
  const far = hand * 0.055;
  for (const z of [HAND, HAND + GRIP]) {
    bar(leaf, BAR, steel, [edge, hand * 0.01, z], [edge, far, z], 12);
    ball(leaf, BAR, steel, edge, far, z);
  }
  bar(leaf, BAR, steel, [edge, far, HAND], [edge, far, HAND + GRIP], 12);
  block(leaf, [0.028, 0.003, GRIP], steel, edge, -hand * 0.0115, HAND);
  block(leaf, [0.045, 0.018, 0.04], black, edge + 0.0075, -hand * 0.019, SWITCH + 0.06);
  const face = hand * (POST / 2 + 0.036);
  tube(still, [0.042, 0.036, 0.16], PAINT.red(), -POST / 2, hand * (POST / 2 + 0.018), SWITCH, 0.006);
  block(still, [0.022, 0.003, 0.13], black, -POST / 2, face + hand * 0.001, SWITCH + 0.015);
  const light = moving(block(still, [0.01, 0.002, 0.03], lamp('green'), -POST / 2, face + hand * 0.0035, SWITCH + 0.1));
  light.castShadow = false;
  [leaf, wires].forEach((g) => moving(merged(g)));
  return ({ open }) => {
    leaf.position.x = wires.position.x = middle + slid(bay, open);
    light.material = lamp(open ? 'red' : 'green');
  };
}
