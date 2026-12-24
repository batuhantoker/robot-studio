/** Keeps the arm of a robot that drives out of the robot and the floor: it may slide along what it touches and part from it, but never go deeper. */
import { enforceLimits } from '../../../../core/chain/limbs/limits';
import { type Contact, contactText } from '../../../../core/collision/hull';
import { guardMove, probeSteps } from '../../../../core/collision/move';
import type { Jog } from '../../../collision/jog';
import { stopper } from '../../../collision/touched';
import type { RobotSession } from '../../../robots/session';

/** How finely (m) it is told how deep an arm is in something, and from where on (m) it may go any way: the way out can lead further in at first. */
const FINE = 0.0005, BURIED = 0.016;
/** How far (m) legs or steered wheels may press into an arm at rest; two looks at one pose can differ by a few tenths of a millimetre. */
const PRESS = 0.001;

/** What touches at `q` where `slack` (m) more than usual is let pass. */
function touch({ collision }: RobotSession, q: number[], slack: number): Contact | null {
  if (!collision) return null;
  const { opts } = collision, { tol } = opts;
  opts.tol = tol + slack;
  const hit = collision.hit(q);
  opts.tol = tol;
  return hit;
}

export class Guard {
  /** How much deeper than usual the arm is let be (m): about as deep as it was when it was taken up, and less as it gets out. */
  private slack = 0;

  /** Take the arm up where it is. */
  enter(s: RobotSession, q: number[]): void {
    this.slack = Infinity;
    this.tighten(s, q);
  }

  /** Whether the arm may be moved to a pose. */
  clear = (s: RobotSession, q: number[]): boolean => !touch(s, q, this.slack);

  /** What would press into the arm as something else moves to `q`. */
  pressed = (s: RobotSession, q: number[]): Contact | null => touch(s, q, this.slack + PRESS);

  /** As far toward a pose as there is room. */
  jog = (s: RobotSession, from: number[], to: number[]): Jog => {
    const start = enforceLimits(s.joints, from), near = (q: number[]) => s.neighbours?.(q) ?? [], stops = stopper(near(start));
    const probe = (q: number[]) => (q === start ? null : touch(s, q, this.slack) ?? stops(near(q)));
    const { q, contact } = guardMove<Contact>(probe, start, to, probeSteps(s.joints.map((j) => j.type)));
    this.tighten(s, q);
    return { q, contact: contact && contactText(contact) };
  };

  private tighten(s: RobotSession, q: number[]): void {
    while (this.slack) {
      const less = this.slack > BURIED ? BURIED : this.slack > FINE ? this.slack / 2 : 0;
      if (touch(s, q, less)) return;
      this.slack = less;
    }
  }
}
