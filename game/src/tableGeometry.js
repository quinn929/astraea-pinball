import { CABINET_INNER_RIGHT, PLAYFIELD_LEFT, PLUNGER_WALL_X } from './config.js';

function interpolateSmoothRamp(controlPoints, samplesPerSeg = 6) {
  const result = [];
  const n = controlPoints.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = controlPoints[Math.max(0, i - 1)];
    const p1 = controlPoints[i];
    const p2 = controlPoints[i + 1];
    const p3 = controlPoints[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg + 1 : samplesPerSeg;
    for (let s = 0; s < steps; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a, b, c, d) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      result.push({
        x: cr(p0.x, p1.x, p2.x, p3.x),
        y: cr(p0.y, p1.y, p2.y, p3.y),
        z: Math.max(0, cr(p0.z, p1.z, p2.z, p3.z)),
      });
    }
  }
  return result;
}

/**
 * Generates the complete geometric layout and 3D ramp splines
 * of Astraea: Grand Orrery Pinball in 640x720 playfield coordinates.
 */
export function createTableGeometry() {
  const walls = [];
  const archSegments = 32;
  const archCx = 320;
  const archCy = 175;
  const archRx = CABINET_INNER_RIGHT - archCx;
  const archRy = 147;

  for (let i = 0; i < archSegments; i++) {
    const a0 = (Math.PI * i) / archSegments;
    const a1 = (Math.PI * (i + 1)) / archSegments;
    walls.push({
      x1: archCx + archRx * Math.cos(a0),
      y1: archCy - archRy * Math.sin(a0),
      x2: archCx + archRx * Math.cos(a1),
      y2: archCy - archRy * Math.sin(a1),
      restitution: 0.55,
      kind: 'arch',
    });
  }

  // Left outer wall & lower-left apron
  walls.push(
    { x1: PLAYFIELD_LEFT, y1: 175, x2: PLAYFIELD_LEFT, y2: 608, restitution: 0.5, kind: 'wall' },
    { x1: PLAYFIELD_LEFT, y1: 608, x2: 236, y2: 706, restitution: 0.42, kind: 'apron' },
  );

  // Shooter lane walls & lower-right apron
  walls.push(
    { x1: CABINET_INNER_RIGHT, y1: 175, x2: CABINET_INNER_RIGHT, y2: 686, restitution: 0.45, kind: 'wall' },
    { x1: PLUNGER_WALL_X, y1: 686, x2: CABINET_INNER_RIGHT, y2: 686, restitution: 0.3, kind: 'plunger_floor' },
    { x1: PLUNGER_WALL_X, y1: 175, x2: PLUNGER_WALL_X, y2: 686, restitution: 0.5, kind: 'divider' },
    { x1: PLUNGER_WALL_X, y1: 608, x2: 364, y2: 706, restitution: 0.42, kind: 'apron' },
  );

  // Inlane guide rails feeding cleanly onto the main flippers
  walls.push(
    { x1: 76, y1: 505, x2: 76, y2: 568, restitution: 0.45, kind: 'inlane' },
    { x1: 76, y1: 568, x2: 204, y2: 628, restitution: 0.38, kind: 'inlane' },
    { x1: 524, y1: 505, x2: 524, y2: 568, restitution: 0.45, kind: 'inlane' },
    { x1: 524, y1: 568, x2: 396, y2: 628, restitution: 0.38, kind: 'inlane' },
  );

  // Top S-U-N lane fins
  for (const lx of [228, 276, 324, 372]) {
    walls.push({ x1: lx, y1: 74, x2: lx, y2: 122, restitution: 0.55, kind: 'lane_fin' });
  }

  // Left orbit divider & A-R-C drop-target backing rail
  walls.push(
    { x1: 118, y1: 178, x2: 118, y2: 248, restitution: 0.52, kind: 'divider' },
    { x1: 42, y1: 306, x2: 92, y2: 400, restitution: 0.45, kind: 'backing' },
    { x1: 572, y1: 256, x2: 540, y2: 344, restitution: 0.42, kind: 'mini_inlane' },
  );

  const oneWayGate = {
    x1: 572,
    y1: 175,
    x2: 564,
    y2: 102,
    passNormalX: -0.994,
    passNormalY: -0.109,
  };

  const slingshots = [
    {
      id: 'left-sling',
      ax: 114, ay: 488,
      bx: 174, by: 590,
      cx: 114, cy: 558,
      kickSpeed: 640,
      pulse: 0,
    },
    {
      id: 'right-sling',
      ax: 486, ay: 488,
      bx: 426, by: 590,
      cx: 486, cy: 558,
      kickSpeed: 640,
      pulse: 0,
    },
  ];

  for (const s of slingshots) {
    walls.push(
      { x1: s.ax, y1: s.ay, x2: s.cx, y2: s.cy, restitution: 0.5, kind: 'sling_side' },
      { x1: s.cx, y1: s.cy, x2: s.bx, y2: s.by, restitution: 0.5, kind: 'sling_side' },
    );
  }

  const flippers = [
    {
      id: 'left-main',
      side: 'left',
      px: 204,
      py: 628,
      length: 84,
      baseR: 12,
      tipR: 6.8,
      restAngle: 0.46,
      activeAngle: -0.54,
      upSpeed: 22,
      downSpeed: 13.5,
      angle: 0.46,
      prevAngle: 0.46,
      angularVel: 0,
      pressed: false,
      cradleBoost: 0,
    },
    {
      id: 'right-main',
      side: 'right',
      px: 396,
      py: 628,
      length: 84,
      baseR: 12,
      tipR: 6.8,
      restAngle: Math.PI - 0.46,
      activeAngle: Math.PI + 0.54,
      upSpeed: 22,
      downSpeed: 13.5,
      angle: Math.PI - 0.46,
      prevAngle: Math.PI - 0.46,
      angularVel: 0,
      pressed: false,
      cradleBoost: 0,
    },
    {
      id: 'right-upper',
      side: 'right',
      px: 540,
      py: 344,
      length: 56,
      baseR: 9.5,
      tipR: 5.5,
      restAngle: Math.PI - 0.55,
      activeAngle: Math.PI + 0.50,
      upSpeed: 24,
      downSpeed: 14.5,
      angle: Math.PI - 0.55,
      prevAngle: Math.PI - 0.55,
      angularVel: 0,
      pressed: false,
      cradleBoost: 0,
    },
  ];

  const bumpers = [
    { id: 'sun', label: 'SUN', x: 244, y: 204, radius: 24, kick: 660, color: '#FF9E1B', pulse: 0 },
    { id: 'moon', label: 'MOON', x: 356, y: 204, radius: 24, kick: 660, color: '#2BF0DF', pulse: 0 },
    { id: 'comet', label: 'COMET', x: 300, y: 276, radius: 24, kick: 700, color: '#FFE082', pulse: 0 },
  ];

  const posts = [
    { x: 228, y: 74, radius: 6, restitution: 0.72 },
    { x: 276, y: 74, radius: 6, restitution: 0.72 },
    { x: 324, y: 74, radius: 6, restitution: 0.72 },
    { x: 372, y: 74, radius: 6, restitution: 0.72 },
    { x: 76, y: 505, radius: 6, restitution: 0.68 },
    { x: 524, y: 505, radius: 6, restitution: 0.68 },
    { x: 128, y: 210, radius: 7, restitution: 0.7 },
    { x: 180, y: 210, radius: 7, restitution: 0.7 },
    { x: 420, y: 218, radius: 7, restitution: 0.7 },
    { x: 472, y: 218, radius: 7, restitution: 0.7 },
  ];

  const dropTargets = [
    { id: 'A', label: 'A', x1: 48, y1: 306, x2: 63, y2: 333, up: true, hitFlash: 0, dropAnim: 0 },
    { id: 'R', label: 'R', x1: 66, y1: 338, x2: 81, y2: 365, up: true, hitFlash: 0, dropAnim: 0 },
    { id: 'C', label: 'C', x1: 84, y1: 370, x2: 99, y2: 397, up: true, hitFlash: 0, dropAnim: 0 },
  ];

  // O-R-B Mid-Right Brass Standup Targets
  const standupTargets = [
    { id: 'O', label: 'O', x1: 522, y1: 390, x2: 515, y2: 412, lit: false, hitFlash: 0 },
    { id: 'R2', label: 'R', x1: 512, y1: 418, x2: 505, y2: 440, lit: false, hitFlash: 0 },
    { id: 'B', label: 'B', x1: 502, y1: 446, x2: 495, y2: 468, lit: false, hitFlash: 0 },
  ];

  // Physical Captive Brass Ball & Starlight Bell Track
  const captiveBall = {
    startX: 395,
    startY: 344,
    endX: 425,
    endY: 298,
    progress: 0.0, // 0 = rest cradle, 1 = bell strike
    vel: 0,
    radius: 11.5,
    bellPulse: 0,
  };

  const rollovers = [
    { id: 'S', label: 'S', x: 252, y: 98, radius: 15, lit: true, pulse: 0 },
    { id: 'U', label: 'U', x: 300, y: 98, radius: 15, lit: false, pulse: 0 },
    { id: 'N', label: 'N', x: 348, y: 98, radius: 15, lit: false, pulse: 0 },
  ];

  const spinner = {
    x1: 32,
    y1: 222,
    x2: 114,
    y2: 222,
    cx: 73,
    cy: 222,
    spinVel: 0,
    phase: 0,
  };

  // Celestial Vault Kickout Hole + Elevated Brass Orrery Anchor
  const vault = {
    x: 182,
    y: 304,
    radius: 17.5,
    cooldown: 0,
    pulse: 0,
  };

  const orrery = {
    x: 300,
    y: 138,
    z: 68,
  };

  // Smooth 3D Elevated Wireform & Acrylic Ramps (with z height!)
  const orbitalControl = [
    { x: 154, y: 204, z: 4 },
    { x: 138, y: 146, z: 34 },
    { x: 98, y: 112, z: 62 },
    { x: 60, y: 158, z: 68 },
    { x: 54, y: 266, z: 58 },
    { x: 52, y: 386, z: 44 },
    { x: 66, y: 472, z: 24 },
    { x: 94, y: 528, z: 6 },
  ];

  const eclipseControl = [
    { x: 446, y: 212, z: 4 },
    { x: 468, y: 144, z: 34 },
    { x: 514, y: 114, z: 62 },
    { x: 552, y: 170, z: 68 },
    { x: 554, y: 290, z: 58 },
    { x: 548, y: 404, z: 42 },
    { x: 526, y: 482, z: 22 },
    { x: 504, y: 530, z: 6 },
  ];

  const ramps = [
    {
      id: 'orbital',
      name: 'ORBITAL RAMP',
      color: '#2BF0DF',
      entryX: 154,
      entryY: 204,
      entryRadius: 24,
      minUpSpeed: 185,
      speed: 530,
      exitVx: 0,
      exitVy: 225,
      points: interpolateSmoothRamp(orbitalControl, 6),
    },
    {
      id: 'eclipse',
      name: 'ECLIPSE RAMP',
      color: '#FF9E1B',
      entryX: 446,
      entryY: 212,
      entryRadius: 24,
      minUpSpeed: 185,
      speed: 545,
      exitVx: 0,
      exitVy: 225,
      points: interpolateSmoothRamp(eclipseControl, 6),
    },
  ];

  for (const ramp of ramps) {
    const segLengths = [0];
    let total = 0;
    for (let i = 1; i < ramp.points.length; i++) {
      const dx = ramp.points[i].x - ramp.points[i - 1].x;
      const dy = ramp.points[i].y - ramp.points[i - 1].y;
      const dz = ramp.points[i].z - ramp.points[i - 1].z;
      total += Math.hypot(dx, dy, dz);
      segLengths.push(total);
    }
    ramp.cumLengths = segLengths;
    ramp.totalLength = total;
  }

  const kickback = {
    x: 52,
    y: 598,
    radius: 18,
    cooldown: 0,
    pulse: 0,
  };

  return {
    walls,
    oneWayGate,
    slingshots,
    flippers,
    bumpers,
    posts,
    dropTargets,
    standupTargets,
    captiveBall,
    rollovers,
    spinner,
    vault,
    orrery,
    ramps,
    kickback,
  };
}

export function sampleRampPoint3D(ramp, dist) {
  const clamped = Math.max(0, Math.min(ramp.totalLength, dist));
  const cum = ramp.cumLengths;
  for (let i = 1; i < cum.length; i++) {
    if (clamped <= cum[i] || i === cum.length - 1) {
      const span = Math.max(0.001, cum[i] - cum[i - 1]);
      const t = (clamped - cum[i - 1]) / span;
      const p0 = ramp.points[i - 1];
      const p1 = ramp.points[i];
      return {
        x: p0.x + (p1.x - p0.x) * t,
        y: p0.y + (p1.y - p0.y) * t,
        z: p0.z + (p1.z - p0.z) * t,
        tx: (p1.x - p0.x) / span,
        ty: (p1.y - p0.y) / span,
        tz: (p1.z - p0.z) / span,
      };
    }
  }
  const last = ramp.points[ramp.points.length - 1];
  return { x: last.x, y: last.y, z: last.z, tx: 0, ty: 1, tz: 0 };
}
