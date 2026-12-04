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

  // A transparent rim wraps the body; the tapered tail points against velocity.
  const wake = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    uniforms: { travelTime: { value: 0 }, strength: { value: 0 } },
    vertexShader: `
      varying vec3 viewNormal, viewRay;
      varying vec2 surface;
      uniform float travelTime, strength;
      void main() {
        float tail = max(0., -position.z);
        float ripple = 1. + .03*cos(position.z*15.-travelTime*7.);
        vec3 p = vec3(position.xy * vec2(.88,.95) * ripple, position.z * (1.65 + tail*2.9*strength));
        vec4 view = modelViewMatrix * vec4(p,1.);
        viewNormal = normalize(normalMatrix * vec3(normal.xy,normal.z*.45));
        viewRay = -view.xyz;
        surface = vec2(atan(position.y,position.x),position.z);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec3 viewNormal, viewRay;
      varying vec2 surface;
      uniform float travelTime, strength;
      void main() {
        float rim = pow(1.-abs(dot(normalize(viewNormal),normalize(viewRay))), 2.);
        float streak = pow(max(0.,cos(surface.x*9.+surface.y*2.)),10.);
        float flow = smoothstep(.20,.90,cos(surface.y*12.-travelTime*10.+surface.x));
        float light = clamp(rim*1.25+streak*flow*.38,0.,1.);
        gl_FragColor = vec4(mix(vec3(.03,.55,.95),vec3(.73,1.,1.),light),strength*(.045+.68*light));
        #include <colorspace_fragment>
      }`,
  }));
  wake.visible = false;
  const forward = new THREE.Vector3(0, 0, 1), direction = new THREE.Vector3();
  function updateWake(pawn, air, boost, time) {
    wake.visible = boost > .025;
    if (!wake.visible) return;
    wake.position.copy(pawn.position);
    wake.position.y += 1.2;
    wake.quaternion.setFromUnitVectors(forward, direction.copy(air.velocity).normalize());
    wake.material.uniforms.strength.value = boost;
    wake.material.uniforms.travelTime.value = time;
  }
  return { skyMap, wake, updateWake };
}
