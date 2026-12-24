import * as THREE from 'three';
import { expect, it } from 'vitest';
import { footOf } from '@/scene/site/marks/foot';

/** A robot at a spot on a stage that is itself drawn elsewhere: a foot, and an arm that reaches out over it. */
function stand(x: number, y: number, yaw: number) {
  const stage = new THREE.Group(), root = new THREE.Group(), block = (w: number, d: number, h: number, at: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h));
    m.position.set(...at);
    root.add(m);
  };
  stage.position.set(-3, 2, 0);
  stage.rotation.z = 0.7;
  stage.add(root);
  root.position.set(x, y, 0);
  root.rotation.z = yaw;
  block(0.4, 0.2, 0.6, [0.1, 0, 0.3]);
  block(2, 0.1, 0.1, [1, 0, 0.9]);
  return footOf(root, stage, { x, y, yaw });
}

it('is what a robot takes up low down, in its own frame wherever it stands', () => {
  for (const [x, y, yaw] of [[0, 0, 0], [4, -2, 1.1]]) {
    const { at, size } = stand(x, y, yaw);
    [at.x, at.y, ...size].forEach((v, i) => expect(v).toBeCloseTo([0.1, 0, 0.4, 0.2, 0.5][i], 6));
  }
});
