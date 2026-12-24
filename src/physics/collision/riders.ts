/** Contacts between a robot and what stands on it, in one model. */
import { type GeomInfo, readGeoms, visibleGeom } from '../extract/geoms';
import type { ModelHandle } from '../model/handle';
import { arrays } from '../runtime/arrays';

/** Contact group no model in the library uses. */
const RIDER = 1 << 24;

/**
 * What stands on the first robot can hit it, whatever contact groups the two were written with. Each stays as blind
 * to itself as it was. One with no collision shapes at all is met by what is drawn of it.
 */
export function letMeet(h: ModelHandle, owner: number[]): void {
  const m = arrays(h.model), geoms = readGeoms(h), solid = (g: GeomInfo) => !!(m.geom_contype[g.id] || m.geom_conaffinity[g.id]);
  for (const riding of [false, true]) {
    const own = geoms.filter((g) => owner[g.body] > 0 === riding), hull = own.filter(solid);
    // The broad phase reads flags per body, compiled from the geoms'.
    const [geom, body] = riding ? [m.geom_contype, m.body_contype] : [m.geom_conaffinity, m.body_conaffinity];
    for (const g of hull.length ? hull : own.filter(visibleGeom)) {
      geom[g.id] |= RIDER;
      body[g.body] |= RIDER;
    }
  }
}
