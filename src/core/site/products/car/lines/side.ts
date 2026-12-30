/** Where the panels of the car's left side meet, and the edges of its lamps and arches; the right side is its mirror. */
import type { Vec3 } from '../../../../math/linear/vec';
import { type Stretch, above, behind, flank, nose, piece, stretch, tail } from '../body/path';
import { WHEEL } from '../body/surface';

/** Heights of the lowest edge of the sides, and of the doors (m). */
export const SILL = 0.03, DOOR = 0.085;

/** A point on the edge of a wheel arch, so many degrees from ahead, over the top. */
export const arch = (x: number, degrees: number): Vec3 => {
  const a = (degrees * Math.PI) / 180;
  return flank(x + WHEEL.arch * Math.cos(a), WHEEL.z + WHEEL.arch * Math.sin(a));
};
/** Where an arch meets the sill, down at the back of the front wheel and the front of the rear one. */
export const FOOT = (Math.asin((WHEEL.z - SILL) / WHEEL.arch) * 180) / Math.PI;

/** The upper edge of the front lamp, from the wing round to the bonnet, and where on it the bonnet begins. */
const tip = flank(1.575, 0.612), eye = nose(25, 0.603), upper = stretch(tip, nose(60, 0.632), nose(50, 0.641), nose(41, 0.636), nose(32, 0.62), eye), LAMP = 0.47;

const corner = {
  /** Under the front pillar, where wing, door and pillar meet; and the same at the foot of the windscreen. */
  pillar: flank(0.765, 0.806), screen: above(0.81, 0.705),
  /** Of the windscreen above, and of the roof behind. */
  top: above(0.205, 0.545), back: above(-1.462, 0.516),
  /** Between the doors, at the windows' lower edge and above. */
  belt: flank(-0.15, 0.819), between: flank(-0.205, 1.169),
  /** Of the rear door, above and at the windows' lower edge. */
  rear: flank(-1.1, 1.146), quarter: flank(-1.232, 0.862),
  /** Of the bonnet, before the windscreen and at the lamp. */
  cowl: above(0.892, 0.716), lamp: upper(LAMP),
  /** Ends of the front lamp: on the wing, and by the bonnet above and below. */
  tip, eye, under: nose(25.5, 0.562),
  /** Where wing, bumper and lamp meet. */
  cheek: flank(1.7, 0.512),
  /** Of the tailgate: at the windows' lower edge, over and under the lamp. */
  hip: behind(0.668, 0.848), over: behind(0.642, 0.722), below: behind(0.628, 0.552),
  /** Ends of the rear lamp and of the rear bumper on the side. */
  point: flank(-1.688, 0.688), heel: flank(-1.772, 0.512),
};
export { corner as CORNERS };

export const LINES = {
  /** Where the wings stand on the sill, before the front door and behind the rear one. */
  footFront: stretch(flank(0.8, SILL), flank(0.8, DOOR)),
  footRear: stretch(flank(-0.922, SILL), flank(-0.922, DOOR)),
  /** Under the doors, each from its front corner to its rear one. */
  sillFront: stretch(flank(0.8, DOOR), flank(0.33, DOOR), flank(-0.13, DOOR)),
  sillRear: stretch(flank(-0.13, DOOR), flank(-0.53, DOOR), flank(-0.922, DOOR)),
  /** Before the front door. */
  front: stretch(flank(0.8, DOOR), flank(0.8, 0.3), flank(0.806, 0.5), flank(0.822, 0.655), flank(0.808, 0.752), corner.pillar),
  /** Over the doors: along the front pillar, the roof, and down behind the rear window. */
  pillar: stretch(corner.pillar, flank(0.7, 0.866), flank(0.6, 0.936), flank(0.44, 1.032), flank(0.26, 1.116)),
  overFront: stretch(flank(0.26, 1.116), flank(0.1, 1.151), corner.between),
  overRear: stretch(corner.between, flank(-0.5, 1.178), flank(-0.85, 1.171), corner.rear),
  behind: stretch(corner.rear, flank(-1.2, 1.088), flank(-1.243, 0.99), corner.quarter),
  /** Behind the rear door, up along the arch. */
  rear: stretch(flank(-0.922, DOOR), flank(-0.928, 0.2), flank(-0.966, 0.36), flank(-1.04, 0.5), flank(-1.138, 0.63), flank(-1.205, 0.75), corner.quarter),
  /** Between the doors, up to the windows and on. */
  doors: stretch(flank(-0.13, DOOR), flank(-0.134, 0.4), corner.belt),
  post: stretch(corner.belt, flank(-0.176, 1), corner.between),
  /** On from the windscreen to the bonnet; beside the windscreen, from its foot up. */
  gutter: stretch(corner.screen, corner.cowl),
  screen: stretch(corner.screen, above(0.64, 0.677), above(0.48, 0.633), above(0.32, 0.583), corner.top),
  /** Along the roof, and down beside the tailgate. */
  roof: stretch(corner.top, above(0, 0.54), above(-0.3, 0.532), above(-0.7, 0.528), above(-1.1, 0.525), corner.back),
  hatch: stretch(corner.back, behind(0.566, 1.1), behind(0.612, 1), behind(0.652, 0.905), corner.hip),
  hip: stretch(corner.hip, behind(0.662, 0.785), corner.over),
  inner: stretch(corner.over, behind(0.633, 0.64), corner.below),
  /** Beside the bonnet, from the windscreen to the lamp. */
  bonnet: stretch(corner.cowl, above(1.2, 0.708), above(1.5, 0.686), corner.lamp),
  /** The front lamp from above, from the wing to the bonnet, and from below. */
  brow: piece(upper, 0, LAMP),
  lash: piece(upper, LAMP, 1),
  lid: stretch(corner.under, nose(38, 0.532), nose(50, 0.512), corner.cheek),
  cheek: stretch(corner.cheek, flank(1.63, 0.545), corner.tip),
  /** The rear lamp: above, and below as far as the bumper goes with it. */
  crown: stretch(corner.over, tail(50, 0.722), corner.point),
  jaw: stretch(corner.point, flank(-1.745, 0.6), corner.heel),
  floor: stretch(corner.heel, tail(50, 0.507), corner.below),
} satisfies Record<string, Stretch>;
