import * as THREE from '../vendor/three/three.module.js';
import { createTraveler as buildTraveler } from '../../NPS/assets/traveler/traveler.js';

export function createTraveler(refresh) {
  const portrait = new URL('./img/bust-cutout.webp', import.meta.url);
  const ramp = new THREE.DataTexture(new Uint8Array([45, 87, 185, 248]), 4, 1, THREE.RedFormat);
  ramp.needsUpdate = true;
  const traveler = buildTraveler(THREE, refresh, portrait, false, ramp);
  return { ...traveler, dispose() { ramp.dispose(); traveler.dispose(); } };
}
