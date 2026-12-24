/** Looks that show all of a built stage, or some of what stands there, in what the panels leave of the picture. */
import * as THREE from 'three';
import { solidBox } from '../../../cad/common/lowest';
import type { SiteView } from '../../site/view';
import type { Stage } from '../../stage/renderer';
import { DOWN, type Frame, LENS, type Look, boxIn, corners, fitted } from './look';
import type { Rig } from './rig';

/** What is on the stage besides the site, and what is over it. */
export interface Company {
  robots(): THREE.Object3D[];
  /** Share of the canvas that panels leave uncovered, by width and height. */
  room(): { x: number; y: number };
}

export type Side = Pick<Look, 'turn' | 'lift'>;

/** A lens so long that nothing leans, as half its angle's tangent. */
const LONG = 1e-3;
/** The two sides to look straight down from: +y runs up the picture, or +x does. */
const SIDES = [-Math.PI / 2, Math.PI];
/** A view of the whole place is lifted at least so far (rad), or what stands in front hides the rest. */
const LIFTED = 0.4;

export class Fits {
  constructor(private readonly rig: Rig, private readonly stage: Pick<Stage, 'camera'>, private readonly site: Pick<SiteView, 'group' | 'boxes'>, private readonly company: Company) {}

  /** What is free of panels. */
  get frame(): Frame {
    const { aspect, zoom } = this.stage.camera, { x, y } = this.company.room();
    return { wide: (aspect * x) / zoom, high: y / zoom };
  }

  /** All of the points, with `air` times the room they need, from one side or straight above. */
  look(points: readonly THREE.Vector3[], { turn, lift }: Side, air = 1): Look {
    const { down } = this.rig, look = fitted(points, down === null ? { turn, lift, lens: LENS } : { turn: down, lift: DOWN, lens: LONG }, this.frame);
    return this.rig.within({ ...look, size: look.size * air });
  }

  /** All of the place, robots and the floor round them included. */
  whole({ turn, lift }: Side): () => Look {
    const points = this.everything(), side = { turn, lift: Math.max(lift, LIFTED) };
    return () => this.look(points, side);
  }

  /** The side to look straight down from, which lays the longer side of the place along that of the picture, and how much is seen then. */
  above(): { turn: number; size: number } {
    const all = this.everything(), [y, x] = SIDES.map((turn) => ({ turn, size: fitted(all, { turn, lift: DOWN, lens: LONG }, this.frame).size }));
    return x.size < 0.8 * y.size ? x : y;
  }

  private everything(): THREE.Vector3[] {
    const { group, boxes } = this.site, robots = this.company.robots().map((r) => boxIn(group, solidBox(r)));
    return [...boxes, ...this.rig.floors(), ...robots].flatMap(corners);
  }
}
