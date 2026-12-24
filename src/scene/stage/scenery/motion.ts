/** Motion curves for the settings' moving parts: easing, repeating cycles, spinning rotors and blinking lamps. */
export const clamp01 = (u: number) => Math.min(Math.max(u, 0), 1);
/** Smoothstep: starts and stops at rest. */
export const ease = (u: number) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
/** Time into a repeating cycle of `period` seconds. */
export const cycle = (t: number, period: number) => ((t % period) + period) % period;

/** Angle turned by a rotor that ramps up over `up` s, runs `run` s at `peak` rad/s, ramps down over `down` s, then rests `rest` s. */
export function spin(t: number, peak: number, up: number, run: number, down: number, rest: number): number {
  const period = up + run + down + rest;
  const turn = peak * (up / 2 + run + down / 2);
  const x = cycle(t, period);
  let a: number;
  if (x < up) a = (peak * x * x) / (2 * up);
  else if (x < up + run) a = peak * (up / 2 + x - up);
  else if (x < up + run + down) {
    const u = x - up - run;
    a = peak * (up / 2 + run + u - (u * u) / (2 * down));
  } else a = turn;
  return Math.floor(t / period) * turn + a;
}

/** A blink that is on for `duty` of each `period`. */
export const blink = (t: number, period: number, duty = 0.5) => (cycle(t, period) < period * duty ? 1 : 0);
