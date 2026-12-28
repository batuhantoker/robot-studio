/** What a studio tool weighs on an arm, and how far its working end is past the flange, read off the tool as it is compiled in. */
import * as THREE from 'three';
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { fixedTool, ownTool } from '../../../cad/assembly/mjcf/own-tools';
import { buildRig, toolBody } from '../../../cad/assembly/mjcf/tool';
import { MaterialSet } from '../../../cad/materials/library';
import { sizeOn } from '../../../core/robot/effectors/products';
import type { EffectorKind } from '../../../core/robot/schema/types';

export interface ToolWeight {
  kg: number;
  /** Past the flange (m). */
  length: number;
}

const NOTHING: ToolWeight = { kg: 0, length: 0 };
/** A tool is the same in every size, so one of each kind says it for every arm: building one takes some 20 ms. */
const DRAWN = 0.1;
const drawn = new Map<EffectorKind, ToolWeight>();

/** Whether the arm's flange is free for one of the studio's tools. */
export const takesTool = (arm: string): boolean => !ownTool(arm) && !fixedTool(arm) && !!armFit(arm);

function drawnWeight(kind: EffectorKind): ToolWeight {
  const seen = drawn.get(kind);
  if (seen) return seen;
  const mats = new MaterialSet(), rig = buildRig(kind, DRAWN, mats);
  const xml = toolBody('tool', { limb: 0, body: '', pos: [0, 0, 0], quat: [1, 0, 0, 0] }, rig);
  const weight = { kg: Number(/\bmass="([\d.]+)"/.exec(xml)![1]), length: rig.reach };
  rig.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  mats.dispose();
  drawn.set(kind, weight);
  return weight;
}

export function toolWeight(arm: string, kind: EffectorKind | null): ToolWeight {
  if (!kind || !takesTool(arm)) return NOTHING;
  const { kg, length } = drawnWeight(kind), scale = sizeOn(kind, armFit(arm)!) / DRAWN;
  return { kg: kg * scale ** 3, length: length * scale };
}
