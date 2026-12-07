// Neon Cup: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. The pitch sits inside a small stadium bowl: stands
// ring the pitch and the crowd reacts when the ball crosses the line.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, in logical pixels. Goals sit on the left and right edges. */
export const PITCH = { x: 150, y: 110, width: 980, height: 500 };
export const GOAL = { halfWidth: 52, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** Players: 5 a side, goalkeeper plus four outfielders. */
export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 295,
  accel: 1500,
  /** How fast a sprinting player tires, and how fast they recover while walking. */
  staminaDrain: 34,
  staminaRegen: 22,
  /** Below this stamina a player is gassed: slower and shoots weaker. */
  gassedBelow: 25,
  gassedSpeed: 0.72,
  /** The ball sticks this far ahead of a dribbling player. */
  dribbleGap: 20,
  /** A pass or shot only counts when the ball is this close to the kicker. */
  kickReach: 34,
};

export const BALL = {
  radius: 9,
  /** Rolling friction: velocity kept per second. */
  friction: 0.62,
  /** Bounce off the boards (everything but the goal mouths). */
  wallBounce: 0.55,
  /** A shot's top speed, and how much a charged shot adds. */
  shotBase: 400,
  shotCharge: 460,
  passSpeed: 380,
  /** How long a shot stays in the air (its shadow splits from the ball). */
  airTime: 0.55,
  /** A soft pass settles at the receiver's feet; a hard ball keeps going. */
  trapSpeed: 240,
};

export const KEEPER = {
  /** How far off the goal line the keeper stands, and how fast they shuffle. */
  lineOffset: 26,
  shuffleSpeed: 235,
  diveSpeed: 520,
  /** Keeper dives when a shot is this close and heading at the goal. */
  diveRange: 280,
};

/** AI: how often the presser re-picks a target, and how far teammates spread. */
export const AI = {
  rethink: 0.25,
  pressDistance: 170,
  supportSpread: 150,
  /** The AI shoots from inside this distance to the goal. */
  shootRange: 220,
};

/** Seconds a goal celebration lasts before the next kickoff. */
export const CELEBRATION_SECONDS = 2.2;

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'neon-cup.best';

export const TEAMS = {
  home: { name: 'Azure', short: 'AZU', kit: '#2f7de1', trim: '#bfe0ff', socks: '#17457e' },
  away: { name: 'Crimson', short: 'CRI', kit: '#e14b4b', trim: '#ffd2d2', socks: '#7e1d1d' },
};

export const PALETTE = {
  backdrop: '#0b1020',
  stand: '#171d33',
  standRow: '#1f2745',
  pitchA: '#2e9e4f',
  pitchB: '#2a9448',
  line: 'rgba(255,255,255,0.92)',
  lineFaint: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  ball: '#f4f6f8',
  ballPatch: '#22262e',
  shadow: 'rgba(0,0,0,0.35)',
  panel: '#141a2e',
  panelEdge: '#2a3355',
  text: '#f2f5fa',
  muted: '#9aa5c0',
  gold: '#f2c94c',
  crowdA: '#e8b64c',
  crowdB: '#4fc3f7',
  crowdC: '#e5534b',
  crowdD: '#9b7ede',
  crowdE: '#f2f2f2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
