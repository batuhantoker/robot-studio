/** A humanoid's hands in Pilot: moves on offer while it is driven, and none once something else is. */
import { describe, expect, it } from 'vitest';
import type { PilotRig } from '@/app/controller/pilot/ground/rig';
import { HandPilot } from '@/app/controller/pilot/hands/pilot';
import type { PilotInput } from '@/app/controller/pilot/input';
import type { RobotSession } from '@/app/robots/session';
import type { Viewport } from '@/scene/viewport/viewport';
import { humanoid } from '../../../../support/humanoid';

describe('hands in Pilot', () => {
  it('are offered to a humanoid, and are gone when the next robot has none', () => {
    const { robot, q0 } = humanoid(), session = { ...robot, home: q0, category: 'humanoid', rigs: [] } as unknown as RobotSession;
    const hands = new HandPilot({} as Viewport, {} as PilotInput, () => {});
    hands.enter(session, { drive: { kind: 'legs' }, ready: q0 } as unknown as PilotRig);
    hands.play('wave');
    expect(hands.playing()).toBe('wave');
    expect(hands.state()).toMatchObject({ side: 1, closed: false });
    hands.forget();
    hands.play('wave');
    expect([hands.actions(), hands.playing(), hands.state()]).toEqual([[], null, null]);
  });
});
