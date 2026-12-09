export const TABLE_W = 640;
export const TABLE_H = 720;

export const PLAYFIELD_LEFT = 28;
export const PLAYFIELD_RIGHT = 572;
export const PLUNGER_WALL_X = 572;
export const CABINET_INNER_RIGHT = 612;
export const PLAYFIELD_CENTER_X = (PLAYFIELD_LEFT + PLAYFIELD_RIGHT) / 2;

export const BALL_RADIUS = 11.5;
export const GRAVITY = 780;
export const SUBSTEPS = 8;
export const FIXED_DT = 1 / 60;
export const MAX_BALL_SPEED = 1520;

export const BALL_SAVE_DURATION = 12.0;
export const MULTIBALL_SAVE_DURATION = 15.0;
export const COMBO_WINDOW = 6.5;

export const PALETTE = {
  midnight: '#0B132B',
  navy: '#162447',
  mahoganyDark: '#26110A',
  mahogany: '#3D1E14',
  mahoganyLight: '#5C2C1D',
  brass: '#D4AF37',
  brassBright: '#F3D06B',
  brassDim: '#7F6420',
  amber: '#FF9F1C',
  dmdOrange: '#FF6B1A',
  dmdBright: '#FFB703',
  teal: '#2EC4B6',
  ruby: '#E71D36',
  ivory: '#F6EFE0',
};

export const SCORES = {
  BUMPER: 750,
  SLINGSHOT: 450,
  DROP_TARGET: 1200,
  DROP_BANK_CLEAR: 8000,
  ROLLOVER_LANE: 600,
  ROLLOVER_SET: 4000,
  SPINNER_TICK: 350,
  ORBITAL_RAMP: 6000,
  ECLIPSE_RAMP: 7500,
  VAULT_LOCK: 10000,
  MULTIBALL_START: 15000,
  JACKPOT: 25000,
  KICKBACK_SAVE: 1500,
  END_BALL_BASE_BONUS: 1000,
};

export const DEFAULT_HIGH_SCORES = [
  { name: 'CASSIOPEIA', score: 185000 },
  { name: 'KEPLER-IV', score: 120000 },
  { name: 'TYCHO-B', score: 85000 },
  { name: 'HYPATIA', score: 50000 },
  { name: 'ORION', score: 25000 },
];
