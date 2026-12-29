/**
 * Collision-only MJCF of several robots: every body with a shape floats free, to be put where its own model
 * has it, and only shapes of different robots can touch. Never simulated.
 */
import type { BodyShape } from '../../collision/shape';
import { child, node, serialize } from '../format/xml';

/** Air (m) round every shape that counts as part of it: more than a drawn surface can stand out of its shape. */
export const SKIN = 0.001;

/** What moves as one in the model: a robot's body, or a jaw that moves on it. */
export interface TeamBody extends Pick<BodyShape, 'body' | 'on'> {
  robot: number;
  shapes: BodyShape[];
}

/** Bodies in the order the model numbers them: robot by robot. */
export const teamBodies = (robots: BodyShape[][]): TeamBody[] => robots.flatMap((shapes, robot) => {
  const bodies: TeamBody[] = [];
  for (const s of shapes) {
    const own = bodies.find((b) => b.body === s.body && b.on === s.on);
    if (own) own.shapes.push(s);
    else bodies.push({ robot, body: s.body, on: s.on, shapes: [s] });
  }
  return bodies;
});

export function teamMjcf(robots: BodyShape[][]): string {
  const root = node('mujoco', { model: 'team' });
  // Room to list the shapes that meet when up to five of the densest robots stand in one spot; without it MuJoCo throws.
  child(root, 'size', { memory: `${Math.min(24, Math.max(1, robots.length * (robots.length - 1)))}M` });
  // One contact is enough to know that two shapes touch.
  child(child(root, 'option'), 'flag', { multiccd: 'disable' });
  const asset = child(root, 'asset'), world = child(root, 'worldbody');
  /** By content, so that two of the same robot share them. */
  const meshes = new Map<string, string>();
  const meshOf = (points: Float32Array) => {
    const vertex = Array.from(points, (v) => +v.toFixed(6)).join(' '), known = meshes.get(vertex);
    if (known) return known;
    const name = `m${meshes.size}`;
    child(asset, 'mesh', { name, vertex });
    meshes.set(vertex, name);
    return name;
  };
  const everyone = (1 << robots.length) - 1;
  for (const { robot, shapes } of teamBodies(robots)) {
    const b = child(world, 'body');
    child(b, 'freejoint');
    child(b, 'inertial', { pos: '0 0 0', mass: '1', diaginertia: '1 1 1' });
    for (const s of shapes) child(b, 'geom', {
      type: 'mesh',
      mesh: meshOf(s.points),
      margin: String(SKIN),
      contype: String(1 << robot),
      conaffinity: String(everyone & ~(1 << robot)),
    });
  }
  return serialize(root);
}
