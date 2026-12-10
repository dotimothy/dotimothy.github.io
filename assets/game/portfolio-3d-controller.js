import * as THREE from '../vendor/three/three.module.js';

export const floor = -.39;
export const plazaRadius = 39;
export const plazaCenterZ = -5;
export function constrainToPlaza(position) {
  const radius = Math.hypot(position.x, position.z - plazaCenterZ);
  if (radius > plazaRadius) {
    position.x *= plazaRadius / radius;
    position.z = plazaCenterZ + (position.z - plazaCenterZ) * plazaRadius / radius;
  }
}

export function createController(pawn) {
  const velocity = new THREE.Vector2();
  const desired = new THREE.Vector2();
  const airVelocity = new THREE.Vector3(), airTarget = new THREE.Vector3();
  const air = { velocity: airVelocity, boost: 0, speed: 0, climb: 0, bank: 0 };
  const look = new THREE.Vector3();
  const obstruction = new THREE.Raycaster();
  const intersections = [];
  let yaw = 0, pitch = 0, lift = 0, verticalSpeed = 0, stride = 0;

  function movement(sideways, forward) {
    return desired.set(sideways * Math.cos(yaw) - forward * Math.sin(yaw),
      -sideways * Math.sin(yaw) - forward * Math.cos(yaw)).clampLength(0, 1);
  }

  return {
    air,
    get moving() { return velocity.lengthSq() > .0001 || lift > 0 || verticalSpeed > 0; },
    reset(cameraYaw = yaw, cameraPitch = pitch) {
      yaw = cameraYaw;
      pitch = cameraPitch;
      lift = verticalSpeed = stride = 0;
      velocity.set(0, 0);
      airVelocity.set(0, 0, 0);
      air.boost = air.speed = air.climb = air.bank = 0;
    },
    orbit(dx, dy) {
      yaw -= dx * .005;
      pitch = THREE.MathUtils.clamp(pitch + dy * .004, -.43, .95);
    },
    track(point, dt, snap) {
      const dx = pawn.position.x - point.x, dz = pawn.position.z - point.z;
      const angle = Math.atan2(dx, dz) - yaw;
      const blend = snap ? 1 : 1 - Math.exp(-10 * dt);
      yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * blend;
      const tilt = Math.atan2(pawn.position.y - point.y - 1.5, Math.max(2, Math.hypot(dx, dz)));
      pitch += (THREE.MathUtils.clamp(tilt, -.40, .85) - pitch) * blend;
    },
    recenter() { yaw = pitch = 0; },
    jump() {
      if (lift === 0 && verticalSpeed === 0) verticalSpeed = 6.4;
    },
    fly(dt, sideways, forward, climb, fast, locked = false) {
      const direction = movement(sideways, forward);
      const tilt = fast && forward > 0 && !climb ? -pitch : 0;
      airTarget.set(direction.x * Math.cos(tilt), climb || forward * Math.sin(tilt), direction.y * Math.cos(tilt));
      airTarget.clampLength(0, 1).multiplyScalar(fast ? 34 : 8.5);
      // Scale only the vertical component so steering still feels the same during a dive.
      if (climb < 0) airTarget.y *= fast ? 1.25 : 2;
      const accelerating = airTarget.lengthSq() > .001;
      // Integrate the exponential response over the frame so stopping distance
      // and turn radius are consistent across the different graphics presets.
      const response = accelerating ? (fast ? 7 : 13) : 22;
      const lag = -Math.expm1(-response * dt);
      pawn.position.addScaledVector(airTarget, dt - lag / response).addScaledVector(airVelocity, lag / response);
      airVelocity.lerp(airTarget, lag);
      if (!accelerating && airVelocity.lengthSq() < .001) airVelocity.set(0, 0, 0);
      pawn.position.y = THREE.MathUtils.clamp(pawn.position.y, .5, 75);
      if ((pawn.position.y === .5 && airVelocity.y < 0) || (pawn.position.y === 75 && airVelocity.y > 0)) airVelocity.y = 0;
      air.speed = airVelocity.length();
      air.boost = THREE.MathUtils.smoothstep(air.speed, 9, 32);
      air.climb = air.speed > .1 ? airVelocity.y / air.speed : 0;
      const horizontal = Math.hypot(airVelocity.x, airVelocity.z);
      const heading = locked ? yaw + Math.PI : horizontal > .3 ? Math.atan2(airVelocity.x, airVelocity.z) : pawn.rotation.y;
      const delta = heading - pawn.rotation.y;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      pawn.rotation.y += turn * -Math.expm1(-14 * dt);
      air.bank = THREE.MathUtils.damp(air.bank, THREE.MathUtils.clamp(-turn, -.68, .68), 9, dt);
    },
    walk(dt, sideways, forward, sprint, traveler, reducedMotion, portals, sneak) {
      movement(sideways, forward).multiplyScalar(sneak ? 1.5 : sprint ? 7.4 : 3.7);
      velocity.lerp(desired, 1 - Math.exp(-(desired.lengthSq() ? 10 : 15) * dt));
      if (!desired.lengthSq() && velocity.lengthSq() < .0001) velocity.set(0, 0);
      const speed = velocity.length();
      pawn.position.x += velocity.x * dt;
      pawn.position.z += velocity.y * dt;
      if (speed > 0) for (const { stand, id } of portals) {
        if (id === 'return-2d') continue;
        const x = pawn.position.x - stand.position.x, z = pawn.position.z - stand.position.z;
        const separation = Math.hypot(x, z);
        if (separation > 0 && separation < 1.55) {
          pawn.position.x = stand.position.x + 1.55 * x / separation;
          pawn.position.z = stand.position.z + 1.55 * z / separation;
        }
      }
      constrainToPlaza(pawn.position);
      if (speed > .05) {
        const target = Math.atan2(velocity.x, velocity.y);
        const angle = target - pawn.rotation.y;
        pawn.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-15 * dt));
      }
      if (dt > 0 && (lift > 0 || verticalSpeed > 0)) {
        lift = Math.max(0, lift + verticalSpeed * dt - 9 * dt * dt);
        verticalSpeed = lift ? verticalSpeed - 18 * dt : 0;
      }
      pawn.position.y = floor + lift;
      stride += speed * dt * 3.6;
      traveler.stride(reducedMotion ? 0 : Math.sin(stride) * Math.min(1.55, speed / 3.7),
        Math.min(1, lift * 2));
    },
    frame(camera, airborne, obstacles) {
      const angle = yaw;
      const elevation = THREE.MathUtils.clamp((airborne ? .18 : .29) + pitch, -.30, 1.25);
      const distance = airborne ? 7.2 : 6.6;
      const x = Math.sin(angle), z = Math.cos(angle);
      const baseY = airborne ? pawn.position.y + 1.65 : floor + 1.45 + lift * .45;
      const shoulder = airborne ? .5 : .95;
      camera.position.set(pawn.position.x + shoulder * z + x * Math.cos(elevation) * distance,
        Math.max(floor + .45, baseY + Math.sin(elevation) * distance),
        pawn.position.z - shoulder * x + z * Math.cos(elevation) * distance);
      const lead = airborne ? 4.5 : .55;
      look.set(pawn.position.x + shoulder * z - x * lead, baseY, pawn.position.z - shoulder * x - z * lead);
      if (obstacles) {
        obstruction.ray.origin.copy(look);
        obstruction.ray.direction.copy(camera.position).sub(look);
        obstruction.far = obstruction.ray.direction.length();
        obstruction.ray.direction.normalize();
        intersections.length = 0;
        obstruction.intersectObjects(obstacles, false, intersections);
        if (intersections.length) {
          obstruction.ray.at(Math.max(.35, intersections[0].distance - .18), camera.position);
        }
      }
      camera.lookAt(look);
    },
  };
}

// Values inside the radial dead zone leave both axes at rest.
export function readStick(pad, firstAxis, target) {
  target.set(pad?.axes[firstAxis] || 0, pad?.axes[firstAxis + 1] || 0);
  const length = target.length();
  return length <= .16 ? target.set(0, 0)
    : target.multiplyScalar(Math.min(1, (length - .16) / .84) / length);
}
