/** The three materials everybody is drawn with; the colours are in the mesh. */
import * as THREE from 'three';
import { once } from '../paints';
import { folds } from './clothes/folds';

export const CLOTH = 0, SKIN = 1, HARD = 2;

/** Collars and hems are seen from inside too; their shadow is that of the back, as everything's here. */
const BOTH = { vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.BackSide } as const;

export const peopleMaterials = (): THREE.MeshStandardMaterial[] => [
  once('people cloth', () => new THREE.MeshStandardMaterial({ ...BOTH, roughness: 0.92, normalMap: folds() })),
  once('people skin', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })),
  once('people hard', () => new THREE.MeshStandardMaterial({ ...BOTH, roughness: 0.48 })),
];
