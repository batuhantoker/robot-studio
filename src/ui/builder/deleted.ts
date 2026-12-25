/** Says for a few seconds which robot was deleted, with a way back. */
import { noteLine } from '../widgets/note';

export function deletedNote(host: HTMLElement): (gone: { title: string; undo(): void }) => void {
  const note = noteLine(host, 'deleted');
  return ({ title, undo }) => note(`${title} is deleted.`, { label: 'Undo', run: undo });
}
