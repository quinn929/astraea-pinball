export const TABLE_W = 640;
export const TABLE_H = 720;

export const PLAYFIELD_LEFT = 28;
export const PLAYFIELD_RIGHT = 572;
export const PLUNGER_WALL_X = 572;
export const CABINET_INNER_RIGHT = 612;
export const PLAYFIELD_CENTER_X = (PLAYFIELD_LEFT + PLAYFIELD_RIGHT) / 2;

// 3D world-space conversion: table centered at origin (0, 0, 0)
export const WORLD_SCALE = 0.02;
export function toWorldX(x) {
  return (x - TABLE_W * 0.5) * WORLD_SCALE;
}
export function toWorldZ(y) {
  return (y - TABLE_H * 0.5) * WORLD_SCALE;
}
export function toWorldY(h = 0) {
  return h * WORLD_SCALE;
}

export const BALL_RADIUS = 12.2;
export const GRAVITY = 780;
export const SUBSTEPS = 8;
export const FIXED_DT = 1 / 60;
export const MAX_BALL_SPEED = 1540;

export const BALL_SAVE_DURATION = 12.0;
export const MULTIBALL_SAVE_DURATION = 15.0;
export const WIZARD_SAVE_DURATION = 18.0;
export const COMBO_WINDOW = 6.5;
export const SKILL_SHOT_WINDOW = 5.0;

export const CAMERA_PRESETS = ['player', 'dynamic', 'overhead'];

export const PALETTE = {
  midnight: '#081024',
  navy: '#122244',
  indigoGlow: '#1B3B73',
  walnutDark: '#1E0E08',
  walnut: '#34190F',
  walnutLight: '#572B19',
  brass: '#D9B243',
  brassBright: '#FFE082',
  brassDim: '#7A5E1B',
  amber: '#FF9E1B',
  dmdOrange: '#FF6D1A',
  dmdBright: '#FFC425',
  teal: '#2BF0DF',
  ruby: '#FF2A4B',
  violet: '#9D4EDD',
  ivory: '#FFF7E6',
};

export const SCORES = {
  BUMPER: 750,
  SLINGSHOT: 450,
  DROP_TARGET: 1200,
  DROP_BANK_CLEAR: 8000,
  STANDUP_TARGET: 1500,
  STANDUP_BANK_CLEAR: 12000,
  CAPTIVE_BELL: 15000,
  ROLLOVER_LANE: 600,
  ROLLOVER_SET: 4000,
  SPINNER_TICK: 350,
  ORBITAL_RAMP: 6000,
  ECLIPSE_RAMP: 7500,
  VAULT_LOCK: 10000,
  MULTIBALL_START: 15000,
  JACKPOT: 25000,
  SUPER_JACKPOT: 50000,
  WIZARD_START: 40000,
  SKILL_SHOT: 25000,
  KICKBACK_SAVE: 1500,
  END_BALL_BASE_BONUS: 1000,
};

export const OBSERVATORY_PETALS = [
  { id: 'solar', label: 'SOLAR', color: '#FF9E1B' },
  { id: 'lunar', label: 'LUNAR', color: '#2BF0DF' },
  { id: 'comet', label: 'COMET', color: '#FFE082' },
  { id: 'astral', label: 'ASTRAL', color: '#FF2A4B' },
];

export const DEFAULT_HIGH_SCORES = [
  { name: 'CASSIOPEIA', score: 250000 },
  { name: 'KEPLER-IV', score: 165000 },
  { name: 'TYCHO-B', score: 110000 },
  { name: 'HYPATIA', score: 65000 },
  { name: 'ORION', score: 30000 },
];
