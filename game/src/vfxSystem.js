import * as THREE from '../vendor/three.module.min.js';
import { WORLD_SCALE, toWorldX, toWorldY, toWorldZ } from './config.js';

/**
 * Renders 3D spark bursts, expanding ground shockwaves, luminous per-ball motion trails,
 * and crisp screen-projected score callout pills.
 */
export function createVfxSystem({ scene, camera, overlayContainer }) {
  // 1. Pooled 3D Spark Spheres (zero per-frame allocations)
  const MAX_SPARKS = 140;
  const sparkGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const sparkPool = Array.from({ length: MAX_SPARKS }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(sparkGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat };
  });

  // 2. Pooled Expanding Shockwave Rings
  const MAX_WAVES = 24;
  const waveGeo = new THREE.RingGeometry(0.75, 1.0, 32);
  const wavePool = Array.from({ length: MAX_WAVES }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff9e1b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat };
  });

  // 3. Per-ball Motion Trail Ribbons (4 balls x 15 trail beads)
  const trailGeo = new THREE.SphereGeometry(0.2, 10, 8);
  const trailGroups = Array.from({ length: 4 }, () =>
    Array.from({ length: 14 }, (_, k) => {
      const t = 1 - k / 14;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe082,
        transparent: true,
        opacity: t * 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, t };
    }),
  );

  // 4. Projected 3D->2D Floating Score Callouts
  const projVec = new THREE.Vector3();
  const pillPool = [];
  if (overlayContainer) {
    for (let i = 0; i < 6; i++) {
      const el = document.createElement('div');
      el.className = 'callout-pill';
      el.style.display = 'none';
      overlayContainer.appendChild(el);
      pillPool.push(el);
    }
  }

  return {
    sync({ balls, state, width, height }) {
      // Sparks
      for (let i = 0; i < MAX_SPARKS; i++) {
        const sp = state.sparks[i];
        const slot = sparkPool[i];
        if (!sp) {
          slot.mesh.visible = false;
          continue;
        }
        const alpha = Math.max(0, sp.life / sp.maxLife);
        slot.mesh.visible = true;
        slot.mesh.position.set(toWorldX(sp.x), toWorldY(sp.z ?? 10) + 0.06, toWorldZ(sp.y));
        slot.mesh.scale.setScalar((sp.size ?? 2.8) * 0.35 * (0.4 + alpha * 0.8));
        slot.mat.color.set(sp.color);
        slot.mat.opacity = alpha;
      }

      // Expanding Shockwaves
      for (let i = 0; i < MAX_WAVES; i++) {
        const wv = state.shockwaves[i];
        const slot = wavePool[i];
        if (!wv) {
          slot.mesh.visible = false;
          continue;
        }
        const progress = 1 - wv.life / wv.maxLife;
        const radius = (0.3 + progress * (wv.maxRadius * WORLD_SCALE));
        slot.mesh.visible = true;
        slot.mesh.position.set(toWorldX(wv.x), toWorldY(wv.z ?? 2) + 0.03, toWorldZ(wv.y));
        slot.mesh.scale.setScalar(radius);
        slot.mat.color.set(wv.color);
        slot.mat.opacity = Math.max(0, (1 - progress) * 0.78);
      }

      // Luminous Ball Comet Trails
      for (let bIdx = 0; bIdx < 4; bIdx++) {
        const ball = balls[bIdx];
        const ribbon = trailGroups[bIdx];
        const speed = ball ? Math.hypot(ball.vx, ball.vy) : 0;
        const activeTrail = ball && ball.trail && speed > 160 && !ball.capturedByVault;
        for (let k = 0; k < ribbon.length; k++) {
          const bead = ribbon[k];
          const sample = activeTrail ? ball.trail[k + 1] : null;
          if (!sample) {
            bead.mesh.visible = false;
            continue;
          }
          bead.mesh.visible = true;
          bead.mesh.position.set(
            toWorldX(sample.x),
            toWorldY(sample.z ?? 0) + 0.22,
            toWorldZ(sample.y),
          );
          const falloff = bead.t * Math.min(1, speed / 480);
          bead.mesh.scale.setScalar(0.38 + bead.t * 0.88);
          const trailCol = ball.layer === 1
            ? '#52FFF6'
            : state.multiballActive
              ? (bIdx % 2 === 0 ? '#FF4D29' : '#FFD147')
              : '#FFE082';
          bead.mat.color.set(trailCol);
          bead.mat.opacity = falloff * (ball.layer === 1 || state.multiballActive ? 0.66 : 0.48);
        }
      }

      // Screen-space projected score callouts
      for (let i = 0; i < pillPool.length; i++) {
        const el = pillPool[i];
        const p = state.floatingPopups[i];
        if (!p) {
          el.style.display = 'none';
          continue;
        }
        projVec.set(toWorldX(p.x), toWorldY(p.z ?? 28), toWorldZ(p.y));
        projVec.project(camera);
        if (projVec.z > 1) {
          el.style.display = 'none';
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * width;
        const sy = (-projVec.y * 0.5 + 0.5) * height;
        const alpha = Math.min(1, (p.life / p.maxLife) * 1.4);
        el.style.display = 'block';
        el.textContent = p.text;
        el.style.color = p.color;
        el.style.borderColor = p.color;
        el.style.opacity = alpha.toFixed(2);
        el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      }
    },
  };
}
