/** Where robots stand, as the file of a stage has it. */
import { type Place, fileOf } from '@/core/site/file/write';
import type { Site } from '@/core/site/types';

export function spotOf(site: Site, key: string): { place: Place; stand: number } {
  const { place, stand } = fileOf(site).robots![key]!;
  return { place: place!, stand: Number(stand) };
}

/** For two columns of a table. */
export const spotCells = ({ place, stand }: ReturnType<typeof spotOf>): string[] => [JSON.stringify(place).replaceAll(',', ', '), stand ? `${stand.toFixed(1)} m` : ''];
