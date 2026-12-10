import * as THREE from '../vendor/three/three.module.js';
import { floor, plazaCenterZ } from './portfolio-3d-controller.js';

// Trace a single reflected ray from each visible plaza tile against this frame's depth buffer.
export function createReflections(camera) {
  const frame = new THREE.WebGLRenderTarget(1, 1, {
    colorSpace: THREE.SRGBColorSpace,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  });
  const size = new THREE.Vector2();
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      sceneColor: { value: frame.texture }, sceneDepth: { value: frame.depthTexture },
      projection: { value: camera.projectionMatrix }, inverseProjection: { value: camera.projectionMatrixInverse },
      cameraWorld: { value: camera.matrixWorld }, worldView: { value: camera.matrixWorldInverse },
      floorY: { value: floor }, centerZ: { value: plazaCenterZ },
      near: { value: camera.near }, far: { value: camera.far },
    },
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D sceneColor, sceneDepth;
      uniform mat4 projection, inverseProjection, cameraWorld, worldView;
      uniform float floorY, centerZ, near, far;
      varying vec2 screenUV;

      float viewDepth(vec2 uv) {
        float d = texture2D(sceneDepth, uv).r;
        return near * far / (far - d * (far - near));
      }
      vec2 projectUV(vec3 p) {
        vec4 clip = projection * vec4(p, 1.);
        return .5 + .5 * clip.xy / clip.w;
      }
      vec3 reflectFloor(vec3 base) {
        float depth = texture2D(sceneDepth, screenUV).r;
        if (depth >= 1.) return base;
        vec4 h = inverseProjection * vec4(screenUV * 2. - 1., depth * 2. - 1., 1.);
        vec3 p = h.xyz / h.w;
        vec3 world = (cameraWorld * vec4(p, 1.)).xyz;
        if (abs(world.y-floorY) > .035 || length(world.xz-vec2(0.,centerZ)) > 42.) return base;
        vec3 normal = worldView[1].xyz;
        vec3 ray = reflect(normalize(p), normal);
        vec3 origin = p + .055 * normal;
        float previous = 0.;
        for (int i=0; i<36; i++) {
          float stepLength = .14 + float(i) * .092;
          float t = previous + stepLength;
          vec3 samplePoint = origin + ray * t;
          if (samplePoint.z >= -near) break;
          vec2 uv = projectUV(samplePoint);
          if (any(lessThanEqual(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.)))) break;
          float penetration = -samplePoint.z - viewDepth(uv);
          if (penetration >= 0. && penetration < .25 + stepLength) {
            float low = previous, high = t;
            for (int j=0; j<4; j++) {
              float middle = .5 * (low + high);
              vec3 q = origin + ray * middle;
              if (-q.z >= viewDepth(projectUV(q))) high = middle;
              else low = middle;
            }
            uv = projectUV(origin + ray * high);
            vec2 edge = min(uv, 1.-uv);
            float fade = smoothstep(0.,.045,min(edge.x,edge.y)) * (1.-smoothstep(30.,60.,high));
            float grazing = 1.-clamp(dot(-normalize(p),normal),0.,1.);
            return mix(base,texture2D(sceneColor,uv).rgb,fade * (.21 + .34 * grazing));
          }
          previous = t;
        }
        return base;
      }
      void main() {
        gl_FragColor = vec4(reflectFloor(texture2D(sceneColor, screenUV).rgb), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const composite = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  composite.add(quad);
  return {
    render(renderer, scene) {
      renderer.getDrawingBufferSize(size);
      frame.setSize(size.x, size.y);
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(composite, camera);
    },
    dispose() {
      frame.dispose();
      quad.geometry.dispose();
      material.dispose();
    },
  };
}
