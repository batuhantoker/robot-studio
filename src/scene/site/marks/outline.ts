/** A line on the floor round one thing, as wide on the screen from anywhere: red for what is picked, thin and dark for what is pointed at. Round a robot that is picked there is a ring as far as it reaches. */
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { footOn } from '../../../core/site/edit/snap/foot';
import { flat, into, out } from '../../../core/site/frames';
import type { Standing } from '../../../core/site/solids';
import { PALETTE } from '../../stage/palette';

/** Room between a thing and its line, and how far that is above the floor and what is painted on it (m). */
const AIR = 0.06, ABOVE = 0.008;
const LOOKS = {
  picked: { color: PALETTE.accent, linewidth: 2.5 },
  pointed: { color: PALETTE.ink, linewidth: 1.25 },
} as const;
/** How strong it still is through what stands before it, and how strong the ring is. */
const THROUGH = 0.34, RING = 0.55;
const CIRCLE = Array.from({ length: 96 }, (_, i) => [i, i + 1].flatMap((k) => { const a = (k * Math.PI) / 48; return [Math.cos(a), Math.sin(a), 0]; })).flat();
const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

const line = (look: keyof typeof LOOKS, more: Partial<THREE.MaterialParameters> = {}): LineSegments2 => {
  const mesh = new LineSegments2(new LineSegmentsGeometry(), new LineMaterial({ ...LOOKS[look], ...more, toneMapped: false }));
  mesh.frustumCulled = false;
  return mesh;
};

export class Outline {
  readonly group = new THREE.Group();
  private readonly whole: LineSegments2;
  /** The sides that face whoever looks, seen through things before them. */
  private readonly faint: LineSegments2 | null = null;
  private readonly ring: LineSegments2 | null = null;
  private sides: number[][] = [];
  private facing = -1;
  private shape = '';

  constructor(look: keyof typeof LOOKS) {
    this.whole = line(look);
    this.group.add(this.whole);
    if (look === 'picked') {
      this.faint = line(look, { transparent: true, opacity: THROUGH, depthTest: false });
      this.faint.renderOrder = 5;
      this.ring = line('pointed', { transparent: true, opacity: RING });
      this.ring.geometry.setPositions(CIRCLE);
      this.group.add(this.faint, this.ring);
    }
    this.group.visible = false;
  }

  show(thing: Standing | null): void {
    const foot = thing && footOn(thing);
    this.group.visible = !!foot;
    if (!foot) return;
    const { at, half: [l, w] } = foot, shape = `${l.toFixed(4)} ${w.toFixed(4)}`;
    this.group.position.set(at.x, at.y, ABOVE);
    this.group.rotation.z = at.yaw;
    if (this.ring) {
      const { x, y } = into(at, thing.at);
      this.ring.visible = !!thing.reach;
      this.ring.position.set(x, y, 0);
      this.ring.scale.setScalar(thing.reach || 1);
    }
    if (shape === this.shape) return;
    [this.shape, this.facing] = [shape, -1];
    const at4 = CORNERS.map(([i, j]) => { const p = out(flat(), flat(i * (l + AIR), j * (w + AIR))); return [p.x, p.y, 0]; });
    this.sides = at4.map((p, i) => [...p, ...at4[(i + 1) % 4]]);
    this.whole.geometry.setPositions(this.sides.flat());
  }

  /** `eye` is in the frame this stands in. */
  seen(eye: THREE.Vector3): void {
    if (!this.faint || !this.group.visible) return;
    const { x, y, z } = this.group.rotation, own = eye.clone().sub(this.group.position).applyEuler(new THREE.Euler(-x, -y, -z));
    const front = this.sides.map(([a, b, , c, d]) => { const [mx, my] = [(a + c) / 2, (b + d) / 2]; return mx * (own.x - mx) + my * (own.y - my) > 0; });
    const facing = front.reduce((bits, on, i) => bits | (Number(on) << i), 0);
    if (facing === this.facing) return;
    this.facing = facing;
    this.faint.visible = facing > 0;
    if (facing) this.faint.geometry.setPositions(this.sides.filter((_, i) => front[i]).flat());
  }
}
