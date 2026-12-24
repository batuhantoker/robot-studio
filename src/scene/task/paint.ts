/** Paint for what a task handles. */
import * as THREE from 'three';

export const matte = (color: string, roughness: number, metalness = 0) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness });
