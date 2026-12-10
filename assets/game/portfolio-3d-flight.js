import * as THREE from '../vendor/three/three.module.js';
import { spectrum } from './portfolio-3d-palette.js';

// Direction-space sky stays continuous through camera orbits and long flights.
export function createFlight(renderer) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { bowColors: { value: spectrum.map(hex => new THREE.Color(hex)) } },
    vertexShader: `
      varying vec3 bearing;
      void main() {
        bearing = position;
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }`,
    fragmentShader: `
      varying vec3 bearing;
      uniform vec3 bowColors[7];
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
        vec3 horizon = mix(vec3(.88,.73,.45), vec3(.40,.71,.83), smoothstep(-.8,.8,d.x));
        vec3 color = mix(horizon, vec3(.16,.19,.48), smoothstep(-.07,.55,d.y));
        // A soft arc belongs to one bearing in the sky, across cube-face seams.
        float radius = acos(clamp(dot(d, normalize(vec3(.02,-.31,-1.))), -1., 1.));
        float across = (.63 - radius) / .083;
        float band = clamp(across, 0., 1.) * 6.;
        int stop = min(int(band), 5);
        vec3 bow = mix(bowColors[stop], bowColors[stop+1], band-float(stop));
        float edge = smoothstep(-.16,.09,across) * (1.-smoothstep(.91,1.16,across));
        color = mix(color, bow, .76 * edge * smoothstep(-.04,.08,d.y));
        vec2 p = d.xz / max(.08, d.y+.14);
        float n = clouds(p*1.65);
        float mask = smoothstep(.50,.55,n)*smoothstep(-.07,.10,d.y);
        vec3 cloud = mix(vec3(.48,.59,.72),vec3(1.,.96,.86),smoothstep(.50,.59,n+.04*d.y));
        color = mix(color,cloud,mask*.78);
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

  // The far surface outlines the figure while the opaque traveler occludes its center.
  const aura = new THREE.Mesh(new THREE.SphereGeometry(1, 112, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide,
    uniforms: { time: { value: 0 }, power: { value: 0 }, opacity: { value: 0 } },
    vertexShader: `
      uniform float time, power;
      varying vec3 viewRay, shellNormal;
      varying float flame, height;
      void main() {
        float angle = atan(position.z, position.x);
        height = position.y;
        float curl = .65*sin(angle*3. + height*4. - time*2.);
        flame = pow(.5+.5*cos(angle*13.+curl+height*3.), 3.);
        float flowHeight = mix(height,-height,power);
        float tongue = flame*smoothstep(-.5,.75,flowHeight)*(1.-smoothstep(.76,1.,flowHeight));
        vec3 p = position * vec3(.59,1.15,.53);
        p.xz *= 1.+.21*power+.32*tongue;
        p.y += 1.04 + tongue*mix(.53,-.86,power);
        vec4 view = modelViewMatrix*vec4(p,1.);
        shellNormal = normalize(normalMatrix*(normal/vec3(.59,1.15,.53)));
        viewRay = -view.xyz;
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float power, opacity;
      varying vec3 viewRay, shellNormal;
      varying float flame, height;
      void main() {
        float rim = 1.-abs(dot(normalize(viewRay),normalize(shellNormal)));
        float band = smoothstep(.34,.86,rim+.21*flame);
        float edge = smoothstep(.82,.97,rim);
        float wisps = flame*smoothstep(-.60,.30,mix(height,-height,power));
        vec3 blue = mix(vec3(.011,.18,.75),vec3(.04,.84,1.),band);
        vec3 light = mix(blue,vec3(.85,1.,1.),max(edge,band*wisps));
        gl_FragColor = vec4(light,opacity*min(.94,.07+.52*band+.29*wisps+.10*power));
        #include <colorspace_fragment>
      }`,
  }));
  aura.visible = false;
  aura.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.04, 0), 2.1);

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
  function updateAura(opacity, power, time) {
    aura.visible = opacity > .001;
    aura.material.uniforms.opacity.value = opacity;
    aura.material.uniforms.power.value = power;
    aura.material.uniforms.time.value = time;
  }
  return { skyMap, aura, wake, updateAura, updateWake };
}
