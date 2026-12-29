/** The cards of ready-made stages. */
import { expect, it, vi } from 'vitest';
import { readyCard } from '@/ui/site/add/ready';
import { Element, stubPage } from '../../../support/page/elements';

vi.mock('@/ui/site/icons', () => ({ drawn: () => new Element('svg') }));

it('says that it opens before the page is busy with that, once however often it is clicked', async () => {
  stubPage();
  const frames: (() => void)[] = [], did: unknown[] = [];
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => frames.push(fn));
  const card = readyCard({ id: 'hall', name: 'Hall', plan: '<svg></svg>', open: () => did.push('open') }, (byKey) => did.push(byKey));
  card.click();
  card.click();
  expect([card.textContent, frames.length, did]).toEqual(['Opening…', 1, []]);
  frames[0]();
  await vi.waitFor(() => expect(did).toEqual(['open', false]));
  expect(card.textContent).toBe('Hall');
  card.click();
  expect(frames).toHaveLength(2);
});
