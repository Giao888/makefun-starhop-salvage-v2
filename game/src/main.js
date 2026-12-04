// Starhop Salvage — bootstrap and game loop.
// Reads the seed and the screenshot scene from the URL, builds the sector
// and the ship, and runs the loop: read input, step the simulation, draw.
// A shot scene (?shot=start|play|end) draws one fixed frame and stops, so
// screenshots are reproducible.

import { WORLD_W, WORLD_H, DEFAULT_SEED, JUMP_RANGE } from './config.js';
import { buildSector, nearestBody } from './sector.js';
import {
  createShip,
  logLine,
  thrust,
  jumpTo,
  salvageTick,
  refuel,
  updateShip,
} from './ship.js';
import { render } from './render.js';
import { attachInput, thrustDirection } from './input.js';
import { buildShotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD_W;
canvas.height = WORLD_H;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '', 10) || DEFAULT_SEED;
const shot = params.get('shot');

function newRun() {
  const sector = buildSector(seed);
  const ship = createShip(sector, seed);
  return { phase: 'playing', sector, ship, hover: null, seed, now: 0 };
}

let game;
if (shot) {
  // One fixed frame for a screenshot: no loop, no clock.
  game = buildShotState(shot, seed) || newRun();
  game.phase = game.phase === 'playing' ? 'playing' : game.phase;
  render(ctx, game, game.now);
} else {
  game = { phase: 'title', sector: buildSector(seed), ship: null, hover: null, seed, now: 0 };
  game.ship = createShip(game.sector, seed);
  startLoop();
}

function startLoop() {
  const input = attachInput(canvas, {
    onConfirm() {
      if (game.phase === 'title') {
        game.phase = 'playing';
        logLine(game.ship, 'Launched from Home Station.');
      }
    },
    onJumpClick(x, y) {
      if (game.phase !== 'playing') return;
      const near = nearestBody(game.sector, x, y, 48);
      if (near) jumpTo(game.ship, game.sector, near.body);
    },
    onRefuel() {
      if (game.phase === 'playing') refuel(game.ship, game.sector);
    },
    onRestart() {
      if (game.phase === 'over' || game.phase === 'playing') {
        const fresh = newRun();
        game.sector = fresh.sector;
        game.ship = fresh.ship;
        game.phase = 'playing';
        logLine(game.ship, 'Launched from Home Station.');
      }
    },
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.now = now;

    if (game.phase === 'playing') {
      const dir = thrustDirection(input);
      if (dir) thrust(game.ship, dir.dx, dir.dy, dt);
      if (input.salvageHeld) salvageTick(game.ship, game.sector, dt);
      updateShip(game.ship, game.sector, dt);
      // Hover highlight: nearest body to the mouse inside jump range.
      if (input.mouse.inside) {
        const near = nearestBody(game.sector, input.mouse.x, input.mouse.y, 48);
        const inRange =
          near &&
          Math.hypot(near.body.x - game.ship.x, near.body.y - game.ship.y) <= JUMP_RANGE;
        game.hover = inRange ? near.body : null;
      } else {
        game.hover = null;
      }
      if (game.ship.outcome) game.phase = 'over';
    }

    render(ctx, game, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
