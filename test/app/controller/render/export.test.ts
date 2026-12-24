/** The file of a trajectory goes by the name its robot has in the library now. */
import { expect, it, vi } from 'vitest';
import { exportTrajectory } from '@/app/controller/render/export';
import { openStudio } from '../../../support/studio';

const files = vi.hoisted(() => [] as [name: string, text: string][]);
vi.mock('@/ui/dom/download', async (original) => ({ ...(await original<object>()), download: (name: string, text: string) => void files.push([name, text]) }));

it('also after it was given another one', async () => {
  const { studio, store } = await openStudio('ur5e');
  store.state.library.find((e) => e.id === store.state.activeId)!.title = 'Night porter';
  expect(exportTrajectory(studio.session, store.state, 'json', 50)).toBeNull();
  expect(files[0][0]).toBe('Night_porter-trajectory.json');
  expect(JSON.parse(files[0][1])).toMatchObject({ robot: 'Night porter' });
});
