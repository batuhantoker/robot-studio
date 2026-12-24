/** What the Pilot bar shows of a flight: speed, height and heading, where the course stands, and why the craft does what it was not asked to. */
import { FixedWing } from '../../../../core/flight/fixed-wing';
import { Rotorcraft } from '../../../../core/flight/rotorcraft';
import type { FlightWorld } from '../../../../scene/flight/world';
import type { FlightCamera } from './camera';

export interface FlightState {
  wing: boolean;
  camera: FlightCamera;
  /** Ground speed (m/s), height over the ground (m), compass heading (deg), throttle (0..1, fixed wing). */
  speed: number;
  height: number;
  heading: number;
  throttle: number | null;
  phase: 'grounded' | 'lifting' | 'landing' | 'flying';
  gate: number;
  gates: number;
  lap: number | null;
  last: number | null;
  best: number | null;
  /** Why the craft is doing something it was not asked to, if it is. */
  note: string | null;
}

export function flightState(m: Rotorcraft | FixedWing, world: FlightWorld, camera: FlightCamera, fenced: boolean): FlightState {
  const c = m.c, course = world.course;
  const ground = world.groundAt(c.p[0], c.p[1]);
  const wing = m instanceof FixedWing;
  const phase = m instanceof Rotorcraft ? m.state : c.airborne ? 'flying' : 'grounded';
  const note = fenced ? 'At the edge of the map: turning back'
    : wing && m.terrain ? 'Pulling up over rising ground'
      : wing && m.slow ? 'Slow: add throttle or lower the nose'
        : null;
  return {
    wing, camera,
    speed: wing ? m.speed : Math.hypot(c.v[0], c.v[1], c.v[2]),
    height: Math.max(0, c.p[2] - m.spec.gear - ground),
    heading: (((90 - (c.yaw * 180) / Math.PI) % 360) + 360) % 360,
    throttle: wing ? m.throttle : null,
    phase, gate: course.next, gates: course.gates.length, lap: course.lapTime, last: course.last, best: course.best, note,
  };
}
