// Starhop Salvage — the ship.
// Holds the rig's state (position, fuel, hull, credits, cores, log) and the
// rules that spend it: thrust, jumping, salvaging a wreck, refuelling at a
// depot, and the decay ring eating hull outside it. Every function here is
// pure over the state it is handed plus a fixed dt — no wall clock.

import {
  WORLD_W,
  WORLD_H,
  FUEL_MAX,
  HULL_MAX,
  FUEL_START,
  HULL_START,
  CREDITS_START,
  CORES_TO_WIN,
  THRUST_ACCEL,
  THRUST_FUEL_PER_S,
  DRAG_PER_S,
  SHIP_RADIUS,
  JUMP_RANGE,
  JUMP_BASE_FUEL,
  JUMP_FUEL_PER_PX,
  SALVAGE_RANGE,
  SALVAGE_TIME_S,
  HAZARD_CHANCE,
  HAZARD_HULL_DAMAGE,
  DOCK_RANGE,
  FUEL_PER_CREDIT,
  HOME_RANGE,
  RING_MIN_R,
  RING_SHRINK_PER_S,
  OUTSIDE_RING_HULL_PER_S,
  SCORE_PER_CORE,
  SCORE_PER_CREDIT,
} from './config.js';
import { distance, nearestBody, ringContains, wrecksLeft } from './sector.js';
import { makeRng, hashSeed } from './rng.js';

export function createShip(sector, seed) {
  return {
    x: sector.home.x,
    y: sector.home.y,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: FUEL_START,
    hull: HULL_START,
    credits: CREDITS_START,
    cores: 0,
    time: 0,
    // Salvage in progress: { wreck, done } or null.
    salvage: null,
    // One roll stream for salvage hazards, seeded per run.
    hazardRng: makeRng(hashSeed(`starhop-hazard:${seed}`)),
    log: [],
    outcome: null,
    score: 0,
    warnedRing: false,
    warnedFuel: false,
  };
}

export function logLine(ship, text) {
  const stamp = `T+${Math.floor(ship.time)}s`;
  ship.log.push(`${stamp}  ${text}`);
  if (ship.log.length > 40) ship.log.shift();
}

export function scoreOf(ship) {
  return ship.cores * SCORE_PER_CORE + ship.credits * SCORE_PER_CREDIT;
}

// Hold a direction to burn fuel and thrust. Returns nothing; mutates ship.
export function thrust(ship, dx, dy, dt) {
  if (ship.fuel <= 0 || ship.outcome) return;
  const len = Math.hypot(dx, dy);
  if (len === 0) return;
  const nx = dx / len;
  const ny = dy / len;
  ship.vx += nx * THRUST_ACCEL * dt;
  ship.vy += ny * THRUST_ACCEL * dt;
  ship.angle = Math.atan2(ny, nx);
  ship.fuel = Math.max(0, ship.fuel - THRUST_FUEL_PER_S * dt);
  if (ship.fuel < 20 && !ship.warnedFuel) {
    ship.warnedFuel = true;
    logLine(ship, 'WARNING: fuel low — find a depot.');
  }
}

// Jump straight to a body inside the jump ring. Fuel pays by distance.
export function jumpTo(ship, sector, body) {
  if (ship.outcome) return false;
  const d = distance(ship.x, ship.y, body.x, body.y);
  if (d > JUMP_RANGE) return false;
  const cost = JUMP_BASE_FUEL + d * JUMP_FUEL_PER_PX;
  if (ship.fuel < cost) {
    logLine(ship, 'Not enough fuel for that jump.');
    return false;
  }
  ship.fuel -= cost;
  ship.x = body.x;
  ship.y = body.y;
  ship.vx = 0;
  ship.vy = 0;
  ship.salvage = null;
  if (body.kind === 'planet') {
    logLine(ship, `Charted ${body.name} — ${body.survey}.`);
  } else if (body.kind === 'depot') {
    logLine(ship, 'Docked. Press F to refuel.');
  } else if (body.kind === 'home') {
    logLine(ship, 'Docked at Home Station.');
  } else if (body.kind === 'wreck') {
    logLine(ship, 'Hold E to strip this core.');
  }
  return true;
}

// Hold E beside a wreck to strip its core. Call every tick while held.
export function salvageTick(ship, sector, dt) {
  if (ship.outcome) return;
  const near = nearestBody(sector, ship.x, ship.y, SALVAGE_RANGE);
  if (!near || near.body.kind !== 'wreck' || !near.body.core) {
    ship.salvage = null;
    return;
  }
  const wreck = near.body;
  if (!ship.salvage || ship.salvage.wreck !== wreck) {
    ship.salvage = { wreck, done: 0 };
    logLine(ship, 'Stripping core…');
  }
  ship.salvage.done += dt / SALVAGE_TIME_S;
  if (ship.salvage.done < 1) return;
  wreck.core = false;
  ship.cores += 1;
  ship.credits += wreck.salvage;
  logLine(ship, `${wreck.name}: core +${wreck.salvage} cr (${ship.cores}/${CORES_TO_WIN})`);
  if (wreck.hazard && ship.hazardRng.chance(HAZARD_CHANCE)) {
    ship.hull = Math.max(0, ship.hull - HAZARD_HULL_DAMAGE);
    logLine(ship, `Hull breach! -${HAZARD_HULL_DAMAGE} hull.`);
  }
  ship.salvage = null;
}

// Press F docked at a depot: trade credits for fuel until full or broke.
export function refuel(ship, sector) {
  if (ship.outcome) return false;
  const near = nearestBody(sector, ship.x, ship.y, DOCK_RANGE);
  if (!near || near.body.kind !== 'depot') return false;
  if (ship.fuel >= FUEL_MAX) {
    logLine(ship, 'Tanks already full.');
    return false;
  }
  const room = FUEL_MAX - ship.fuel;
  const affordable = Math.min(room, ship.credits * FUEL_PER_CREDIT);
  if (affordable <= 0) {
    logLine(ship, 'No credits left for fuel.');
    return false;
  }
  const spent = Math.ceil(affordable / FUEL_PER_CREDIT);
  ship.credits -= spent;
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + spent * FUEL_PER_CREDIT);
  logLine(ship, `Refuelled +${spent * FUEL_PER_CREDIT} fuel for ${spent} cr.`);
  return true;
}

// One simulation tick: drift, the ring, and the end of the run.
export function updateShip(ship, sector, dt) {
  if (ship.outcome) return;
  ship.time += dt;

  // Drift with drag.
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const drag = Math.max(0, 1 - DRAG_PER_S * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  ship.x = Math.max(SHIP_RADIUS, Math.min(WORLD_W - SHIP_RADIUS, ship.x));
  ship.y = Math.max(SHIP_RADIUS, Math.min(WORLD_H - SHIP_RADIUS, ship.y));

  // The decay ring shrinks; outside it, hull bleeds.
  if (sector.ring.r > RING_MIN_R) {
    sector.ring.r = Math.max(RING_MIN_R, sector.ring.r - RING_SHRINK_PER_S * dt);
  }
  if (!ringContains(sector, ship.x, ship.y)) {
    ship.hull = Math.max(0, ship.hull - OUTSIDE_RING_HULL_PER_S * dt);
    if (!ship.warnedRing) {
      ship.warnedRing = true;
      logLine(ship, 'Outside the ring — hull decaying!');
    }
  }

  // The end of the run.
  const nearDepot = nearestBody(sector, ship.x, ship.y, DOCK_RANGE);
  const canStillRefuel = nearDepot !== null && nearDepot.body.kind === 'depot' && ship.credits > 0;
  if (ship.fuel <= 0 && ship.vx * ship.vx + ship.vy * ship.vy < 1 && !canStillRefuel) {
    ship.outcome = 'adrift';
    ship.score = scoreOf(ship);
    logLine(ship, 'Out of fuel — the rig drifts dark.');
  } else if (ship.hull <= 0) {
    ship.outcome = 'wrecked';
    ship.score = scoreOf(ship);
    logLine(ship, 'Hull failure — the rig breaks apart.');
  } else if (
    ship.cores >= CORES_TO_WIN &&
    distance(ship.x, ship.y, sector.home.x, sector.home.y) <= HOME_RANGE
  ) {
    ship.outcome = 'home';
    ship.score = scoreOf(ship) + Math.max(0, Math.round(100 - ship.time));
    logLine(ship, `All ${CORES_TO_WIN} cores home. Run complete!`);
  }
}

export function wrecksRemaining(sector) {
  return wrecksLeft(sector);
}
