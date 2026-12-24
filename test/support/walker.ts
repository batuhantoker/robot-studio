/** The least someone on the floor can be: walks straight on at a metre a second, and takes orders for one item. */
import type { Kind } from '@/core/site/kind';

export const walker: Kind<{ to: string }, { x: number }> = {
  id: 'walker', group: 'people', label: 'Walker', hint: 'Walks on',
  fields: { to: { type: 'item', label: 'Goes to', start: '', takes: (k) => k.id === 'bench' } },
  solids: (_it, m) => [{ part: 'walker', shape: 'drum', at: { x: m?.x ?? 0, y: 0, z: 0, yaw: 0 }, size: [0.5, 0.5, 1.7], moves: true }],
  runs: {
    start: () => ({ x: 0 }),
    step: (now) => void (now.m.x += now.dt),
    says: () => ({ state: 'works', text: 'Walks' }),
    frees: () => false,
  },
};
