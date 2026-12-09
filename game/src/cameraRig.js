import { CAMERA_PRESETS, toWorldX, toWorldZ } from './config.js';

/**
 * Manages 3D camera presets, dramatic shot angles, and cabinet nudge shake.
 */
export function createCameraRig(camera) {
  const rig = {
    preset: 'player',
    currentPos: { x: 0, y: 12.2, z: 11.4 },
    currentTarget: { x: 0, y: 0.1, z: 0.45 },
    overridePose: null,

    cyclePreset(state) {
      const idx = CAMERA_PRESETS.indexOf(rig.preset);
      rig.preset = CAMERA_PRESETS[(idx + 1) % CAMERA_PRESETS.length];
      if (state) state.cameraPreset = rig.preset;
      return rig.preset;
    },

    setShotCamera(mode) {
      if (mode === 'cover') {
        rig.overridePose = {
          pos: { x: -0.25, y: 13.5, z: 12.1 },
          target: { x: -0.05, y: 0.2, z: -0.05 },
          fov: 42,
        };
      } else if (mode === 'flipper') {
        rig.overridePose = {
          pos: { x: -0.38, y: 11.4, z: 11.6 },
          target: { x: -0.18, y: 0.1, z: 1.05 },
          fov: 40,
        };
      } else if (mode === 'multiball') {
        rig.overridePose = {
          pos: { x: 0.35, y: 13.3, z: 12.1 },
          target: { x: 0.0, y: 0.25, z: 0.05 },
          fov: 42,
        };
      } else if (mode === 'title') {
        // Oblique 3/4 showcase angle shifted cleanly right of the floating title plaque
        rig.overridePose = {
          pos: { x: -5.4, y: 11.0, z: 13.1 },
          target: { x: -1.35, y: 0.45, z: -0.35 },
          fov: 42,
        };
      } else {
        rig.overridePose = null;
      }
    },

    update(dt, balls, state, rng) {
      let desiredPos = { x: 0, y: 13.5, z: 12.1 };
      let desiredTarget = { x: 0, y: 0.2, z: -0.05 };
      let desiredFov = 42;

      if (rig.overridePose) {
        desiredPos = rig.overridePose.pos;
        desiredTarget = rig.overridePose.target;
        desiredFov = rig.overridePose.fov;
      } else if (state?.phase === 'title') {
        desiredPos = { x: -5.2, y: 11.0, z: 13.1 };
        desiredTarget = { x: -1.3, y: 0.45, z: -0.35 };
        desiredFov = 42;
      } else if (rig.preset === 'overhead') {
        desiredPos = { x: 0, y: 17.5, z: 4.5 };
        desiredTarget = { x: 0, y: 0, z: 0.0 };
        desiredFov = 40;
      } else if (rig.preset === 'dynamic' && balls.length > 0) {
        const focus = balls[0];
        const bx = toWorldX(focus.x);
        const bz = toWorldZ(focus.y);
        desiredPos = { x: bx * 0.22, y: 12.6, z: 11.6 + bz * 0.12 };
        desiredTarget = { x: bx * 0.14, y: 0.18, z: 0.05 + bz * 0.18 };
        desiredFov = 41;
      }

      const blend = rig.overridePose ? 1 : Math.min(1, dt * 5.2);
      rig.currentPos.x += (desiredPos.x - rig.currentPos.x) * blend;
      rig.currentPos.y += (desiredPos.y - rig.currentPos.y) * blend;
      rig.currentPos.z += (desiredPos.z - rig.currentPos.z) * blend;
      rig.currentTarget.x += (desiredTarget.x - rig.currentTarget.x) * blend;
      rig.currentTarget.y += (desiredTarget.y - rig.currentTarget.y) * blend;
      rig.currentTarget.z += (desiredTarget.z - rig.currentTarget.z) * blend;

      let sx = 0;
      let sy = 0;
      if (state && state.shakeTime > 0 && rng) {
        const mag = state.shakeIntensity * 0.015 * Math.min(1, state.shakeTime * 5);
        sx = rng.range(-mag, mag);
        sy = rng.range(-mag, mag);
      }

      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov += (desiredFov - camera.fov) * blend;
        camera.updateProjectionMatrix();
      }

      camera.position.set(rig.currentPos.x + sx, rig.currentPos.y + sy, rig.currentPos.z);
      camera.lookAt(rig.currentTarget.x, rig.currentTarget.y, rig.currentTarget.z);
    },
  };

  return rig;
}
