/** A sheet made up of nets and bent edges, in one material; how dark a corner is, as in a fold or under the car, is kept with it. */
import * as THREE from 'three';
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../../core/math/linear/vec';
import { type Net, sunk } from './net';
import { type Bend, type Rim, drawnBack, joined, pulled } from './rim';

/** How thick a sheet is drawn: more than it is, so that its back, which is cut less finely, stays behind it (m). */
export const THICK = 0.003;

export class Sheet {
  private readonly at: number[] = [];
  private readonly out: number[] = [];
  private readonly light: number[] = [];
  private readonly index: number[] = [];

  corner(p: Vec3, n: Vec3, shade = 1): number {
    this.at.push(...p);
    this.out.push(...n);
    this.light.push(shade, shade, shade);
    return this.at.length / 3 - 1;
  }

  /** Seen from the side its corners' ways out point to, whichever way round they are given. */
  tri(a: number, b: number, c: number): void {
    const v = (i: number): Vec3 => [this.at[3 * i], this.at[3 * i + 1], this.at[3 * i + 2]], w = (i: number): Vec3 => [this.out[3 * i], this.out[3 * i + 1], this.out[3 * i + 2]];
    const flat = cross(sub(v(b), v(a)), sub(v(c), v(a)));
    if (dot(flat, flat) < 1e-16) return;
    if (dot(flat, add(add(w(a), w(b)), w(c))) > 0) this.index.push(a, b, c);
    else this.index.push(a, c, b);
  }

  /** Between two rows of corners. */
  strip(a: readonly number[], b: readonly number[]): this {
    for (let i = 1; i < a.length; i++) {
      this.tri(a[i - 1], a[i], b[i]);
      this.tri(a[i - 1], b[i], b[i - 1]);
    }
    return this;
  }

  /** A net as a sheet; `inside` for its back. Each cell is cut in two the way the sheet bends less, or a light that runs along a shoulder breaks up into teeth. */
  net({ p, n }: Net, shade: number | ((u: number, v: number) => number) = 1, inside = false): this {
    const rows = p.map((r, i) => r.map((q, j) => this.corner(q, inside ? scale(n[i][j], -1) : n[i][j], typeof shade === 'number' ? shade : shade(i / (p.length - 1), j / (r.length - 1)))));
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) {
      const cell = [rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]], turn = dot(n[i - 1][j - 1], n[i][j]) < dot(n[i - 1][j], n[i][j - 1]) ? 1 : 0;
      this.tri(cell[turn], cell[turn + 1], cell[turn + 2]);
      this.tri(cell[turn], cell[turn + 2], cell[(turn + 3) % 4]);
    }
    return this;
  }

  /** The back of a net, half as fine across; but not at its ends, where the next one goes on, or a hole is left between them. */
  back({ p, n }: Net, shade = 0.7): this {
    const last = p.length - 1, far = p[0].length - 1;
    const rows = p.map((r, i) => r.map((q, j) => (j % 2 === 0 || j === far || i === 0 || i === last ? this.corner(q, scale(n[i][j], -1), shade) : -1)));
    for (let i = 1; i <= last; i++) for (let j = 0; j < far; j += 2) {
      const round = [...rows[i - 1].slice(j, j + 3), ...rows[i].slice(j, j + 3).reverse()].filter((c) => c >= 0);
      // Fanned out from a corner in the middle where there is one: with two of its neighbours it would make no triangle.
      const from = Math.max(0, round.findIndex((c) => c === rows[i - 1][j + 1] || c === rows[i][j + 1])), at = (k: number) => round[(from + k) % round.length];
      for (let k = 2; k < round.length; k++) this.tri(at(0), at(k - 1), at(k));
    }
    return this;
  }

  /** An edge bent step by step, each step flat. The first is finer than a pixel from afar: if it turned or darkened across, it would leave white dots there. */
  bent(rim: Rim, bends: readonly Bend[] = rim.bends): this {
    let p = pulled(rim);
    const { n, over: ways } = rim;
    bends.forEach(({ over = 0, down = 0, shade = 1, on = this }, k) => {
      const next = p.map((q, i) => add(q, add(scale(ways[i], over), scale(n[i], -down)))), long = Math.hypot(over, down) || 1;
      const out = n.map((m, i) => normalize(add(scale(ways[i], down / long), scale(m, over / long))));
      const from = k ? (bends[k - 1].shade ?? 1) : (1 + shade) / 2, to = k ? shade : from;
      on.strip(p.map((q, i) => on.corner(q, out[i], from)), next.map((q, i) => on.corner(q, out[i], to)));
      p = next;
    });
    return this;
  }

  /** Nets that make up one panel, with its edges bent; `deep` is how far its back lies behind each if not close behind it, null where nobody sees it. The nets come back as they were drawn. */
  panel(nets: readonly Net[], rims: readonly Rim[], deep: readonly (number | null)[] = []): Net[] {
    const edges = joined(rims, nets), drawn = nets.map((net) => drawnBack(net, edges));
    drawn.forEach((net, k) => {
      const far = deep[k];
      this.net(net);
      if (far === undefined) this.back(sunk(net, THICK));
      else if (far !== null) this.net(sunk(net, far), 0.7, true);
    });
    for (const r of edges) this.bent(r);
    return drawn;
  }

  mesh(m: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry().setIndex(this.index).setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3)).setAttribute('color', new THREE.Float32BufferAttribute(this.light, 3));
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
}
