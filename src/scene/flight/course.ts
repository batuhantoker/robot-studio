/**
 * A ring course laid out for the craft: gates on a loop sized to its speed, at heights it flies at, starting just
 * ahead of where it takes off. Fly through the lit gate to light the next; a full loop is a lap.
 */
import * as THREE from 'three';

export interface Gate {
  at: THREE.Vector3;
  /** Direction to fly through it. */
  normal: THREE.Vector3;
  radius: number;
}

export interface CourseLayout {
  /** Where the craft starts, and its heading there. */
  start: THREE.Vector3;
  yaw: number;
  /** Loop radius and the gate ring radius (m), and the height band gates sit in (m above the ground). */
  loop: number;
  ring: number;
  height: [number, number];
}

const COUNT = 8;
const ACCENT = new THREE.Color('#e3242b');
const DONE = new THREE.Color('#2fbf71');

export function layGates(o: CourseLayout, groundAt: (x: number, y: number) => number): Gate[] {
  const ahead = new THREE.Vector3(Math.cos(o.yaw), Math.sin(o.yaw), 0), right = new THREE.Vector3(ahead.y, -ahead.x, 0);
  // The loop turns right from a first gate a little ahead of the start.
  const centre = o.start.clone().addScaledVector(ahead, 0.9 * o.loop).addScaledVector(right, o.loop);
  const point = (t: number) => {
    const u = Math.cos(t) * 1.3 * o.loop, v = Math.sin(t) * o.loop;
    return centre.clone().addScaledVector(ahead, u).addScaledVector(right, -v);
  };
  return Array.from({ length: COUNT }, (_, i) => {
    const t = Math.PI / 2 - (i * 2 * Math.PI) / COUNT;
    const at = point(t), next = point(t - 0.01);
    const [lo, hi] = o.height;
    at.z = groundAt(at.x, at.y) + lo + (hi - lo) * (0.5 + 0.5 * Math.sin(2 * t + 0.6));
    return { at, normal: next.sub(at).setZ(0).normalize(), radius: o.ring };
  });
}

export class Course {
  readonly group = new THREE.Group();
  gates: Gate[] = [];
  next = 0;
  /** When the current lap started (s on the course clock), and the laps flown. */
  lapStart: number | null = null;
  last: number | null = null;
  best: number | null = null;
  private clock = 0;
  private rings: THREE.Mesh[] = [];
  private flash = 0;

  constructor() {
    this.group.name = 'flight-course';
  }

  lay(gates: Gate[]): void {
    for (const r of this.rings) {
      r.geometry.dispose();
      (r.material as THREE.Material).dispose();
    }
    this.group.clear();
    this.gates = gates;
    this.rings = gates.map((g) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(g.radius, g.radius * 0.075, 14, 64),
        new THREE.MeshStandardMaterial({ color: '#f5f3ef', roughness: 0.35, metalness: 0.1, emissive: '#000000' }),
      );
      ring.position.copy(g.at);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), g.normal);
      ring.castShadow = true;
      this.group.add(ring);
      return ring;
    });
    this.reset();
  }

  reset(): void {
    this.next = 0;
    this.lapStart = null;
    this.clock = 0;
    this.paint();
  }

  /** Seconds into the current lap, or null before the first gate. */
  get lapTime(): number | null {
    return this.lapStart === null ? null : this.clock - this.lapStart;
  }

  /** Check the move from `a` to `b` against the lit gate; true when it flew through. */
  pass(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const g = this.gates[this.next];
    if (!g) return false;
    const da = a.clone().sub(g.at).dot(g.normal), db = b.clone().sub(g.at).dot(g.normal);
    if (!(da < 0 && db >= 0)) return false;
    const hit = a.clone().lerp(b, da / (da - db));
    if (hit.distanceTo(g.at) > g.radius * 0.96) return false;
    if (this.next === 0) {
      if (this.lapStart !== null) {
        this.last = this.clock - this.lapStart;
        this.best = this.best === null ? this.last : Math.min(this.best, this.last);
      }
      this.lapStart = this.clock;
    }
    this.next = (this.next + 1) % this.gates.length;
    this.flash = 1;
    this.paint();
    return true;
  }

  private paint(): void {
    this.rings.forEach((r, i) => {
      const m = r.material as THREE.MeshStandardMaterial;
      const lit = i === this.next, done = this.lapStart !== null && i < this.next;
      m.color.set(lit ? ACCENT : done ? DONE : '#f5f3ef');
      m.emissive.set(lit ? ACCENT : done ? DONE : '#000000');
      m.emissiveIntensity = lit ? 0.6 : done ? 0.25 : 0;
    });
  }

  update(dt: number): void {
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt * 2);
    const lit = this.rings[this.next];
    if (!lit) return;
    const m = lit.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(this.clock * 4));
    const prev = this.rings[(this.next + this.rings.length - 1) % this.rings.length];
    prev.scale.setScalar(1 + 0.08 * this.flash);
  }
}
