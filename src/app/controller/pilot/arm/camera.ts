/** The camera on an arm in Pilot: framed on the work round its base, clear of the bar, and riding along when the base drives. */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import type { Viewport } from '../../../../scene/viewport/viewport';
import type { RobotSession } from '../../../robots/session';
import type { ArmTool } from './tool';

/** What the Pilot bar covers of the stage's foot (px). */
const DOCK = 84;
/** Radius framed round the base, as a share of the arm's length: most of a table's worth of work. */
const WORK = 0.5;

export class ArmCamera {
  constructor(private readonly viewport: Viewport, private readonly tool: ArmTool) {}

  /** The tool works low and close, right where the bar sits: frame that, clear of the bar. Phones keep their own insets. */
  frame(s: RobotSession, q: number[]): void {
    const { viewport, tool } = this, l = s.limbs[tool.limb], r = WORK * tool.length;
    if (!document.documentElement.classList.contains('mobile')) viewport.setInsets(DOCK, 0);
    const b = tool.toWorld(chainFrames(l.chain, limbQ(l, q)).origins[0]);
    viewport.fitBox(new THREE.Box3(new THREE.Vector3(b.x - r, b.y - r, b.z), new THREE.Vector3(b.x + r, b.y + r, b.z)));
  }

  exit(): void {
    if (!document.documentElement.classList.contains('mobile')) this.viewport.setInsets(0, 0);
  }

  /** Rides along with a driving base, so it stays in view. */
  ride(b: number[] | null, from: number[], to: number[]): void {
    if (!b || (from[b[0]] === to[b[0]] && from[b[1]] === to[b[1]])) return;
    const d = this.tool.toWorld([to[b[0]], to[b[1]], 0]).sub(this.tool.toWorld([from[b[0]], from[b[1]], 0]));
    const { camera, controls } = this.viewport.stage;
    camera.position.add(d);
    controls.target.add(d);
    controls.update();
  }
}
