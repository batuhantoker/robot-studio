/** Lines on the floor along a path: a marked way for people, or a crossing. */
import type { Kind, Solid } from '../kind';
import type { Path, Setting } from '../types';

export interface LaneSet extends Record<string, Setting> {
  /** Between its lines. */
  width: number;
  style: string;
  color: string;
}

/** Of a painted line, and how high a mark counts when it is clicked (m). */
export const LINE = 0.1, MARK = 0.004;

/** The colours of paint on the floor, and their names. */
export const MARKING = [['yellow', 'Yellow'], ['white', 'White'], ['blue', 'Blue'], ['red', 'Red'], ['green', 'Green']] as const;

/** Its corners, ending exactly where it starts when it leads back there. */
export function round(path: Path): { corners: Path; closed: boolean } {
  const [a, b] = [path[0], path[path.length - 1]], closed = path.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2;
  return { corners: closed ? [...path.slice(0, -1), a] : path, closed };
}

export const lane: Kind<LaneSet, undefined> = {
  id: 'lane',
  group: 'building',
  label: 'Floor line',
  hint: 'A marked way for people',
  fields: {
    width: { type: 'number', label: 'Width', min: 0.6, max: 4, step: 0.05, start: 1, unit: 'm' },
    style: { type: 'choice', label: 'Marked by', options: [['lines', 'Two lines'], ['zebra', 'Crossing stripes']], start: 'lines' },
    color: { type: 'choice', label: 'Colour', options: MARKING, start: 'yellow' },
  },
  path: [[-2, 0], [2, 0]],
  solids({ set: { width, style }, path }) {
    const { corners } = round(path), wide = width + (style === 'lines' ? 2 * LINE : 0);
    return corners.slice(1).map(([x, y], i): Solid => {
      const [u, v] = corners[i];
      return { part: 'floor line', shape: 'box', at: { x: (x + u) / 2, y: (y + v) / 2, yaw: Math.atan2(y - v, x - u), z: 0 }, size: [Math.hypot(x - u, y - v), wide, MARK], mark: true };
    });
  },
};
