/** How a soft hand's motor pulls its fingers: every joint its tendon crosses takes a share of the torque. */
import type { ModelArrays } from '../runtime/arrays';

/** One joint a tendon crosses, and how much of the tendon's pull it takes. */
export interface Route {
  dof: number;
  scale: number;
}

/** What the plant knows of each robot joint; routing rewrites it for the one that stands in for a motor. */
interface Motors {
  inertia: number[];
  driven: boolean[];
  routes: Map<number, Route[]>;
}

/**
 * A lead joint off every limb is a soft hand's motor. Pushed alone it tears free of its fingers and spins away: equalities
 * are soft and scale with mass, and it weighs next to nothing. So torque goes where a tendon puts it, on every joint by its gearing.
 * Returns the leads, which must be left free to follow.
 */
export function routeTendons(
  m: ModelArrays,
  dofAdr: number[],
  lead: Map<number, { joint: number; ratio: number }>,
  followers: Set<number>,
  { inertia, driven, routes }: Motors,
): Set<number> {
  const slot = new Map(dofAdr.map((v, k) => [m.dof_jntid[v], k]));
  const rootOf = (j: number): { joint: number; gear: number } => {
    const up = lead.get(j);
    if (!up) return { joint: j, gear: 1 };
    const root = rootOf(up.joint);
    return { joint: root.joint, gear: root.gear * up.ratio };
  };
  const groups = new Map<number, { joint: number; gear: number }[]>();
  for (const j of lead.keys()) {
    const { joint: root, gear } = rootOf(j);
    if (!slot.has(root) && !followers.has(root) && gear !== 0) groups.set(root, [...(groups.get(root) ?? []), { joint: j, gear }]);
  }
  const routed = new Set<number>();
  for (const [root, tied] of groups) {
    const onLimb = tied.filter((t) => slot.has(t.joint));
    if (!onLimb.length) continue;
    const stand = onLimb.reduce((a, b) => (Math.abs(b.gear) > Math.abs(a.gear) ? b : a));
    const k = slot.get(stand.joint)!;
    const route = tied.map((t) => ({ dof: m.jnt_dofadr[t.joint], scale: t.gear / stand.gear }));
    const weight = route.reduce((sum, r) => sum + r.scale ** 2, 0);
    const massOn = (t: { joint: number }) => inertia[slot.get(t.joint) ?? k];
    inertia[k] = tied.reduce((sum, t, i) => sum + route[i].scale ** 2 * massOn(t), 0) / weight;
    driven[k] = true;
    routes.set(k, route);
    routed.add(root);
  }
  return routed;
}
