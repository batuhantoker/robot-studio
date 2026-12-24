/** Puts stand-ins into the table of kinds for those that aren't written yet; the real ones are used as soon as they are there. Import it before anything that reads the table. */
import { vi } from 'vitest';
import type { Kind } from '@/core/site/kind';

const filled = (there: readonly Kind[], more: readonly Kind[]): Kind[] => [...there, ...more.filter((k) => !there.some((o) => o.id === k.id))];

vi.mock('@/core/site/belts/all', async (original) => ({ BELTS: filled((await original<typeof import('@/core/site/belts/all')>()).BELTS, (await import('./line')).LINE) }));
vi.mock('@/core/site/machines/all', async (original) => ({ MACHINES: filled((await original<typeof import('@/core/site/machines/all')>()).MACHINES, [...(await import('./works')).TENDED, ...(await import('./line')).INLINE]) }));
vi.mock('@/core/site/people/all', async (original) => ({ PEOPLE: filled((await original<typeof import('@/core/site/people/all')>()).PEOPLE, (await import('./works')).WORKERS) }));
vi.mock('@/core/site/storage/all', async (original) => ({ STORAGE: filled((await original<typeof import('@/core/site/storage/all')>()).STORAGE, (await import('./works')).STORES) }));
