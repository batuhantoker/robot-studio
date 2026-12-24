/** A right hand's grip reflected for the left one: where the object sits, where its stand goes, which motors take it. */
import type { Mat3 } from '../../math/linear/mat3';
import type { Transform } from '../../math/linear/transform';
import type { Vec3 } from '../../math/linear/vec';
import type { Grasp } from './types';

const mirrorPose = ({ p, R }: Transform): Transform => ({
  p: [-p[0], p[1], p[2]],
  R: [R[0], -R[1], -R[2], -R[3], R[4], R[5], -R[6], R[7], R[8]] as Mat3,
});

/** The same grip on the other hand: the object and stand reflected, the motors renamed by `rename`. */
export function mirrored(g: Grasp, rename: (motor: string) => string = (n) => n): Grasp {
  const names = (t?: Record<string, number>) => t && Object.fromEntries(Object.entries(t).map(([n, v]) => [rename(n), v]));
  const flip = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  return {
    ...g,
    at: mirrorPose(g.at),
    stand: { ...g.stand, at: flip(g.stand.at), side: -g.stand.side, posts: g.stand.posts && [flip(g.stand.posts[0]), flip(g.stand.posts[1])] },
    open: names(g.open),
    digits: Object.fromEntries(Object.entries(g.digits).map(([k, d]) => [k, { set: names(d.set), close: names(d.close), stop: names(d.stop) }])),
  };
}
