/** What a robot is asked to lift, up and down in steps that suit the weight. */

/** From this weight on (kg), in steps of so much. */
const STEPS: [from: number, step: number][] = [[100, 20], [50, 10], [20, 5], [10, 1], [1, 0.5], [0, 0.1]];
const MOST = 1000;

const stepAt = (kg: number): number => STEPS.find(([from]) => kg >= from)![1];
const round = (kg: number): number => Math.round(kg * 1000) / 1000;

/** On to the next weight in the row of its step. */
export function stepLoad(kg: number, up: boolean): number {
  // Going down from 10 kg the steps are already those below it.
  const step = stepAt(up ? kg + 1e-9 : Math.max(0, kg - 1e-9));
  const at = kg / step, next = up ? Math.floor(at + 1e-6) + 1 : Math.ceil(at - 1e-6) - 1;
  return Math.min(Math.max(round(next * step), 0), MOST);
}
