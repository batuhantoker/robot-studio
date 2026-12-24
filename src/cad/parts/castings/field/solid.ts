/** Solids as the smooth pieces of their boundary, put together and cut so that every edge stays known. */
import { smax } from './combine';
import type { Field } from './primitives';

/** One smooth piece of a solid's boundary, oriented outward. */
export interface Face {
  f: Field;
  /** Scales the mesh cell for this piece alone. */
  coarse?: number;
  /** Where the piece exists at all, negative inside; a fillet is only a strip of its field. */
  only?: Field;
  /** The inside of a hollow casting, drawn apart from its outside. */
  inner?: boolean;
}

/**
 * A solid kept as an expression of smooth pieces. `f` is the whole; meshing each face on its own and clipping it
 * where another takes over gives true edges, which a mesh of `f` could only stair-step or round off.
 */
export interface Solid {
  f: Field;
  faces: Face[];
}

export const piece = (f: Field, coarse?: number): Solid => ({ f, faces: [{ f, coarse }] });

const negate = (f: Field): Field => (x, y, z) => -f(x, y, z);

export const flip = (s: Solid): Solid => ({ f: negate(s.f), faces: s.faces.map((a) => ({ ...a, f: negate(a.f) })) });

export function meet(...parts: Solid[]): Solid {
  const fs = parts.map((p) => p.f);
  return {
    f: (x, y, z) => {
      let d = -Infinity;
      for (const f of fs) d = Math.max(d, f(x, y, z));
      return d;
    },
    faces: parts.flatMap((p) => p.faces),
  };
}

export function merge(...parts: Solid[]): Solid {
  const fs = parts.map((p) => p.f);
  return {
    f: (x, y, z) => {
      let d = Infinity;
      for (const f of fs) d = Math.min(d, f(x, y, z));
      return d;
    },
    faces: parts.flatMap((p) => p.faces),
  };
}

export const carve = (s: Solid, ...cuts: Solid[]): Solid => meet(s, ...cuts.map(flip));

/** `s` cut by `by` with a fillet of width `k` at each point: where `k` falls to zero the edge is true, and the fillet fades into it. */
export function carveSoft(s: Solid, by: Solid, k: Field, coarse?: number): Solid {
  const cut = flip(by);
  const f: Field = (x, y, z) => smax(s.f(x, y, z), cut.f(x, y, z), k(x, y, z));
  const strip: Field = (x, y, z) => Math.abs(s.f(x, y, z) - cut.f(x, y, z)) - k(x, y, z);
  return { f, faces: [...s.faces, ...cut.faces, { f, only: strip, coarse }] };
}
