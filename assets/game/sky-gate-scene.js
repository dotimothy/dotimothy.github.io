// A fixed flight path only needs perspective projection. The entrance can run
// before the plaza renderer starts, including on devices without WebGL.
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function polygon(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function paving() {
  const image = surface(512, 768),
    ctx = image.getContext('2d');
  const pixels = ctx.createImageData(512, 768);
  for (let y = 0; y < 768; y++)
    for (let x = 0; x < 512; x++) {
      const u = x / 512,
        v = y / 768,
        wave = Math.sin(2 * Math.PI * v);
      const ripple = Math.sin(x * 0.031 + 2 * wave) + 0.52 * Math.cos(2 * Math.PI * v * 3 + x * 0.01);
      const vein = Math.pow(0.5 + 0.5 * Math.cos(x * 0.095 + 5 * ripple + 3 * wave), 14);
      const shade = 7 * ripple - 11 * vein + 8 * Math.random() + 7 * (1 - u);
      const i = (y * 512 + x) * 4;
      pixels.data.set([190 + shade, 186 + shade, 190 + shade, 255], i);
    }
  ctx.putImageData(pixels, 0, 0);
  for (let row = 0; row < 4; row++) {
    const top = row * 192,
      offset = row % 2 ? 80 : 0;
    for (let x = -offset; x < 512; x += 176) {
      ctx.strokeStyle = '#635f766b';
      ctx.strokeRect(x, top, 175, 191);
      ctx.strokeStyle = '#fef1d77d';
      ctx.strokeRect(x + 1, top + 1, 174, 189);
    }
  }
  for (const x of [15, 25, 486, 496]) {
    ctx.fillStyle = '#a78e60';
    ctx.fillRect(x, 0, 2, 768);
    ctx.fillStyle = '#eee1b6';
    ctx.fillRect(x + 2, 0, 1, 768);
  }
  for (const radius of [60, 54, 45]) {
    ctx.strokeStyle = radius === 54 ? '#ead9ad' : '#998364';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(256, 384, radius, 0, 2 * Math.PI);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.translate(256, 384);
    ctx.rotate((i * Math.PI) / 4);
    polygon(
      ctx,
      [
        [0, -51],
        [7, -12],
        [0, 0],
      ],
      '#a38d69',
    );
    polygon(
      ctx,
      [
        [0, -51],
        [-7, -12],
        [0, 0],
      ],
      '#e9d8ae',
    );
    ctx.restore();
  }
  return image;
}

function fogBank() {
  // Cache turbulent opacity once; moving differently sized banks give the mist depth.
  const image = surface(320, 160),
    ctx = image.getContext('2d');
  const pixels = ctx.createImageData(image.width, image.height);
  const lattice = new Float32Array(128 * 64);
  let seed = 7419;
  for (let i = 0; i < lattice.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    lattice[i] = seed / 4294967296;
  }
  function noise(x, y) {
    const ix = Math.floor(x),
      iy = Math.floor(y),
      fx = smooth(0, 1, x - ix),
      fy = smooth(0, 1, y - iy);
    const sample = (dx, dy) => lattice[((iy + dy) & 63) * 128 + ((ix + dx) & 127)];
    return (
      (sample(0, 0) * (1 - fx) + sample(1, 0) * fx) * (1 - fy) +
      (sample(0, 1) * (1 - fx) + sample(1, 1) * fx) * fy
    );
  }
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < 320; x++) {
      const u = x / 320,
        v = y / 160;
      const n =
        0.52 * noise(u * 7, v * 4) +
        0.29 * noise(u * 15, v * 10) +
        0.14 * noise(u * 31, v * 20) +
        0.05 * noise(u * 64, v * 40);
      const edge = 1 - smooth(0.44, 1, Math.hypot((u - 0.5) * 2, (v - 0.5) * 2));
      const i = (y * 320 + x) * 4;
      pixels.data[i] = 180 + 69 * n;
      pixels.data[i + 1] = 187 + 58 * n;
      pixels.data[i + 2] = 214 + 36 * n;
      pixels.data[i + 3] = 230 * edge * smooth(0.16, 0.77, n);
    }
  ctx.putImageData(pixels, 0, 0);
  return image;
}

const sky = new Image(),
  doors = new Image(),
  stonework = new Image();
stonework.src = new URL('./img/sky-gate-pillar.webp', import.meta.url).href;
sky.src = new URL('./img/sky-gate-clouds.webp', import.meta.url).href;
doors.src = new URL('./img/sky-gate-doors.webp', import.meta.url).href;
let mist, pavement;

export async function createGateScene(canvas) {
  await Promise.allSettled([sky.decode(), doors.decode(), stonework.decode()]);
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  mist ??= fogBank();
  pavement ??= paving();
  const gateZ = 22,
    leafWidth = 1.8,
    doorHeight = 5.7;
  const columns = [];
  for (const side of [-1, 1]) {
    for (const z of [-8, 2, 12, 33, 47, 64])
      columns.push({ x: side * (z > 25 ? 6.8 : 4.25), z, height: z === 2 && side === -1 ? 6.5 : 8.5 });
  }
  columns.push({ z: gateZ, gate: true });
  columns.sort((a, b) => b.z - a.z);
  let w, h, focal, horizon, eyeX, eyeY, eyeZ;
  const project = (x, y, z) => [
    w * 0.5 + ((x - eyeX) * focal) / (z - eyeZ),
    horizon - ((y - eyeY) * focal) / (z - eyeZ),
  ];
  function bridge() {
    const end = gateZ + 1.1;
    if (end <= eyeZ + 0.15) return;
    // Inverse-project horizontal strips of the paving so the joints, veins,
    // and brass medallions stay attached to the bridge during the approach.
    const first = Math.max(0, Math.ceil(project(0, 0, end)[1]));
    for (let y = first; y < h; y += 2) {
      const depth = (eyeY * focal) / (y - horizon);
      const depthNext = (eyeY * focal) / (y + 2 - horizon);
      const z = eyeZ + depth;
      const texel = (((end - z) / 7.9) * pavement.height) % pavement.height;
      const sample = Math.min(
        pavement.height - texel,
        Math.max(1, ((depth - depthNext) / 7.9) * pavement.height),
      );
      const left = w * 0.5 + ((-2.62 - eyeX) * focal) / depth;
      ctx.drawImage(pavement, 0, texel, pavement.width, sample, left, y, (5.24 * focal) / depth, 2.05);
    }
  }
  function column(x, z, height, base = 0) {
    const [cx, foot] = project(x, base, z);
    const size = (height * focal) / (z - eyeZ);
    if (stonework.naturalWidth) ctx.drawImage(stonework, cx - size * 0.1, foot - size, size * 0.2, size);
    else {
      ctx.fillStyle = '#c8c4c2';
      ctx.fillRect(cx - size * 0.063, foot - size, size * 0.126, size);
    }
  }
  function gateFace(points, color, z = gateZ) {
    polygon(
      ctx,
      points.map(([x, y]) => project(x, y, z)),
      color,
    );
  }
  function paintGate(open) {
    const angle = open * 1.52,
      hingeZ = gateZ - 0.02;
    if (open > 0) {
      const [cx, cy] = project(0, 2.9, gateZ);
      const radius = Math.min(w * 2, (5 * focal) / (gateZ - eyeZ));
      const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      light.addColorStop(0, 'rgba(255,248,219,' + open + ')');
      light.addColorStop(0.36, 'rgba(255,235,181,' + 0.76 * open + ')');
      light.addColorStop(1, 'rgba(255,234,185,0)');
      ctx.fillStyle = light;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }
    // Draw each hinged panel in vertical strips with its own perspective scale.
    for (const sign of [-1, 1]) {
      for (let strip = 0; strip < 32; strip++) {
        const u = strip / 32,
          v = (strip + 1) / 32;
        const edge = (t) =>
          project(sign * leafWidth * (1 - t * Math.cos(angle)), 0, hingeZ + t * leafWidth * Math.sin(angle));
        const [xa, ya] = edge(u),
          [xb, yb] = edge(v);
        const x = Math.min(xa, xb),
          foot = (ya + yb) * 0.5;
        const height = (doorHeight * focal) / (hingeZ + (u + v) * 0.5 * leafWidth * Math.sin(angle) - eyeZ);
        if (doors.naturalWidth) {
          const half = doors.naturalWidth / 2;
          ctx.drawImage(
            doors,
            (sign < 0 ? u : 2 - v) * half,
            0,
            half / 32,
            doors.naturalHeight,
            x,
            foot - height,
            Math.abs(xb - xa) + 0.6,
            height,
          );
        } else {
          ctx.fillStyle = '#37576a';
          ctx.fillRect(x, foot - height, Math.abs(xb - xa) + 0.6, height);
        }
      }
    }
    for (const side of [-1, 1]) column(side * 2.02, gateZ - 0.1, 6.12, -0.03);
    gateFace(
      [
        [-2.56, 5.68],
        [2.56, 5.68],
        [2.68, 5.94],
        [-2.68, 5.94],
      ],
      '#aba6ad',
    );
    gateFace(
      [
        [-2.7, 5.94],
        [2.7, 5.94],
        [2.7, 6.03],
        [-2.7, 6.03],
      ],
      '#f3d598',
    );
    gateFace(
      [
        [-2.6, 6.03],
        [0, 7.03],
        [2.6, 6.03],
      ],
      '#d7cfbf',
    );
    gateFace(
      [
        [-2.16, 6.1],
        [0, 6.87],
        [2.16, 6.1],
      ],
      '#9598a6',
    );
    gateFace(
      [
        [-1.85, 6.15],
        [0, 6.73],
        [1.85, 6.15],
      ],
      '#f0e3ca',
    );
    gateFace(
      [
        [-0.26, 6.31],
        [0, 6.69],
        [0.26, 6.31],
        [0, 5.99],
      ],
      '#b38e50',
    );
    gateFace(
      [
        [-0.13, 6.31],
        [0, 6.53],
        [0.13, 6.31],
        [0, 6.12],
      ],
      '#fff3c4',
    );
  }
  function cloud(x, y, width, height, opacity) {
    ctx.globalAlpha = opacity;
    ctx.drawImage(mist, x * w - (width * w) / 2, y * h - (height * h) / 2, width * w, height * h);
    ctx.globalAlpha = 1;
  }
  return function paint(arrival, passage) {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const advance = smooth(0, 5.25, arrival),
      through = smooth(0.33, 2.85, passage);
    eyeZ = -15 + 21 * advance + 22 * through;
    eyeX = -4.1 * (1 - advance);
    eyeY = 4.25 - 2.12 * advance + 0.09 * Math.sin(Math.PI * through);
    focal = Math.min(h * 1.03, w * 1.52);
    horizon = h * (0.49 + 0.055 * advance);
    const skyColor = ctx.createLinearGradient(0, 0, 0, h);
    skyColor.addColorStop(0, '#263f70');
    skyColor.addColorStop(0.58, '#ddc6be');
    skyColor.addColorStop(1, '#8293ad');
    ctx.fillStyle = skyColor;
    ctx.fillRect(0, 0, w, h);
    if (sky.naturalWidth) {
      const scale =
        Math.max(w / sky.naturalWidth, h / sky.naturalHeight) * (1.04 + 0.035 * advance + 0.025 * through);
      const sw = sky.naturalWidth * scale,
        sh = sky.naturalHeight * scale;
      ctx.drawImage(sky, (w - sw) * 0.5 - eyeX * 0.005 * w, (h - sh) * 0.47, sw, sh);
    }
    for (const object of columns) {
      if (object.gate) bridge();
      if (object.z < eyeZ + 0.5) continue;
      if (object.gate) paintGate(smooth(0.05, 1.9, passage));
      else {
        const { x, z, height } = object;
        const r = height * 0.093;
        // Each plinth continues as a buttress below the cloud line.
        const left = project(x - r, 0, z),
          middle = project(x + 0.18 * r, 0, z),
          right = project(x + r, 0, z);
        const footY = project(x, -8, z)[1];
        const lit = ctx.createLinearGradient(0, left[1], 0, footY);
        lit.addColorStop(0, '#b8adab');
        lit.addColorStop(0.35, '#aaaabdac');
        lit.addColorStop(1, '#a6acc500');
        const shade = ctx.createLinearGradient(0, right[1], 0, footY);
        shade.addColorStop(0, '#9c99a9');
        shade.addColorStop(1, '#909db800');
        polygon(ctx, [left, middle, project(x + 0.08 * r, -8, z), project(x - 0.55 * r, -8, z)], lit);
        polygon(ctx, [middle, right, project(x + 0.63 * r, -8, z), project(x + 0.08 * r, -8, z)], shade);
        column(x, z, height);
      }
    }
    if (advance === 1 && passage === 0) {
      const [x, y] = project(-leafWidth, doorHeight, gateZ);
      const [right, bottom] = project(leafWidth, 0, gateZ);
      const style = canvas.parentElement.style;
      style.setProperty('--door-left', x + 'px');
      style.setProperty('--door-top', y + 'px');
      style.setProperty('--door-width', right - x + 'px');
      style.setProperty('--door-height', bottom - y + 'px');
    }
    const bank = smooth(1.2, 3.05, arrival) * (1 - smooth(3.12, 4.98, arrival));
    const veil = smooth(0.8, 2.55, passage);
    cloud(-0.1 + advance * 0.22, 0.78, 1.4, 0.52, 0.62);
    cloud(1.08 - advance * 0.21, 0.84, 1.28, 0.64, 0.66);
    cloud(-0.65 + advance * 2, 0.48, 2.35, 1.35, 0.91 * bank);
    cloud(1.45 - advance * 1.75, 0.59, 2.12, 1.42, 0.98 * bank);
    cloud(0.52, 0.53, 2.9, 2.1, 0.76 * bank);
    if (veil > 0) {
      cloud(-0.3 + veil * 0.95, 0.43, 2.6, 1.95, veil);
      cloud(1.1 - veil * 0.63, 0.6, 2.8, 1.9, veil);
      ctx.fillStyle = 'rgba(222,224,233,' + 0.68 * smooth(1.7, 2.8, passage) + ')';
      ctx.fillRect(0, 0, w, h);
    }
    // Open the framing as the mist lifts, returning the full viewport to the gate.
    const framing = 1 - smooth(3.75, 5.25, arrival);
    if (framing > 0) {
      const edge = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        h * 0.24,
        w * 0.5,
        h * 0.48,
        Math.hypot(w, h) * 0.53,
      );
      edge.addColorStop(0, 'rgba(16,21,44,0)');
      edge.addColorStop(1, 'rgba(16,21,44,' + 0.46 * framing + ')');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      const bar = h * 0.052 * framing;
      ctx.fillStyle = '#080e19';
      ctx.fillRect(0, 0, w, bar);
      ctx.fillRect(0, h - bar, w, bar);
    }
    const black = 1 - smooth(0.18, 1.26, arrival);
    if (black > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + black + ')';
      ctx.fillRect(0, 0, w, h);
    }
  };
}
