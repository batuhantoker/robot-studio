/** Contacts of the last mj_collision. */
import type { MjData } from '@mujoco/mujoco';

export function eachContact(data: MjData, fn: (g1: number, g2: number, dist: number) => void): void {
  if (!data.ncon) return;
  // `contact` and each get() are embind copies on the WASM heap; free them or every probe leaks.
  const all = data.contact;
  try {
    for (let i = 0; i < all.size(); i++) {
      const c = all.get(i);
      if (!c) continue;
      fn(c.geom1, c.geom2, c.dist);
      c.delete();
    }
  } finally {
    all.delete();
  }
}

const CONTACT_FULL = 1;

/** How many contacts found no room in the arena, over the life of `data`. */
export function dropped(data: MjData): number {
  // `warning` belongs to the data, unlike `contact`: only what get() returns is a copy to free.
  const full = data.warning.get(CONTACT_FULL)!, n = full.number;
  full.delete();
  return n;
}
