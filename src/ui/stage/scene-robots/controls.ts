/** What the scene offers the panel: its robots, what each is doing, and what can be done with them. */
import type * as THREE from 'three';
import type { EffectorKind } from '../../../core/robot/schema/types';
import type { State } from '../../../core/site/run/behaviour';
import type { Base } from '../../../scene/overlays/handles/base-gizmo';

export interface SceneRobotView {
  key: string;
  name: string;
  base: Base;
  active: boolean;
}

export interface Doing {
  label: string;
  /** Moves with the stage's play button. */
  plays: boolean;
  /** How it gets on, for one that has a job on the stage. */
  state?: State;
}

/** What a robot could do on the stage that is built. */
export interface Skill {
  /** What its tool is good for there: to hold things, to work on parts all over, or to join the sheets of a car. */
  does: 'holds' | 'covers' | 'welds' | null;
  /** What is on its flange, null when that is bare; left out where it can't have another at its place. */
  tool?: EffectorKind | null;
  /** It is put together from parts, and its tool is one of them. */
  built?: true;
  /** It is bolted down, so it can be on a stand as well. */
  stands: boolean;
}

/** Bases are in metres and radians, in the stage frame. */
export interface SceneControls {
  robots(): SceneRobotView[];
  /** Null when it holds its pose. */
  doing(key: string): Doing | null;
  /** Null while it isn't loaded. */
  skill(key: string): Skill | null;
  /** Fit another tool to a robot at its place, or none. */
  equip(key: string, kind: EffectorKind | null): void;
  /** The contact that stopped playback, robots named, for as long as it holds; `pair` when two of them met. */
  stopped(): { contact: string; pair: boolean } | null;
  /** Everyone back to the beginning. */
  restart(): void;
  /** Most robots the page can hold at once (MuJoCo's memory). */
  cap(): number;
  /** Null once added, else why not (memory can run out below the cap). */
  add(entryId: string): string | null | Promise<string | null>;
  remove(key: string): void;
  activate(key: string): void;
  /** Moves a robot live without saving; `setBase` saves. */
  previewBase(key: string, base: Base): void;
  setBase(key: string, base: Base): void;
  frameAll(): void;
  /** Room the open panel takes on the right of the stage (px), so the view centres beside it. */
  inset(right: number): void;
  robotAt(clientX: number, clientY: number): string | null;
  robotRoot(key: string): THREE.Object3D | null;
  onChange(fn: () => void): void;
  /** What a robot is doing, whether the stage plays, or what touches has changed. */
  onStatus(fn: () => void): void;
}

export const activeKey = (scene: SceneControls): string | null => scene.robots().find((r) => r.active)?.key ?? null;
