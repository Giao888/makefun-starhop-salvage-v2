// Starhop Salvage — tuning constants.
// One place for every number the game balances on, so a tweak never means
// hunting through the simulation or the renderer.

export const WORLD_W = 1280;
export const WORLD_H = 720;

export const DEFAULT_SEED = 1;

// How much of the sector there is to explore.
export const WRECK_COUNT = 10;
export const PLANET_COUNT = 3;
export const DEPOT_COUNT = 2;
export const STAR_COUNT = 170;

// What winning takes: strip this many cores, then bring the rig home.
export const CORES_TO_WIN = 6;

// The ship.
export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const FUEL_START = 100;
export const HULL_START = 100;
export const CREDITS_START = 20;
export const THRUST_ACCEL = 260;
export const THRUST_FUEL_PER_S = 3;
export const DRAG_PER_S = 0.4;
export const SHIP_RADIUS = 11;

// Jumping: click a body inside the jump ring to fly straight to it.
export const JUMP_RANGE = 430;
export const JUMP_BASE_FUEL = 6;
export const JUMP_FUEL_PER_PX = 0.02;

// Salvage: hold position beside a wreck and strip its core.
export const SALVAGE_RANGE = 78;
export const SALVAGE_TIME_S = 2.5;
export const SALVAGE_CREDITS_MIN = 40;
export const SALVAGE_CREDITS_MAX = 90;
export const HAZARD_CHANCE = 0.3;
export const HAZARD_HULL_DAMAGE = 12;

// Refuel: dock at a depot and trade credits for fuel.
export const DOCK_RANGE = 64;
export const FUEL_PER_CREDIT = 2;

// Home: return here with every core to finish the run.
export const HOME_RANGE = 84;

// The decay ring: it shrinks through the run, and space outside it eats hull.
export const RING_START_R = 660;
export const RING_MIN_R = 180;
export const RING_SHRINK_PER_S = 1.6;
export const RING_CENTER_X = WORLD_W / 2;
export const RING_CENTER_Y = WORLD_H / 2;
export const OUTSIDE_RING_HULL_PER_S = 2;

// Scoring: credits banked, cores stripped, and time left in the tank.
export const SCORE_PER_CORE = 100;
export const SCORE_PER_CREDIT = 1;

// The palette. Deep space, warm salvage targets, cold ship, red danger.
export const PALETTE = {
  space: '#070a14',
  spaceEdge: '#0b1024',
  star: '#dfe8ff',
  starDim: '#8b98c4',
  ship: '#7ef3ff',
  shipGlow: 'rgba(126, 243, 255, 0.35)',
  wreck: '#ffb454',
  wreckCore: '#ffd166',
  planetA: '#6fd3a7',
  planetB: '#7aa8ff',
  planetC: '#e08bb0',
  depot: '#7dff9a',
  home: '#ffd166',
  ring: 'rgba(255, 92, 92, 0.85)',
  ringFill: 'rgba(255, 92, 92, 0.05)',
  jumpRing: 'rgba(126, 243, 255, 0.35)',
  hudPanel: 'rgba(6, 12, 26, 0.82)',
  hudBorder: 'rgba(126, 243, 255, 0.35)',
  hudText: '#dfe8ff',
  hudDim: '#8b98c4',
  hudGood: '#7dff9a',
  hudWarn: '#ffd166',
  hudBad: '#ff5c5c',
  logText: '#c9d4f2',
};
