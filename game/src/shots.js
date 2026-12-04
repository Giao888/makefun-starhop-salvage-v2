// Starhop Salvage — deterministic screenshot scenes.
// ?shot=start|play|end renders one fixed moment of the game from the seed,
// with no input and no wall clock, so the screenshots are reproducible:
// the same seed always draws the same frame. The scenes are built from the
// same sector and ship the live game uses, with their fields set to a
// plausible moment — start at the title, play mid-run, end at the finish.

import { buildSector } from './sector.js';
import { createShip, logLine } from './ship.js';

export const SHOT_NAMES = ['start', 'play', 'end'];

function stampLog(ship, time, text) {
  ship.time = time;
  logLine(ship, text);
}

// A fresh run at the title screen.
function startScene(seed) {
  const sector = buildSector(seed);
  const ship = createShip(sector, seed);
  return { phase: 'title', sector, ship, hover: null, seed, now: 1000 };
}

// Mid-run: three cores stripped, stripping a fourth, ring half closed.
function playScene(seed) {
  const sector = buildSector(seed);
  const ship = createShip(sector, seed);
  ship.time = 187;
  ship.fuel = 62;
  ship.hull = 84;
  ship.credits = 210;
  ship.cores = 3;
  sector.ring.r = 420;

  // Three wrecks already stripped, shown greyed on the map.
  const stripped = sector.wrecks.slice(0, 3);
  for (const wreck of stripped) wreck.core = false;

  // Park beside the next wreck, salvage half done.
  const target = sector.wrecks[3];
  ship.x = target.x - 44;
  ship.y = target.y + 18;
  ship.angle = 0.3;
  ship.salvage = { wreck: target, done: 0.6 };

  stampLog(ship, 12, 'Launched from Home Station.');
  stampLog(ship, 41, `Charted ${sector.planets[0].name} — ${sector.planets[0].survey}.`);
  stampLog(ship, 88, `${stripped[0].name}: core +${stripped[0].salvage} cr (1/6)`);
  stampLog(ship, 121, `${stripped[1].name}: core +${stripped[1].salvage} cr (2/6)`);
  stampLog(ship, 159, `${stripped[2].name}: core +${stripped[2].salvage} cr (3/6)`);
  stampLog(ship, 181, 'Hold E to strip this core.');
  stampLog(ship, 187, 'Stripping core…');
  ship.time = 187;

  // Hover a planet in jump range so the jump hint shows.
  const hover = sector.planets[0];
  return { phase: 'playing', sector, ship, hover, seed, now: 1000 };
}

// The finish: all six cores home, score on the board.
function endScene(seed) {
  const sector = buildSector(seed);
  const ship = createShip(sector, seed);
  ship.time = 402;
  ship.fuel = 34;
  ship.hull = 71;
  ship.credits = 310;
  ship.cores = 6;
  sector.ring.r = 260;
  for (const wreck of sector.wrecks.slice(0, 6)) wreck.core = false;
  ship.x = sector.home.x + 30;
  ship.y = sector.home.y - 10;
  ship.angle = Math.PI;
  ship.outcome = 'home';
  ship.score = 940;

  stampLog(ship, 96, 'Core 2/6 stripped. The sector gives.');
  stampLog(ship, 204, 'Refuelled +40 fuel for 20 cr.');
  stampLog(ship, 287, 'Core 5/6 stripped. One more.');
  stampLog(ship, 341, 'Core 6/6 stripped. Bring it home.');
  stampLog(ship, 396, 'Docked at Home Station.');
  stampLog(ship, 402, 'All 6 cores home. Run complete!');
  ship.time = 402;

  return { phase: 'over', sector, ship, hover: null, seed, now: 1000 };
}

// Build the game object for a shot name, or null for an unknown name.
export function buildShotState(shot, seed) {
  if (shot === 'start') return startScene(seed);
  if (shot === 'play') return playScene(seed);
  if (shot === 'end') return endScene(seed);
  return null;
}
