/** Draws the car at any step, from bare sheets to the finished one, and its panels one by one. */
import * as THREE from 'three';
import { WHEEL } from '../../../../core/site/products/car/body/surface';
import { PANELS, type PanelId } from '../../../../core/site/products/car/panels';
import { inOrder, panelsOn } from '../../../../core/site/products/car/steps';
import { merged } from '../../shapes';
import { bead, spots } from './joints';
import { BLACK, BURNT, GLOSS, GLUEY, HUB, RIM, TYRE, belowOf, glazing, light, skinOf } from './looks';
import { doorFront, doorRear } from './panels/doors';
import { floor } from './panels/floor';
import { windowRear, windows, windscreen } from './panels/glass';
import { bumperFront } from './panels/nose';
import { side } from './panels/side';
import { bumperRear } from './panels/tail';
import { tailgate } from './panels/tailgate';
import { bonnet, roof } from './panels/top';
import { wheel } from './panels/wheel';

type Draw = (done: readonly string[]) => THREE.Object3D[];

const PRIMED = ['primed'], LAMP = { front: '#f2f7ff', rear: '#d01526' };

/** Laid out only once, as primed; every look is a copy in other paints. */
function laid(draw: Draw): Draw {
  let first: THREE.Object3D[] | undefined;
  return (done) => {
    if (!first) {
      first = draw(PRIMED);
      // Or `merged` throws the shapes away.
      for (const o of first) o.traverse((c) => (c.userData.shared = true));
    }
    const paints = new Map<unknown, THREE.Material>([[skinOf(PRIMED), skinOf(done)], [belowOf(PRIMED), belowOf(done)]]);
    for (const lamp of Object.values(LAMP)) paints.set(light(lamp, false), light(lamp, done.includes('checked')));
    return first.map((o) => {
      const own = o.clone();
      own.traverse((c) => {
        if (c instanceof THREE.Mesh) c.material = paints.get(c.material) ?? c.material;
      });
      return own;
    });
  };
}

/** Drawn on the left and seen in a mirror on the right. */
function flipped(draw: Draw): Draw {
  return (done) => {
    const g = new THREE.Group();
    g.scale.y = -1;
    g.add(...draw(done));
    return [g];
  };
}

const rolls = laid(() => wheel(TYRE(), RIM(), BLACK()));
const rolling = (x: number): Draw => (done) => {
  const g = new THREE.Group();
  g.position.set(x, WHEEL.y, WHEEL.z);
  g.add(...rolls(done));
  return [g];
};
const coat = (done: readonly string[], lamp: string) => ({ skin: skinOf(done), black: BLACK(), gloss: GLOSS(), light: light(lamp, false) });

/** Each in the car's frame, where it sits. */
const LEFT = {
  side: laid((done) => side(skinOf(done))),
  'door-front': laid((done) => doorFront(skinOf(done))),
  'door-rear': laid((done) => doorRear(skinOf(done))),
  windows: laid(() => windows(glazing(), BLACK(), GLOSS())),
  'wheel-front': rolling(WHEEL.front),
  'wheel-rear': rolling(WHEEL.rear),
} satisfies Record<string, Draw>;

const DRAWN: Record<PanelId, Draw> = {
  floor: laid((done) => floor(skinOf(done), belowOf(done), HUB())),
  'side-left': LEFT.side,
  'side-right': flipped(LEFT.side),
  roof: laid((done) => roof(skinOf(done))),
  'door-front-left': LEFT['door-front'],
  'door-front-right': flipped(LEFT['door-front']),
  'door-rear-left': LEFT['door-rear'],
  'door-rear-right': flipped(LEFT['door-rear']),
  bonnet: laid((done) => bonnet(skinOf(done))),
  tailgate: laid((done) => tailgate(skinOf(done))),
  windscreen: laid(() => windscreen(glazing(), BLACK())),
  'window-rear': laid(() => windowRear(glazing(), BLACK())),
  'windows-left': LEFT.windows,
  'windows-right': flipped(LEFT.windows),
  'bumper-front': laid((done) => bumperFront(coat(done, LAMP.front))),
  'bumper-rear': laid((done) => bumperRear(coat(done, LAMP.rear))),
  'wheel-front-left': LEFT['wheel-front'],
  'wheel-front-right': flipped(LEFT['wheel-front']),
  'wheel-rear-left': LEFT['wheel-rear'],
  'wheel-rear-right': flipped(LEFT['wheel-rear']),
};

const kept = new Map<string, THREE.Group>();

/** One shape for all that look alike; so nobody may throw it away with a single one. */
function once(look: string, draw: () => THREE.Group): THREE.Group {
  if (!kept.has(look)) {
    const g = merged(draw());
    g.traverse((o) => (o.userData.shared = true));
    kept.set(look, g);
  }
  return kept.get(look)!.clone();
}

/** The car with all that has been done to it, in its own frame: x forward, 0 under the middle of the body, which the wheels hang below. */
export function drawCar(done: readonly string[]): THREE.Group {
  const words = inOrder(done);
  return once(words.join(' '), () => {
    const g = new THREE.Group();
    for (const id of panelsOn(words)) g.add(...DRAWN[id](words));
    // Paint hides them.
    if (words.includes('welded') && skinOf(words) === skinOf([])) g.add(...spots(BURNT()));
    return g;
  });
}

/** One panel by itself, with its box standing on 0; `done` for one that is 'primed' or painted already, or a pane that is 'glued'. */
export function drawPanel(id: PanelId, done: readonly string[] = []): THREE.Group {
  return once([id, 'alone', ...done].join(' '), () => {
    const g = new THREE.Group(), own = new THREE.Group(), [x, y, z] = PANELS[id].at;
    own.position.set(-x, -y, -z);
    own.add(...DRAWN[id](done));
    if (done.includes('glued') && (id === 'windscreen' || id === 'window-rear')) own.add(...bead(id, GLUEY()));
    g.add(own);
    return g;
  });
}
