import { CABINET_INNER_RIGHT, PLAYFIELD_LEFT, PLUNGER_WALL_X } from './config.js';

/**
 * Generates the complete geometric layout of Astraea: Clockwork Pinball
 * in 640x720 logical playfield coordinates.
 */
export function createTableLayout() {
  const walls = [];
  const archSegments = 28;
  const archCx = 320;
  const archCy = 175;
  const archRx = CABINET_INNER_RIGHT - archCx; // 292
  const archRy = 147; // apex y = 28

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

  // Left outer wall & lower-left apron toward drain
  walls.push(
    { x1: PLAYFIELD_LEFT, y1: 175, x2: PLAYFIELD_LEFT, y2: 608, restitution: 0.5, kind: 'wall' },
    { x1: PLAYFIELD_LEFT, y1: 608, x2: 236, y2: 706, restitution: 0.42, kind: 'apron' },
  );

  // Plunger lane right wall, floor, and divider wall
  walls.push(
    { x1: CABINET_INNER_RIGHT, y1: 175, x2: CABINET_INNER_RIGHT, y2: 686, restitution: 0.45, kind: 'wall' },
    { x1: PLUNGER_WALL_X, y1: 686, x2: CABINET_INNER_RIGHT, y2: 686, restitution: 0.3, kind: 'plunger_floor' },
    { x1: PLUNGER_WALL_X, y1: 175, x2: PLUNGER_WALL_X, y2: 686, restitution: 0.5, kind: 'divider' },
    { x1: PLUNGER_WALL_X, y1: 608, x2: 364, y2: 706, restitution: 0.42, kind: 'apron' },
  );

  // Left & Right Inlane guide rails feeding seamlessly onto main flippers
  walls.push(
    { x1: 76, y1: 505, x2: 76, y2: 568, restitution: 0.45, kind: 'inlane' },
    { x1: 76, y1: 568, x2: 204, y2: 628, restitution: 0.38, kind: 'inlane' },
    { x1: 524, y1: 505, x2: 524, y2: 568, restitution: 0.45, kind: 'inlane' },
    { x1: 524, y1: 568, x2: 396, y2: 628, restitution: 0.38, kind: 'inlane' },
  );

  // Top S-U-N Rollover dividers
  const laneXs = [228, 276, 324, 372];
  for (const lx of laneXs) {
    walls.push({ x1: lx, y1: 74, x2: lx, y2: 122, restitution: 0.55, kind: 'lane_fin' });
  }

  // Left Orbit inner divider (separates spinner lane from ramp entrance)
  walls.push({ x1: 118, y1: 178, x2: 118, y2: 248, restitution: 0.52, kind: 'divider' });

  // Backing rail behind A-R-C drop targets so ball never escapes
  walls.push({ x1: 42, y1: 306, x2: 92, y2: 400, restitution: 0.45, kind: 'backing' });

  // Upper-right mini-flipper guide rail
  walls.push({ x1: 572, y1: 256, x2: 540, y2: 344, restitution: 0.42, kind: 'mini_inlane' });

  // One-way gate at top of plunger lane: allows ball out (moving left), blocks re-entry (moving right)
  const oneWayGate = {
    x1: 572,
    y1: 175,
    x2: 564,
    y2: 102,
    passNormalX: -0.994,
    passNormalY: -0.109,
  };

  // Left & Right triangular slingshots (hypotenuse is active kicker)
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

  // Add passive back/side walls of slingshots
  for (const s of slingshots) {
    walls.push(
      { x1: s.ax, y1: s.ay, x2: s.cx, y2: s.cy, restitution: 0.5, kind: 'sling_side' },
      { x1: s.cx, y1: s.cy, x2: s.bx, y2: s.by, restitution: 0.5, kind: 'sling_side' },
    );
  }

  // Flipper definitions
  const flippers = [
    {
      id: 'left-main',
      side: 'left',
      px: 204,
      py: 628,
      length: 82,
      baseR: 11.5,
      tipR: 6.5,
      restAngle: 0.46,
      activeAngle: -0.54,
      upSpeed: 21,
      downSpeed: 13,
      angle: 0.46,
      prevAngle: 0.46,
      angularVel: 0,
      pressed: false,
    },
    {
      id: 'right-main',
      side: 'right',
      px: 396,
      py: 628,
      length: 82,
      baseR: 11.5,
      tipR: 6.5,
      restAngle: Math.PI - 0.46,
      activeAngle: Math.PI + 0.54,
      upSpeed: 21,
      downSpeed: 13,
      angle: Math.PI - 0.46,
      prevAngle: Math.PI - 0.46,
      angularVel: 0,
      pressed: false,
    },
    {
      id: 'right-upper',
      side: 'right',
      px: 540,
      py: 344,
      length: 54,
      baseR: 9,
      tipR: 5.5,
      restAngle: Math.PI - 0.55,
      activeAngle: Math.PI + 0.50,
      upSpeed: 23,
      downSpeed: 14,
      angle: Math.PI - 0.55,
      prevAngle: Math.PI - 0.55,
      angularVel: 0,
      pressed: false,
    },
  ];

  // 3 Top Pop Bumpers: SUN, MOON, COMET
  const bumpers = [
    { id: 'sun', label: 'SUN', x: 246, y: 206, radius: 24, kick: 660, color: '#FF9F1C', pulse: 0 },
    { id: 'moon', label: 'MOON', x: 354, y: 206, radius: 24, kick: 660, color: '#2EC4B6', pulse: 0 },
    { id: 'comet', label: 'COMET', x: 300, y: 276, radius: 24, kick: 690, color: '#F3D06B', pulse: 0 },
  ];

  // Rounded rubber posts around ramp mouths and lane tops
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

  // A-R-C Drop Targets along angled left bank
  const dropTargets = [
    { id: 'A', label: 'A', x1: 48, y1: 306, x2: 63, y2: 333, up: true, hitFlash: 0 },
    { id: 'R', label: 'R', x1: 66, y1: 338, x2: 81, y2: 365, up: true, hitFlash: 0 },
    { id: 'C', label: 'C', x1: 84, y1: 370, x2: 99, y2: 397, up: true, hitFlash: 0 },
  ];

  // Top S-U-N Rollover Sensors
  const rollovers = [
    { id: 'S', label: 'S', x: 252, y: 98, radius: 15, lit: true, pulse: 0 },
    { id: 'U', label: 'U', x: 300, y: 98, radius: 15, lit: false, pulse: 0 },
    { id: 'N', label: 'N', x: 348, y: 98, radius: 15, lit: false, pulse: 0 },
  ];

  // Upper-Left Brass Spinner
  const spinner = {
    x1: 32,
    y1: 222,
    x2: 114,
    y2: 222,
    cx: 73,
    cy: 222,
    spinVel: 0,
    phase: 0,
    tickAccum: 0,
  };

  // Celestial Vault Lock Kickout Hole
  const vault = {
    x: 184,
    y: 302,
    radius: 17,
    holdTimer: 0,
    cooldown: 0,
    pulse: 0,
  };

  // Two Elevated Wireform Ramps (Layer 1)
  const ramps = [
    {
      id: 'orbital',
      name: 'ORBITAL RAMP',
      color: '#2EC4B6',
      entryX: 154,
      entryY: 204,
      entryRadius: 23,
      minUpSpeed: 190,
      speed: 520,
      exitVx: 0,
      exitVy: 220,
      points: [
        { x: 154, y: 204 },
        { x: 138, y: 146 },
        { x: 98, y: 116 },
        { x: 62, y: 162 },
        { x: 54, y: 270 },
        { x: 52, y: 390 },
        { x: 66, y: 472 },
        { x: 94, y: 528 },
      ],
    },
    {
      id: 'eclipse',
      name: 'ECLIPSE RAMP',
      color: '#FF9F1C',
      entryX: 446,
      entryY: 212,
      entryRadius: 23,
      minUpSpeed: 190,
      speed: 540,
      exitVx: 0,
      exitVy: 220,
      points: [
        { x: 446, y: 212 },
        { x: 468, y: 144 },
        { x: 514, y: 120 },
        { x: 552, y: 174 },
        { x: 554, y: 292 },
        { x: 548, y: 404 },
        { x: 526, y: 482 },
        { x: 504, y: 530 },
      ],
    },
  ];

  // Precompute cumulative arc lengths for smooth ramp travel
  for (const ramp of ramps) {
    const segLengths = [0];
    let total = 0;
    for (let i = 1; i < ramp.points.length; i++) {
      const dx = ramp.points[i].x - ramp.points[i - 1].x;
      const dy = ramp.points[i].y - ramp.points[i - 1].y;
      total += Math.hypot(dx, dy);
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
    rollovers,
    spinner,
    vault,
    ramps,
    kickback,
  };
}

export function sampleRampPoint(ramp, dist) {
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
        tx: (p1.x - p0.x) / span,
        ty: (p1.y - p0.y) / span,
      };
    }
  }
  const last = ramp.points[ramp.points.length - 1];
  return { x: last.x, y: last.y, tx: 0, ty: 1 };
}
