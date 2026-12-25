/** What the Pilot bar says of the hand being moved: what Space does with it, and what it holds or lacks. */
import type { HandReadout } from './view';

interface HandWords {
  label: string;
  title: string;
  /** Beside the key itself. */
  does: string;
  on: boolean;
  note: string;
}

export function handWords({ runs, running, far, closed, fingers, holding, why }: HandReadout): HandWords {
  if (runs) return { label: running ? 'Stop' : runs, title: 'Start or stop the tool (Space)', does: 'start, stop', on: !!running, note: running && far ? 'Bring the tip to a surface' : '' };
  return {
    label: closed ? 'Release' : fingers ? 'Grip' : 'Hold',
    title: fingers ? 'Close the hand on what it touches, or let go (Space)' : 'No fingers on this arm: it holds what it is pressed to, or lets go (Space)',
    does: fingers ? 'grip' : 'hold',
    on: closed,
    note: why ? why : holding ? `Holding the ${holding.toLowerCase()}` : closed ? 'Closed on nothing: move it onto a part' : 'Bring the hand to a part and grip',
  };
}
