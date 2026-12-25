/** The leaf of a sectional door: panels hinged to each other that run up their rails and round the bend under the roof. */
import * as THREE from 'three';
import { type GateSet, LEAF, TURN } from '../../../../core/site/building/gate';
import { PAINT, glass } from '../../paints';
import { bar, block, merged } from '../../shapes';
import { SKIN } from '../hall/made-of/skins';

/** The rails go straight up to here over the way, and then turn with what is left of `TURN` (m). */
const UP = 0.04, BEND = TURN - UP;

/** Where the rails are `s` metres from the floor along them, from the side. */
export function railAt(height: number, s: number): [x: number, z: number] {
  const over = s - height - UP, turned = (Math.PI / 2) * BEND;
  if (over <= 0) return [LEAF.x, s];
  if (over < turned) return [LEAF.x - BEND * (1 - Math.cos(over / BEND)), height + UP + BEND * Math.sin(over / BEND)];
  return [LEAF.x - BEND - (over - turned), height + TURN];
}

/** One panel in its own frame, its lower edge on z = 0: a board with a groove along its middle, or one round a row of lights; end caps, hinges and rollers. */
function panel(wide: number, high: number, lights: number): THREE.Group {
  const g = new THREE.Group(), board = SKIN.door(), core = SKIN.groove(), steel = PAINT.steel(), { deep } = LEAF, gap = 0.008;
  /** A piece of it, and what is seen of its core in the grooves above and below. */
  const piece = (y: number, w: number, z: number, h: number, under = 0, over = 0) => {
    block(g, [deep, w, h - under - over], board, 0, y, z + under);
    if (under + over) block(g, [deep - 0.012, w - 0.01, h], core, 0, y, z);
  };
  if (lights) {
    const pane = (wide - 0.3) / lights, low = high * 0.22, tall = high * 0.56;
    piece(0, wide, 0, low, gap / 2);
    piece(0, wide, low + tall, high - low - tall, 0, gap / 2);
    for (const s of [-1, 1]) piece((s * (wide - 0.2)) / 2, 0.2, low, tall);
    for (let i = 1; i < lights; i++) piece(i * pane - (wide - 0.3) / 2, 0.1, low, tall);
    for (let i = 0; i < lights; i++) for (const s of [-1, 1]) {
      const y = (i + 0.5) * pane - (wide - 0.3) / 2, half = pane / 2 - 0.05;
      block(g, [deep + 0.012, 2 * half, 0.018], PAINT.plastic(), 0, y, s > 0 ? low + tall - 0.018 : low);
      block(g, [deep + 0.012, 0.018, tall], PAINT.plastic(), 0, y + s * (half - 0.009), low);
    }
  } else for (const i of [0, 1]) piece(0, wide, (i * high) / 2, high / 2, gap / 2, gap / 2);
  const hinges = Math.max(2, Math.round(wide / 1.1));
  for (let i = 0; i <= hinges; i++) {
    const y = -wide / 2 + 0.05 + ((wide - 0.1) * i) / hinges;
    block(g, [0.012, 0.05, 0.1], steel, -deep / 2 - 0.006, y, high - 0.05);
  }
  for (const s of [-1, 1]) {
    block(g, [deep + 0.006, 0.05, high - gap], steel, 0, s * (wide / 2 - 0.026), gap / 2);
    bar(g, 0.02, PAINT.plastic(), [0, s * (wide / 2 - 0.01), high], [0, s * (wide / 2 + 0.045), high], 12);
  }
  return merged(g);
}

export interface Leaf {
  group: THREE.Group;
  seeThrough: THREE.Group;
  /** Lift it by so much (m). */
  lift(up: number): void;
}

export function drawLeaf({ width, height }: GateSet): Leaf {
  const n = Math.round(height / 0.55), high = height / n, wide = width + 2 * LEAF.more;
  // The one at eye height has the lights.
  const at = Math.min(n - 1, Math.floor(1.5 / high)), lights = Math.max(2, Math.round((width - 0.3) / 0.75));
  const group = new THREE.Group(), seeThrough = new THREE.Group(), glazed = panel(wide, high, lights);
  const see = new THREE.Mesh(new THREE.BoxGeometry(0.02, wide - 0.3, high * 0.56).translate(0, 0, high * 0.5), glass());
  const lip = block(new THREE.Group(), [LEAF.deep + 0.012, wide - 0.06, 0.04], PAINT.rubber());
  const plain = (merged(panel(wide, high, 0)).children as THREE.Mesh[]).map((m) => {
    m.updateMatrix();
    const all = new THREE.InstancedMesh(m.geometry.applyMatrix4(m.matrix), m.material, n - 1);
    [all.castShadow, all.receiveShadow, all.frustumCulled] = [true, true, false];
    return all;
  });
  group.add(glazed, lip, ...plain);
  seeThrough.add(see);
  const place = new THREE.Object3D();
  let was = -1;
  return {
    group, seeThrough,
    lift(up) {
      if (up === was) return;
      was = up;
      for (let i = 0; i < n; i++) {
        const [x, z] = railAt(height, up + i * high), [u, v] = railAt(height, up + (i + 1) * high);
        place.position.set(x, 0, z);
        place.rotation.y = Math.atan2(u - x, v - z);
        if (i === 0) [lip.position.x, lip.position.z, lip.rotation.y] = [x, z + 0.026, place.rotation.y];
        if (i === at) for (const o of [glazed, see]) o.position.copy(place.position), o.rotation.copy(place.rotation);
        else {
          place.updateMatrix();
          for (const m of plain) m.setMatrixAt(i < at ? i : i - 1, place.matrix);
        }
      }
      for (const m of plain) m.instanceMatrix.needsUpdate = true;
    },
  };
}
