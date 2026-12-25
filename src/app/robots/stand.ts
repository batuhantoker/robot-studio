/** Arms that are bolted to a stand instead of the floor. */
import type { RobotSession } from './session';

/** Put it on a stand this high (m): whoever asks for its floor finds it that much lower. False when it is on one already; what drives or walks stays on the floor. */
export function raise({ base, assembly, collision }: RobotSession, high = 0): boolean {
  const by = (base === 'fixed' ? high : 0) - (assembly.stand ?? 0), floor = collision?.opts.floor;
  if (!by) return false;
  assembly.stand = (assembly.stand ?? 0) + by;
  assembly.floorZ -= by;
  if (floor) floor.z -= by;
  return true;
}
