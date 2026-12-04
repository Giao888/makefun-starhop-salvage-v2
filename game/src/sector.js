// Starhop Salvage — the sector.
// Builds the whole map from a seed: background stars, planets worth
// visiting, derelict wrecks holding cores, fuel depots, home station, and
// the decay ring that shrinks through the run. Also answers the questions
// the ship asks while flying: what is near, what can I jump to, am I still
// inside the ring.

import {
  WORLD_W,
  WORLD_H,
  WRECK_COUNT,
  PLANET_COUNT,
  DEPOT_COUNT,
  STAR_COUNT,
  RING_START_R,
  RING_CENTER_X,
  RING_CENTER_Y,
  PALETTE,
} from './config.js';
import { makeRng, hashSeed } from './rng.js';

const PLANET_NAMES = [
  'Vesper', 'Kestrel', 'Morrow', 'Ilyra', 'Tannhauser', 'Ostra',
  'Pell', 'Sable', 'Rook', 'Halcyon',
];
const WRECK_NAMES = [
  'MV Alder', 'KSS Brine', 'Long Haul 9', 'Icarus Ferry', 'Tug Callisto',
  'Ore Barge Tethys', 'Surveyor Wren', 'Free Trader Gull', 'Ark Meridian',
  'Courier Lark', 'Dredger Pike', 'Liner Solace',
];
const PLANET_COLORS = [PALETTE.planetA, PALETTE.planetB, PALETTE.planetC];

// Keep bodies clear of the edges and clear of each other.
function clearOf(x, y, bodies, minGap) {
  for (const body of bodies) {
    const dx = body.x - x;
    const dy = body.y - y;
    if (dx * dx + dy * dy < minGap * minGap) return false;
  }
  return true;
}

function scatter(rng, bodies, count, minGap, margin) {
  const placed = [];
  let guard = 0;
  while (placed.length < count && guard < 4000) {
    guard++;
    const x = rng.range(margin, WORLD_W - margin);
    const y = rng.range(margin + 60, WORLD_H - margin);
    if (clearOf(x, y, bodies, minGap) && clearOf(x, y, placed, minGap)) {
      placed.push({ x, y });
    }
  }
  return placed;
}

// Build the sector for a seed. Pure: same seed, same sector.
export function buildSector(seed) {
  const rng = makeRng(hashSeed(`starhop-sector:${seed}`));

  const stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: rng.range(0, WORLD_W),
      y: rng.range(0, WORLD_H),
      r: rng.range(0.6, 2.1),
      bright: rng.chance(0.75),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }

  const home = { kind: 'home', name: 'Home Station', x: 96, y: WORLD_H / 2, r: 26 };

  const bodies = [home];
  const planets = scatter(rng, bodies, PLANET_COUNT, 190, 150).map((spot, i) => {
    const planet = {
      kind: 'planet',
      name: PLANET_NAMES[i % PLANET_NAMES.length],
      x: spot.x,
      y: spot.y,
      r: rng.range(26, 40),
      color: PLANET_COLORS[i % PLANET_COLORS.length],
      survey: rng.pick(['Rich ice fields', 'Old colony ruins', 'Gas giant rings', 'Silent relay spires']),
    };
    bodies.push(planet);
    return planet;
  });

  const depots = scatter(rng, bodies, DEPOT_COUNT, 170, 120).map((spot, i) => ({
    kind: 'depot',
    name: i === 0 ? 'Depot East' : 'Depot West',
    x: spot.x,
    y: spot.y,
    r: 20,
  }));
  for (const depot of depots) bodies.push(depot);

  const wrecks = scatter(rng, bodies, WRECK_COUNT, 120, 90).map((spot, i) => {
    const wreck = {
      kind: 'wreck',
      name: WRECK_NAMES[i % WRECK_NAMES.length],
      x: spot.x,
      y: spot.y,
      r: rng.range(15, 22),
      core: true,
      hazard: rng.chance(0.35),
      salvage: rng.int(40, 90),
    };
    bodies.push(wreck);
    return wreck;
  });

  return {
    seed,
    stars,
    home,
    planets,
    depots,
    wrecks,
    bodies,
    ring: { x: RING_CENTER_X, y: RING_CENTER_Y, r: RING_START_R },
  };
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function nearestBody(sector, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const body of sector.bodies) {
    const d = distance(x, y, body.x, body.y);
    if (d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best === null ? null : { body: best, dist: bestDist };
}

// Every body the ship can jump to from here: inside the jump ring.
export function jumpTargets(sector, x, y, jumpRange) {
  const targets = [];
  for (const body of sector.bodies) {
    const d = distance(x, y, body.x, body.y);
    if (d > 4 && d <= jumpRange) targets.push({ body, dist: d });
  }
  targets.sort((a, b) => a.dist - b.dist);
  return targets;
}

export function ringContains(sector, x, y) {
  return distance(x, y, sector.ring.x, sector.ring.y) <= sector.ring.r;
}

export function wrecksLeft(sector) {
  return sector.wrecks.filter((wreck) => wreck.core).length;
}
