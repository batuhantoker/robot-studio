/** What is known about the bases and arms a robot can be built from: measured on their models, or stated by their makers. */
import type { Quat } from '../../math/linear/transform';
import type { Vec3 } from '../../math/linear/vec';

/** A frame on a part's model, +z up: a deck's in the frame of `body`. */
export interface Seat {
  body: string;
  pos: Vec3;
  quat: Quat;
}

/** A base's free, flat top. Its frame sits where an arm usually stands, +x the way the robot drives. */
export interface Deck extends Seat {
  /** Free area, ahead by across, and its middle where that isn't the frame's (m). */
  size: [number, number];
  middle?: [number, number];
  /** The top is a pair of rails, so an arm needs a plate across them. */
  rails?: true;
  /** On legs, which step to catch what would tip wheels over. */
  legs?: true;
  /** Above the floor, standing (m). */
  height: number;
  /** How far the whole robot sticks out from the middle: ahead, behind, left and right (m). */
  span: [number, number, number, number];
  /** Where its wheels or feet meet the floor, x and y in the deck's frame, in order round the robot. */
  stance: [number, number][];
  /** Its own balance point in the deck's frame. */
  com: Vec3;
}

/**
 * An arm's underside. Its frame sits in the middle, +x the way the arm faces at home. It is given in the arm's own
 * world: `body` is the first body, and attaching keeps whatever offset that has there.
 */
export interface Foot extends Seat {
  /** Half the width of the plate it stands on, leaving out cables and boxes that stick out (m). */
  radius: number;
  /** Above the foot: the shoulder, and the highest the flange goes (m). */
  shoulder: number;
  top: number;
  /** The flange never points up, so a tool hangs from it. */
  hangs?: true;
  /** Stretched out level ahead, from the foot's upright axis: the flange, and the arm's own balance point (m). */
  reach: number;
  lean: number;
  /** What its casting, which stays when the arm turns, adds to that balance point: ahead and to the left (m). */
  cast: [number, number];
  /** How far round its first joint takes it from facing ahead, to the right and to the left (rad); left out when all the way. */
  turns?: [number, number];
  /** Pointing straight down: how far out the flange gets at each height above the foot, lowest first (m). The first and last are as low and as high as it goes. */
  down: [height: number, out: number][];
  /** Joint values to stand on a deck with, by name, where the model's own home won't do. */
  home?: Record<string, number>;
}

/** The maker's figures (kg), with where they are stated. */
export interface Rating {
  mass: number | null;
  /** On the deck while moving, or at the flange with the arm stretched out. */
  payload: number | null;
  /** The control box an arm needs along with it: the one for battery power, where its maker has one. */
  box?: number;
  /** Where the figures are stated, and the pages for those `source` leaves out. */
  source: string;
  also?: string[];
  /** For the user: what the figures leave open. */
  note?: string;
}

/** How fast an arm goes, as its maker or the model files for it state it. */
export interface Speeds {
  /** Each joint of its chain at the most: degrees a second, or millimetres where it slides. */
  joints: number[];
  /** Made to work beside people, without a fence. */
  cobot?: true;
  source: string;
}

export interface BasePart {
  id: string;
  deck: Deck;
  rating: Rating | null;
}

export interface ArmPart {
  id: string;
  foot: Foot;
  rating: Rating | null;
  speeds: Speeds | null;
}
