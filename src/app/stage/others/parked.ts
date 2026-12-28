/** The per-robot slice of the studio state, kept aside while another robot is active. */
import type { Mode, Parked, StudioState } from '../../state/types';

// A Record so the compiler insists every Parked field is listed here.
const FIELDS: Record<keyof Parked, true> = {
  mode: true, q: true, focus: true, waypoints: true, stopOpts: true, pace: true, duration: true, targets: true, task: true, motion: true, selectedStop: true,
};

/** What a robot left like this goes on with on the stage clock; null when it holds its pose. One left before it had loaded has none, and nothing to go on with. */
export const goesOn = (p: Pick<Parked, 'mode' | 'q'> | null): 'trajectory' | 'motion' | null =>
  (p?.q.length && (p.mode === 'trajectory' || p.mode === 'motion') ? p.mode : null);

/** What the robot in control does: its mode, or what it goes on with while the stage is built. One at its work does that in every mode. */
export const acting = (s: Pick<StudioState, 'mode' | 'doing' | 'duty'>): Mode => (s.duty === 'on' ? 'stage' : s.mode === 'stage' && s.doing ? s.doing : s.mode);

/** Modes with something to watch, which starts when they are entered. */
export const starts = (mode: Mode): boolean => mode === 'trajectory' || mode === 'motion' || mode === 'task' || mode === 'physics';

/** What is set to enter a mode. One at its work goes on with that. */
export const entering = (s: StudioState, mode: Mode): Partial<StudioState> => ({ mode, playing: (s.duty !== 'on' && starts(mode)) || othersPlay(s) });

/** The mode a robot is in once its joints are set by hand: these two show it whatever its pose. */
export const byHand = (mode: Mode): Mode => (mode === 'workspace' || mode === 'stage' ? mode : 'pose');

/** Whether the stage plays on for the others once the robot in control holds a pose. */
export const othersPlay = (s: StudioState): boolean => s.playing && s.scene.some((r) => r.key !== s.activeKey && goesOn(r.parked));

/** Where a robot starts; the studio fills in its home pose and default path when it loads. */
export const freshRobot = (): Parked => ({
  mode: 'pose', q: [], focus: 0, waypoints: [], stopOpts: [], pace: 'even', duration: 6, targets: [], selectedStop: null,
  task: { pick: null, place: null, moving: 'pick' },
  motion: { preset: null, speed: 1, size: 1 },
});

/** The fields of the robot in control, which stays in the pose `q`. One picked and yet to load has none of its own. */
export const park = (s: StudioState, q = s.q): Parked =>
  s.fieldsOf === s.activeId ? { ...(Object.fromEntries((Object.keys(FIELDS) as (keyof Parked)[]).map((k) => [k, s[k]])) as Parked), mode: acting(s), q } : freshRobot();

/** A robot's fields as it takes control, with `tool` the mode in use so far: one that runs goes on, any other holds its pose. */
export function resumed(parked: Parked | null, tool: Mode): Parked & Pick<StudioState, 'doing'> {
  const p = parked ?? freshRobot(), on = goesOn(parked), building = tool === 'stage';
  const mode = building ? tool : on ?? (parked && starts(tool) ? 'pose' : tool);
  // A selected stop, or the pins of an earlier IK visit, would pull the robot back to them.
  return { ...p, mode, doing: building ? on : undefined, selectedStop: null, targets: mode === 'ik' ? p.targets : [] };
}

export const isParked = (p: unknown): p is Parked =>
  !!p && typeof p === 'object' && (['q', 'waypoints', 'stopOpts', 'targets'] as const).every((k) => Array.isArray((p as Parked)[k]));
