/** Everything the UI can change; panels read it, controllers react to it. */
import type { Kept } from '../../core/build/checks/measured';
import type { RobotBuild } from '../../core/build/recipe';
import type { Contact } from '../../core/collision/hull';
import type { EffectorKind, RobotSpec } from '../../core/robot/schema/types';
import type { Settings, Site } from '../../core/site/types';
import type { Vec3 } from '../../core/math/linear/vec';
import type { Pace, StopOpts } from '../../core/trajectory/plan';
import type { Look } from '../../scene/look/types';
import type { Surroundings } from '../../scene/stage/surroundings';
import type { Cut } from '../../scene/teardown/materials';
import type { Section } from '../../scene/teardown/section';

export type Mode = 'pose' | 'motion' | 'pilot' | 'ik' | 'trajectory' | 'physics' | 'workspace' | 'task' | 'stage';

/** Pick and place: spots on the floor, and which one the gizmo and floor clicks move. */
export interface TaskState {
  pick: Vec3 | null;
  place: Vec3 | null;
  moving: 'pick' | 'place';
  /** Height the spots were chosen for; a stage saved before it was kept has none. */
  z?: number;
}

export interface MotionState {
  preset: string | null;
  speed: number;
  size: number;
}
export type RightTab = 'live' | 'math' | 'analysis';

export interface LibraryEntry {
  id: string;
  title: string;
  group: 'preset' | 'cad' | 'mine' | 'prosthesis';
  subtitle: string;
  /** Movable DOF of the whole robot (all limbs, fingers). */
  dof: number;
  /** DOF of the chain the math follows, when it differs from `dof`. */
  chainDof: number;
  category: string;
  maker: string;
  tags: string[];
  /** No license that allows publishing it: kept on this machine only. */
  localOnly: boolean;
  spec?: RobotSpec;
  catalogId?: string;
  /** Editable twin of a CAD robot: its real meshes stay bound to the links. */
  twin?: TwinRef;
  /** Put together from a base, an arm and a tool of the library. */
  build?: RobotBuild;
  /** Only for the robot of one place on the stage: the tool it wears there, or null for none. */
  wears?: EffectorKind | null;
}

export interface TwinRef {
  catalogId: string;
  chainIndex: number;
  /** The source robot's name; twins saved before it have only the id. */
  title?: string;
}

export interface Overlays {
  frames: boolean;
  com: boolean;
  ellipsoid: boolean;
  trail: boolean;
  workspace: boolean;
  labels: boolean;
}

export type PendulumTask = 'swing' | 'free' | 'lab';
export type PendulumMotors = 'both' | 'shoulder' | 'elbow';

export interface PendulumStatus {
  task: PendulumTask;
  motors: PendulumMotors;
  /** How a swing-up is going. */
  phase: 'planning' | 'swinging' | 'balancing' | 'settling' | 'failed' | null;
}

export interface StudioState {
  library: LibraryEntry[];
  activeId: string;
  /** The entry whose robot the per-robot fields (`Parked`) belong to: one picked gets its own once it has loaded. Null when it has none yet. */
  fieldsOf: string | null;
  /** Limb (leg, arm) the math panel explains; every limb stays live. */
  focus: number;
  /** Draft spec being edited in the builder (null for CAD robots). */
  draft: RobotSpec | null;
  draftError: string | null;
  loading: string | null;
  /** Bumped whenever a robot session (and its assembly) finishes loading. */
  sessionVersion: number;
  /** What a search found the last built robot in control reaches, a moment after it came to stand on the stage. */
  reach: Kept | null;
  q: number[];
  mode: Mode;
  /** What the robot in control goes on with while the stage is built: null when it holds its pose, undefined in every other mode. */
  doing?: 'trajectory' | 'motion' | null;
  /** Whether it does its job on the stage that is built, in whatever mode, or is steered by hand; undefined where it has none. */
  duty?: 'on' | 'off';
  tab: RightTab;
  cut: Cut;
  look: Look;
  explode: number;
  isolate: string | null;
  /** Where the section view cuts; set to suit each robot as it loads. */
  section: Section;
  overlays: Overlays;
  /** IK target per limb; null leaves that limb free. */
  targets: (Vec3 | null)[];
  waypoints: number[][];
  /** Selected trajectory stop: the playhead holds on it and edits (gizmo, sliders) move it. */
  selectedStop: number | null;
  /** Per stop: pass through (via) or rest, and for how long; kept in step with `waypoints`. */
  stopOpts: StopOpts[];
  pace: Pace;
  duration: number;
  /** Whether the robots play. While the stage is built it follows `surroundings.motion`, by which everything there runs. */
  playing: boolean;
  motion: MotionState;
  /** Physics on a double pendulum; null on anything else. */
  pendulum: PendulumStatus | null;
  time: number;
  /** A video take of the trajectory is recording: playback runs once and stops at the end. */
  rendering: boolean;
  /** Backdrop and floor of the stage, saved in the browser. */
  surroundings: Surroundings;
  /** The stage the user builds, shown where `surroundings.environment` is 'built'. */
  site: Site;
  /** What is picked on it: items by their id, robots by their key. */
  picked: readonly string[];
  /** How many seconds of its time, and the robots', go by in one while it is built; in every other mode it runs in real time. */
  sitePace: number;
  touring: boolean;
  /** What the last slider or IK move ran into ("elbow ↔ floor"); null when nothing stopped it. */
  contact: string | null;
  /** What stopped playback, for as long as everyone stands where it stopped them. */
  stopped: Stop | null;
  /** Robots that touch each other as they stand; null when they are all clear. */
  touching: string | null;
  /** The check between robots has failed, so nothing keeps them apart. */
  unchecked: boolean;
  task: TaskState;
  /** Robots on the stage; the active one's state lives in the flat fields above. */
  scene: SceneRobot[];
  activeKey: string;
}

/** Who ran into what, by key: one robot into itself, the floor or a `thing` on the stage, or two into each other, each with its part. */
export interface Stop {
  robots: [string] | [string, string];
  contact: Contact;
  thing?: string;
}

/** Where a robot stands on the stage: metres, and radians about the vertical. */
export interface RobotBase {
  x: number;
  y: number;
  yaw: number;
}

/** The fields that belong to one robot, kept aside while another robot is active. */
export type Parked = Pick<StudioState, 'mode' | 'q' | 'focus' | 'waypoints' | 'stopOpts' | 'pace' | 'duration' | 'targets' | 'task' | 'motion' | 'selectedStop'>;

export interface SceneRobot {
  /** One placement; the same library entry can stand on the stage twice. */
  key: string;
  entryId: string;
  /** In the stage frame, never relative to the active robot. */
  base: RobotBase;
  /** Null for the active robot, and for one that hasn't been driven yet. */
  parked: Parked | null;
  /** The job it has on the stage that is built, and the height it stands at there. */
  set?: Settings;
}
