/** Small signal lamps: they glow in the colour of what they say. */
import * as THREE from 'three';
import { once } from '../../paints';

const COLORS = { green: '#22c46b', red: '#f0263a' } as const;

export const lamp = (color: keyof typeof COLORS): THREE.MeshStandardMaterial =>
  once(`lamp ${color}`, () => new THREE.MeshStandardMaterial({ color: COLORS[color], emissive: COLORS[color], emissiveIntensity: 0.9, roughness: 0.35 }));
