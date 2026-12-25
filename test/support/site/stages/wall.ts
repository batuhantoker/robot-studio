/** The least a wall can be: 6 m along x and 3 m high, in pieces beside and over what is open in it; and a doorway. */
import { upon } from '@/core/site/frames';
import type { Kind, Solid } from '@/core/site/kind';

export const wall: Kind = {
  id: 'wall', group: 'building', label: 'Wall', hint: 'Stands there', fields: {}, wall: true,
  solids({ gaps }) {
    const cuts = gaps.map(({ at, size }) => [at.x - size[0] / 2, at.x + size[0] / 2, size[2]]).sort((a, b) => a[0] - b[0]), all: Solid[] = [];
    let from = -3;
    const piece = (a: number, b: number, z = 0) => void (b - a > 0.01 && all.push({ part: 'wall', shape: 'box', at: upon(z, (a + b) / 2), size: [b - a, 0.2, 3 - z] }));
    for (const [a, b, top] of cuts) {
      piece(from, a);
      piece(a, b, top);
      from = b;
    }
    piece(from, 3);
    return all;
  },
};

export const doorway: Kind = {
  id: 'doorway', group: 'building', label: 'Doorway', hint: 'Lets people through', fields: {},
  solids: () => [],
  opens: () => [{ part: 'gap', shape: 'box', at: upon(0), size: [1, 0.4, 2] }],
};
