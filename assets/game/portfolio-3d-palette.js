import * as THREE from '../vendor/three/three.module.js';

export const spectrum = [0xf26d91, 0xffa35e, 0xf4d868, 0x6cdeae, 0x53cfea, 0x7798ef, 0xbc86eb];

// Sample a closed color wheel so opposite sides of a mesh meet at the same hue.
const stops = spectrum.map(hex => new THREE.Color(hex));
export function spectrumAt(turn) {
  const position = THREE.MathUtils.euclideanModulo(turn, 1) * stops.length;
  const index = Math.floor(position);
  return stops[index].clone().lerp(stops[(index + 1) % stops.length], position - index);
}
