import * as THREE from '../vendor/three/three.module.js';
import { createHead as buildHead } from '../../NPS/assets/traveler/head.js';

export function createHead(refresh) {
  return buildHead(THREE, refresh, new URL('./img/bust-cutout.webp', import.meta.url));
}
