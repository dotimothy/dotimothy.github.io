import * as THREE from '../vendor/three/three.module.js';

// Direction-space sky stays continuous through camera orbits and long flights.
export function createFlight(renderer) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 bearing;
      void main() {
        bearing = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 bearing;
      float hash(vec2 p) { return fract(sin(mod(dot(p, vec2(127.1,311.7)), 6.28318))*43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)), hash(i+1.),f.x),f.y);
      }
      float clouds(vec2 p) {
        return .55*noise(p)+.26*noise(p*2.13)+.13*noise(p*4.26)+.06*noise(p*9.);
      }
      void main() {
        vec3 d = normalize(bearing);
        vec3 color = mix(vec3(.56,.85,.92),vec3(.025,.25,.65),smoothstep(-.10,.72,d.y));
        vec2 p = d.xz / max(.08, d.y+.14);
        float n = clouds(p*1.65);
        float mask = smoothstep(.50,.55,n)*smoothstep(-.07,.10,d.y);
        vec3 cloud = mix(vec3(.52,.72,.87),vec3(1.,.97,.83),smoothstep(.50,.59,n+.04*d.y));
        color = mix(color,cloud,mask*.94);
        float sun = distance(d,normalize(vec3(-.62,.34,-1.)));
        color += vec3(.45,.29,.11)*exp(-sun*9.) + vec3(.9,.8,.55)*(1.-smoothstep(.046,.049,sun));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  // Bake the static sky once so the cloud shader costs nothing per flight frame.
  const backdrop = new THREE.Scene();
  backdrop.add(sky);
  const skyMap = new THREE.WebGLCubeRenderTarget(512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  new THREE.CubeCamera(.1, 2, skyMap).update(renderer, backdrop);
  sky.geometry.dispose();
  sky.material.dispose();

  // Long tapered strokes follow the player's heading during powered flight.
  const vertices = [];
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const x = .56 * Math.cos(angle), y = .58 * Math.sin(angle);
    const width = .032 + .012 * (i % 3);
    vertices.push(x-width, y+.94, -.12, x+width, y+.94, -.12,
      x*.54, .96+y*.54, -1.25-(i%4)*.38);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const wake = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: 0x93f9ff, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false,
  }));
  wake.visible = false;
  return { skyMap, wake };
}
