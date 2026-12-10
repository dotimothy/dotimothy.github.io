import * as THREE from '../vendor/three/three.module.js';

// A single vertex-colored landform mesh shares the skyline with instanced props.
export function addHighlands(scene) {
  const stations = new Map();
  let seed = 454650;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const positions = [],
    colors = [];
  const shade = new THREE.Color();
  function triangle(a, b, c, tint, value) {
    positions.push(...a, ...b, ...c);
    shade.set(tint).multiplyScalar(value);
    for (let j = 0; j < 3; j++) colors.push(shade.r, shade.g, shade.b);
  }
  const strata = [0x495372, 0x7a6ab1, 0x699fcb, 0x4dada8, 0xe3c382, 0xd69f63, 0x8497ae];
  const batches = new Map();
  const trunk = new THREE.CylinderGeometry(0.7, 1, 1, 8);
  const foliage = new THREE.IcosahedronGeometry(1, 1);
  const drum = new THREE.CylinderGeometry(1, 1, 1, 24);
  // Slide two quarter-spheres apart along the shutter rails, leaving an open slot.
  const shutter = new THREE.SphereGeometry(1, 18, 12, -Math.PI / 2, Math.PI, 0, Math.PI / 2);
  const domeRib = new THREE.SphereGeometry(1, 2, 12, -.014, .028, 0, Math.PI / 2);
  const shutterLip = new THREE.RingGeometry(.95, 1, 28, 1, 0, Math.PI).rotateY(Math.PI / 2);
  const mullion = new THREE.BoxGeometry(1, 1, 1);
  const transform = new THREE.Object3D();
  function piece(shape, x, y, z, sx, sy, sz, tint, yaw = 0, tilt = 0) {
    transform.rotation.set(tilt, yaw, 0, 'YXZ');
    transform.position.set(x, y, z);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    if (!batches.has(shape)) batches.set(shape, []);
    batches.get(shape).push([transform.matrix.clone(), tint]);
  }
  function tree(x, y, z, s) {
    piece(trunk, x, y + 1.6 * s, z, 0.32 * s, 3.2 * s, 0.32 * s, 0x735349);
    piece(foliage, x, y + 3.65 * s, z, 2.1 * s, 1.65 * s, 1.9 * s, 0x497f8b);
    piece(foliage, x + 0.35 * s, y + 4.25 * s, z, 1.78 * s, 1.36 * s, 1.67 * s, 0x8cccb5);
  }
  function observatory(x, y, z, s, accent, exhibit) {
    piece(drum, x, y + 2.6 * s, z, 2.8 * s, 5.2 * s, 2.8 * s, 0xf8e5c2);
    piece(drum, x, y + 3.9 * s, z, 2.85 * s, 0.95 * s, 2.85 * s, 0x284c68);
    piece(drum, x, y + 5.2 * s, z, 3.45 * s, 0.42 * s, 3.45 * s, 0xf3c863);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      piece(mullion, x + Math.sin(angle) * 2.83 * s, y + 3.9 * s, z + Math.cos(angle) * 2.83 * s,
        .12 * s, s, .16 * s, 0xc0c6bf, angle);
    }
    const yaw = Math.atan2(-x, 12 - z) + (x < 0 ? .78 : -.78);
    const deck = y + 5.42 * s;
    for (const side of [-1, 1]) {
      const offset = side * .56 * s;
      const px = x + Math.cos(yaw) * offset, pz = z - Math.sin(yaw) * offset;
      const rotation = side < 0 ? yaw : yaw + Math.PI;
      piece(shutter, px, deck, pz, 2.88 * s, 2.65 * s, 2.88 * s, accent, rotation);
      piece(shutterLip, px, deck, pz, s, 2.65 * s, 2.88 * s, 0xd3dcd9, rotation);
      for (const seam of [-.82, 0, .82]) {
        piece(domeRib, px, deck, pz, 2.90 * s, 2.67 * s, 2.90 * s, 0x91a3af, rotation + seam);
      }
    }
    piece(drum, x, deck + .36 * s, z, .59 * s, .72 * s, .59 * s, 0x33495c);
    const tilt = x < 0 ? .88 : .72;
    function barrel(distance, length, radius, color) {
      const reach = distance * Math.sin(tilt) * s;
      piece(drum, x + Math.sin(yaw) * reach, deck + (.77 + distance * Math.cos(tilt)) * s,
        z + Math.cos(yaw) * reach, radius * s, length * s, radius * s, color, yaw, tilt);
    }
    barrel(1.65, 4.1, .45, 0xcdd8dc);
    barrel(.55, .40, .51, 0x263c52);
    barrel(2.65, .20, .49, 0x526d83);
    barrel(3.68, .48, .54, 0x253a50);
    barrel(3.93, .03, .43, 0x4689a2);
    if (exhibit) {
      // Each reading deck extends from the dome's gallery toward the plaza.
      const station = new THREE.Group();
      const bearing = Math.atan2(-x, 12 - z);
      station.rotation.y = bearing + .62;
      station.position.set(x + Math.sin(bearing) * 4.7 * s, deck, z + Math.cos(bearing) * 4.7 * s);
      scene.add(station);
      const { x: dx, z: dz } = station.position;
      piece(drum, dx, deck - .48, dz, 4.2, .72, 4.2, 0x32445c);
      piece(drum, dx, deck - .09, dz, 4.24, .18, 4.24, 0xc5ad78);
      stations.set(exhibit, station);
    }
  }
  function mesa(x, z, r, height) {
    const count = 48;
    const phase = random() * 6.28;
    const radius = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * 6.28;
      return 0.99 + 0.12 * Math.cos(3 * a + phase) + 0.08 * Math.cos(7 * a) + 0.075 * random();
    });
    const lip = radius.map((_, i) => Math.sin(i * 0.45 + phase) * 1.7 + random() * 0.7);
    let previous;
    const rings = [
      [-24, 0.6],
      [-8, 0.99],
      [0.16, 0.91],
      [0.28, 0.87],
      [0.34, 0.92],
      [0.79, 0.78],
      [0.91, 0.83],
      [1, 0.78],
    ];
    for (const [j, [level, width]] of rings.entries()) {
      const ring = radius.map((ripple, i) => {
        const a = (i / count) * Math.PI * 2,
          w = (ripple * width + 0.022 * Math.sin(i * 5 + j * 0.95)) * r;
        return [
          x + Math.cos(a) * w,
          (level < 0 ? level : height * level) + lip[i],
          z + Math.sin(a) * w * 0.78,
        ];
      });
      if (previous)
        for (let i = 0; i < count; i++) {
          const next = (i + 1) % count,
            tint = strata[j - 1],
            value = 0.83 + 0.09 * Math.cos(i * 2.1) + random() * 0.16;
          triangle(previous[i], ring[i], ring[next], tint, value);
          triangle(previous[i], ring[next], previous[next], tint, value * 0.95);
        }
      previous = ring;
    }
    for (let i = 0; i < count; i++)
      triangle(previous[i], [x, height, z], previous[(i + 1) % count], 0x88c2ac, 0.94 + random() * 0.06);
    for (let i = 0; i < 6; i++) {
      const a = random() * Math.PI * 2,
        d = r * (0.25 + 0.32 * random());
      tree(x + Math.cos(a) * d, height, z + Math.sin(a) * d * 0.72, 0.65 + random() * 0.75);
    }
  }
  const outerExhibits = { 6: 'contact', 9: 'projects', 12: 'experience' };
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      distance = 91 + random() * 22,
      height = 6 + random() * 18;
    const x = Math.sin(a) * distance,
      z = Math.cos(a) * distance - 5;
    mesa(x, z, 13 + random() * 14, height);
    if (i % 3 === 0) observatory(x, height, z, 1 + random(), i % 2 ? 0xe56e42 : 0x32aaa8, outerExhibits[i]);
  }
  // A legible silhouette and a landmark on either side of the main entrance.
  for (const [x, z, r, h, s, color, exhibit] of [
    [-38, -56, 19, 10, 1.62, 0xd68b25, 'about'],
    [40, -66, 24, 15, 1.8, 0x8277ce, 'interests'],
  ]) {
    mesa(x, z, r, h);
    observatory(x, h, z, s, color, exhibit);
  }
  // The split, tilted solar dial is visible from the arrival terrace and in flight.
  const dial = new THREE.Group();
  dial.position.set(-15, 13, -62);
  dial.rotation.set(0.13, -0.32, -0.24);
  const enamel = new THREE.MeshLambertMaterial({ color: 0x257f96 });
  const gilt = new THREE.MeshLambertMaterial({ color: 0xffbd58 });
  for (const [radius, tube, start, arc, material] of [
    [9, 0.72, 0.12, Math.PI * 1.89, enamel],
    [7.6, 0.19, 0.28, Math.PI * 1.66, gilt],
    [9, 0.76, Math.PI * 0.26, Math.PI * 0.14, gilt],
    [9, 0.76, Math.PI * 1.22, Math.PI * 0.08, gilt],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 80, arc), material);
    ring.rotation.z = start;
    dial.add(ring);
  }
  const hub = new THREE.Mesh(new THREE.OctahedronGeometry(1.8), gilt);
  hub.scale.y = 1.6;
  dial.add(hub);
  scene.add(dial);
  piece(drum, -15, 1, -62, 5.4, 2, 5.4, 0x305267);
  piece(trunk, -15, 3.4, -62, 1.3, 4.8, 1.3, 0xe7c88d);
  for (const [x, z] of [
    [-29, -37],
    [-24, -43],
    [24, -44],
    [31, -36],
    [-39, 17],
    [37, 20],
    [-12, 39],
    [21, 36],
  ]) {
    const y = -0.8,
      scale = 0.85 + random() * 0.65;
    piece(drum, x, y - 0.5, z, 3.5, 1.1, 3.5, 0xad9367);
    piece(drum, x, y + 0.08, z, 3.55, 0.32, 3.55, 0x85b669);
    tree(x, y + 0.24, z, scale);
    tree(x + 1.4, y + 0.24, z - 0.8, scale * 0.55);
  }
  const terrain = new THREE.BufferGeometry();
  terrain.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrain.computeVertexNormals();
  const sandstone = new THREE.MeshLambertMaterial({ vertexColors: true });
  sandstone.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 rockPosition;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrockPosition = position;',
      );
    shader.fragmentShader =
      'varying vec3 rockPosition;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float cut = sin(dot(rockPosition.xz, vec2(.46,.21))) + .27*sin(rockPosition.z*1.8);
      float vein = fract(rockPosition.y*.39 + cut*.28 + .04*sin(rockPosition.x*2.));
      float edge = smoothstep(.03,.09,vein) * (1.-smoothstep(.12,.25,vein));
      float stone = smoothstep(.0,.12,diffuseColor.r-diffuseColor.g);
      diffuseColor.rgb *= 1. - stone * edge * (.09 + .12*smoothstep(-.5,.6,cut));
    `,
      );
  };
  scene.add(new THREE.Mesh(terrain, sandstone));
  const props = new THREE.MeshLambertMaterial({ flatShading: true });
  const domeMetal = props.clone();
  domeMetal.side = THREE.DoubleSide;
  for (const [geometry, entries] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, geometry === shutter ? domeMetal : props, entries.length);
    entries.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, shade.set(color));
    });
    scene.add(mesh);
  }
  return stations;
}
