/** Draws a driverless pallet truck, with the pallet it has on its forks. */
import * as THREE from 'three';
import { BOARDS } from '../../../core/site/storage/pallet';
import { HOLDS } from '../../../core/site/trucks/body';
import type { TruckMemory } from '../../../core/site/trucks/memory';
import type { TruckSet } from '../../../core/site/trucks/truck';
import type { Draw } from '../drawing';
import { inTints } from '../goods/pieces';
import { merged, moving } from '../shapes';
import { palletShape } from '../storage/pallet';
import { drawForks } from './forks';
import { drawHousing, lightBand, lightOf } from './housing';

export const drawTruck: Draw<TruckSet, TruckMemory> = ({ set: { look } }) => {
  const all = new THREE.Group(), { group: forks, lift } = drawForks(), deck = moving(inTints(palletShape(1), undefined, true));
  drawHousing(all, look);
  const band = moving(lightBand(all));
  deck.position.x = HOLDS;
  deck.rotation.z = BOARDS;
  all.add(forks, deck);
  all.traverse((o) => void (o.castShadow = o.receiveShadow = true));
  merged(all);
  return {
    group: new THREE.Group().add(all),
    pose({ at, lift: up, load, say }) {
      all.position.set(at.x, at.y, 0);
      all.rotation.z = at.yaw;
      lift(up);
      band.material = lightOf(say.state);
      deck.visible = !!load;
      if (!load) return;
      deck.geometry = palletShape(load.look);
      deck.position.set(HOLDS, 0, up);
      deck.rotation.z = load.yaw;
    },
  };
};
