import * as THREE from '../vendor/three/three.module.js';
import { createTraveler as buildTraveler } from '../../NPS/assets/traveler/traveler.js';

export function createTraveler(refresh) {
  const portrait = new URL('./img/bust-cutout.webp', import.meta.url);
  return buildTraveler(THREE, refresh, portrait);
}
