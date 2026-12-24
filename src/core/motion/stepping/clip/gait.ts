/** What a gait asks for: its timing, its steps, and how the body rides them. */
import type { FootArc } from '../foot';

/** A planted motion by cycle phase: its shares of `bob` and `bow`, weight moved toward the left foot (m), a lean that way (rad), and the arms, from hanging. */
export interface Script {
  sink(s: number): number;
  bend(s: number): number;
  weight?(s: number): number;
  lean?(s: number): number;
  arms?(s: number, q: number[]): void;
}

export interface Gait extends FootArc {
  period: number;
  /** Seconds of easing in from the starting pose. */
  lead: number;
  /** Cycle phase at which each leg lifts, in `body.parts` leg order, and the share of the cycle a foot spends in the air. */
  lifts: number[];
  air: number;
  /** Feet stand this far either side of the middle once stepped in (m), and the ZMP reaches this share of half a foot outboard of their centre mid-flight. */
  stance: number;
  outward: number;
  /** Knee flexion at mid-stance (rad), which sets how tall the body stands, and how far it sinks at each foot strike (m). */
  knee: number;
  dip: number;
  /** Hips turn toward the rising knee and shoulders against it, and the swing hip hikes as the trunk leans over the standing foot (rad). */
  hipTurn: number;
  shoulderTurn: number;
  hipRoll: number;
  /** Trunk pitched this far forward (rad), and the share of the fore-aft balance it takes so the pelvis can hold still. */
  lean: number;
  trunkShare: number;
  /** The shoulder-to-hand line swings this far forward and back of straight down (rad). */
  armForward: number;
  armBack: number;
  /** Hand held at this share of full stretch from the shoulder, a little closer at the front of the swing. */
  handShare: number;
  handFold: number;
  /** Arms carried this far out from the side, clear of the hips, and turned this far so the forearm points past the thigh (rad). */
  armOut: number;
  armTwist: number;
  /** How far below its starting height the body rides, as a share of the leg's height; a biped straightens up from there. */
  crouch?: number;
  /** With no foot lifting: how far the body sinks and rises once a cycle (m), the trunk bowing this far at the bottom (rad) and the arms coming up together. */
  bob?: number;
  bow?: number;
  /** With no foot lifting: the motion's own timing, in place of an even sink and rise. */
  script?: Script;
}

/** Moments a cycle is solved at. */
export const SAMPLES = 96;

export const wrap = (s: number) => ((s % 1) + 1) % 1;
/** Share of the cycle a foot is off the floor, and the phase it leaves it. */
export const flightOf = (g: Gait) => g.air * (1 - g.peel);
export const toeOff = (g: Gait, lift: number) => lift + g.air * g.peel;
/** The phase at which each foot is halfway through its flight. */
export const midFlight = (g: Gait) => g.lifts.map((l) => toeOff(g, l) + flightOf(g) / 2);
