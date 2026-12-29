/** Draws the car at any step, from bare sheets to the finished one, and its panels one by one. */
import * as THREE from 'three';
import { WHEEL } from '../../../../core/site/car/body/surface';
import { PANELS, type PanelId } from '../../../../core/site/car/panels';
import { inOrder, panelsOn } from '../../../../core/site/car/steps';
import { merged } from '../../shapes';
import { bead, spots } from './joints';
import { BLACK, BURNT, GLOSS, GLUEY, RIM, TYRE, belowOf, glazing, light, skinOf } from './looks';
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

/** Drawn on the left and seen in a mirror on the right. */
function flipped(draw: Draw): Draw {
  return (done) => {
    const g = new THREE.Group();
    g.scale.y = -1;
    g.add(...draw(done));
    return [g];
  };
}

const rolling = (x: number): Draw => () => {
  const g = new THREE.Group();
  g.position.set(x, WHEEL.y, WHEEL.z);
  g.add(...wheel(TYRE(), RIM(), BLACK()));
  return [g];
};
const coat = (done: readonly string[], lamp: string) => ({ skin: skinOf(done), black: BLACK(), gloss: GLOSS(), light: light(lamp, done.includes('checked')) });

/** Each in the car's frame, where it sits. */
const LEFT = {
  side: (done) => side(skinOf(done)),
  'door-front': (done) => doorFront(skinOf(done)),
  'door-rear': (done) => doorRear(skinOf(done)),
  windows: () => windows(glazing(), BLACK(), GLOSS()),
  'wheel-front': rolling(WHEEL.front),
  'wheel-rear': rolling(WHEEL.rear),
} satisfies Record<string, Draw>;

const DRAWN: Record<PanelId, Draw> = {
  floor: (done) => floor(skinOf(done), belowOf(done)),
  'side-left': LEFT.side,
  'side-right': flipped(LEFT.side),
  roof: (done) => roof(skinOf(done)),
  'door-front-left': LEFT['door-front'],
  'door-front-right': flipped(LEFT['door-front']),
  'door-rear-left': LEFT['door-rear'],
  'door-rear-right': flipped(LEFT['door-rear']),
  bonnet: (done) => bonnet(skinOf(done)),
  tailgate: (done) => tailgate(skinOf(done)),
  windscreen: () => windscreen(glazing(), BLACK()),
  'window-rear': () => windowRear(glazing(), BLACK()),
  'windows-left': LEFT.windows,
  'windows-right': flipped(LEFT.windows),
  'bumper-front': (done) => bumperFront(coat(done, '#f2f7ff')),
  'bumper-rear': (done) => bumperRear(coat(done, '#d01526')),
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
