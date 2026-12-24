/** Where a robot's balance point gets to when its arm stretches out, against the edges of the ground it stands on. */
import { type P2, convexHull } from '../../math/planar/hull';

const G = 9.81;
/**
 * A hard stop or turn (m/s²): what ROS navigation allows a mobile base along and across unless told otherwise,
 * https://raw.githubusercontent.com/ros-planning/navigation/noetic-devel/base_local_planner/cfg/BaseLocalPlanner.cfg
 */
const JOLT = 2.5;

/** A weight on the robot: where it is with the arm folded, how far out the arm takes it, and its height above the floor. */
export interface Mass {
  kg: number;
  at: P2;
  out: number;
  up: number;
}

/** The balance point against one edge of the stance, the arm stretched out straight at that edge (m). */
export interface Stand {
  /** Out over the edge, at a right angle to it. */
  normal: P2;
  /** What it all weighs (kg). */
  kg: number;
  /** To the edge with the arm folded, what stretching out takes off that, and what a jolt takes off as well. */
  room: number;
  out: number;
  jolt: number;
}

export const margin = (s: Stand, jolted = false): number => s.room - s.out - (jolted ? s.jolt : 0);

/** One for each edge. The arm moves the balance point equally far whichever way it points, so straight at an edge is the worst it can do there. */
export function standing(stance: P2[], masses: Mass[]): Stand[] {
  const kg = masses.reduce((s, m) => s + m.kg, 0);
  const mean = (of: (m: Mass) => number) => masses.reduce((s, m) => s + m.kg * of(m), 0) / kg;
  const x = mean((m) => m.at[0]), y = mean((m) => m.at[1]);
  const out = mean((m) => m.out), jolt = (JOLT / G) * mean((m) => m.up);
  return convexHull(stance).map((a, i, corners) => {
    const b = corners[(i + 1) % corners.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const normal: P2 = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
    return { normal, kg, room: normal[0] * (a[0] - x) + normal[1] * (a[1] - y), out, jolt };
  });
}

/** The most it holds without tipping (kg), rounded down, when it stands `empty` but not with `load`: the moment about an edge changes evenly with the load. */
export function holds(empty: Stand[], full: Stand[], load: number): number {
  const most = Math.min(...full.map((f, i) => {
    const before = empty[i].kg * margin(empty[i]), after = f.kg * margin(f);
    return after < 0 ? (load * before) / (before - after) : load;
  }));
  const step = most < 1 ? 100 : most < 10 ? 10 : 1;
  return Math.floor(most * step) / step;
}
