import * as T from './vendor/three/three.module.js';

// One transparent branchlet texture is shared by all instanced redwood boughs.
export function redwoodBough(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ink = canvas.getContext('2d');
  function stem(ax, ay, bx, by, width, color) {
    ink.beginPath();
    ink.moveTo(ax, ay);
    ink.lineTo(bx, by);
    ink.lineWidth = width;
    ink.strokeStyle = color;
    ink.stroke();
  }
  stem(5, 146, 505, 124, 4, '#715e44');
  for (let j = 0; j < 115; j++) {
    const t = .02 + .95 * random();
    const x = 5 + 500 * t;
    const y = 146 - 22 * t;
    const direction = j % 2 ? 1 : -1;
    const span = (28 + 76 * Math.sin(Math.PI * t)) * (.45 + .55 * random());
    const dx = 16 + 55 * (1 - t);
    stem(x, y, x + dx, y + span * direction, 1.4, '#756f49');
    for (let k = 0; k < 21; k++) {
      const v = k / 21;
      const nx = x + dx * v, ny = y + span * direction * v;
      const n = 3 + 12 * Math.sin(Math.PI * v);
      const paint = ['#537359','#74886c','#405f4b','#839378'][Math.floor(random() * 4)];
      stem(nx, ny, nx + n, ny + direction * 5, 2, paint);
      stem(nx, ny, nx - n * .6, ny + direction * 6, 2, paint);
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map:texture, alphaTest:.25, side:T.DoubleSide});
}
