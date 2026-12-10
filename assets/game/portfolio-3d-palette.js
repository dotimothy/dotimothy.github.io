import * as THREE from '../vendor/three/three.module.js';

export const spectrum = [0xd65b19, 0xffb739, 0xf4d868, 0x6cdeae, 0x53cfea, 0x7798ef, 0x7967cc];

// Mirror the spectrum around the plaza to avoid blending indigo directly into orange.
const stops = spectrum.map(hex => new THREE.Color(hex));
export function spectrumAt(turn) {
  const phase = THREE.MathUtils.euclideanModulo(turn, 1);
  const position = (1 - Math.abs(2 * phase - 1)) * (stops.length - 1);
  const index = Math.floor(position);
  return stops[index].clone().lerp(stops[Math.min(index + 1, stops.length - 1)], position - index);
}
