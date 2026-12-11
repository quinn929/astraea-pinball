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
          pos: { x: -0.05, y: 13.7, z: 14.3 },
          target: { x: 0.0, y: 1.0, z: -0.8 },
          fov: 43,
        };
      } else if (mode === 'flipper') {
        // Dramatic low flipper-level perspective looking up the playfield
        rig.overridePose = {
          pos: { x: -1.3, y: 6.75, z: 11.45 },
          target: { x: 0.1, y: 0.68, z: -0.8 },
          fov: 43,
        };
      } else if (mode === 'multiball') {
        // Right-shoulder elevated action angle for 4-ball Grand Eclipse Wizard Mode
        rig.overridePose = {
          pos: { x: 2.35, y: 13.6, z: 12.9 },
          target: { x: -0.1, y: 0.85, z: -0.5 },
          fov: 43,
        };
      } else if (mode === 'title') {
        // Wide 3/4 showcase displaying full illuminated cabinet + backbox crown
        rig.overridePose = {
          pos: { x: -6.2, y: 10.6, z: 14.7 },
          target: { x: -1.05, y: 1.15, z: -0.9 },
          fov: 43,
        };
      } else {
        rig.overridePose = null;
      }
    },

    update(dt, balls, state, rng) {
      let desiredPos = { x: 0, y: 13.7, z: 14.3 };
      let desiredTarget = { x: 0, y: 1.0, z: -0.8 };
      let desiredFov = 43;

      if (rig.overridePose) {
        desiredPos = rig.overridePose.pos;
        desiredTarget = rig.overridePose.target;
        desiredFov = rig.overridePose.fov;
      } else if (state?.phase === 'title') {
        desiredPos = { x: -6.0, y: 10.6, z: 14.7 };
        desiredTarget = { x: -1.05, y: 1.15, z: -0.9 };
        desiredFov = 43;
      } else if (rig.preset === 'overhead') {
        desiredPos = { x: 0, y: 17.5, z: 4.5 };
        desiredTarget = { x: 0, y: 0, z: 0.0 };
        desiredFov = 40;
      } else if (rig.preset === 'dynamic' && balls.length > 0) {
        const focus = balls[0];
        const bx = toWorldX(focus.x);
        const bz = toWorldZ(focus.y);
        desiredPos = { x: bx * 0.22, y: 12.2, z: 12.1 + bz * 0.12 };
        desiredTarget = { x: bx * 0.14, y: 0.45, z: -0.25 + bz * 0.18 };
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
