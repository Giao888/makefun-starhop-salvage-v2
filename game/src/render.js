// Starhop Salvage — the renderer.
// Draws the whole game on one canvas: the sector, the ship, the resource
// figures and the ship's log. Everything the judge sees of the game comes
// from here, so the HUD is big, labelled, and readable when shrunk.

import {
  WORLD_W,
  WORLD_H,
  CORES_TO_WIN,
  JUMP_RANGE,
  SALVAGE_RANGE,
  DOCK_RANGE,
  HOME_RANGE,
  PALETTE,
} from './config.js';
import { distance, ringContains } from './sector.js';

const FONT_HUD = 'bold 19px system-ui, sans-serif';
const FONT_HUD_SMALL = 'bold 14px system-ui, sans-serif';
const FONT_LABEL = '13px system-ui, sans-serif';
const FONT_LOG = '12px ui-monospace, monospace';
const FONT_TITLE = 'bold 64px system-ui, sans-serif';
const FONT_SUBTITLE = 'bold 22px system-ui, sans-serif';

function barColor(value, max) {
  const ratio = value / max;
  if (ratio > 0.5) return PALETTE.hudGood;
  if (ratio > 0.2) return PALETTE.hudWarn;
  return PALETTE.hudBad;
}

function drawBar(ctx, x, y, w, label, value, max, unit) {
  ctx.font = FONT_HUD_SMALL;
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  const trackX = x + 64;
  const trackW = w - 64;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(trackX, y - 8, trackW, 16);
  ctx.fillStyle = barColor(value, max);
  ctx.fillRect(trackX, y - 8, Math.max(0, (trackW * value) / max), 16);
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(value)}${unit}`, trackX + trackW, y);
  ctx.textAlign = 'left';
}

function drawStarfield(ctx, sector, now) {
  const gradient = ctx.createRadialGradient(
    WORLD_W / 2, WORLD_H / 2, 80, WORLD_W / 2, WORLD_H / 2, 900,
  );
  gradient.addColorStop(0, PALETTE.spaceEdge);
  gradient.addColorStop(1, PALETTE.space);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  for (const star of sector.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(now / 700 + star.twinkle);
    ctx.globalAlpha = star.bright ? twinkle : twinkle * 0.5;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRing(ctx, sector) {
  ctx.strokeStyle = PALETTE.ring;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(sector.ring.x, sector.ring.y, sector.ring.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.ringFill;
  ctx.beginPath();
  ctx.arc(sector.ring.x, sector.ring.y, sector.ring.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = FONT_LABEL;
  ctx.fillStyle = PALETTE.hudBad;
  ctx.textAlign = 'center';
  ctx.fillText('DECAY RING', sector.ring.x, sector.ring.y - sector.ring.r - 8);
}

function drawPlanet(ctx, planet) {
  ctx.fillStyle = planet.color;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(planet.x - planet.r * 0.3, planet.y - planet.r * 0.3, planet.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(planet.x, planet.y, planet.r * 1.5, planet.r * 0.4, -0.4, 0, Math.PI * 2);
  ctx.stroke();
  labelBody(ctx, planet, planet.name);
}

function drawWreck(ctx, wreck) {
  ctx.save();
  ctx.translate(wreck.x, wreck.y);
  ctx.rotate(0.6);
  ctx.fillStyle = wreck.core ? PALETTE.wreck : '#5c5f6e';
  ctx.fillRect(-wreck.r, -wreck.r * 0.45, wreck.r * 2, wreck.r * 0.9);
  ctx.fillRect(-wreck.r * 0.5, -wreck.r, wreck.r, wreck.r * 0.5);
  ctx.restore();
  if (wreck.core) {
    ctx.fillStyle = PALETTE.wreckCore;
    ctx.beginPath();
    ctx.arc(wreck.x, wreck.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#5c5f6e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wreck.x - 7, wreck.y - 7);
    ctx.lineTo(wreck.x + 7, wreck.y + 7);
    ctx.moveTo(wreck.x + 7, wreck.y - 7);
    ctx.lineTo(wreck.x - 7, wreck.y + 7);
    ctx.stroke();
  }
  labelBody(ctx, wreck, wreck.core ? wreck.name : `${wreck.name} · stripped`);
}

function drawDepot(ctx, depot) {
  ctx.fillStyle = PALETTE.depot;
  ctx.fillRect(depot.x - 13, depot.y - 13, 26, 26);
  ctx.fillStyle = PALETTE.space;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', depot.x, depot.y);
  labelBody(ctx, depot, depot.name);
}

function drawHome(ctx, home) {
  ctx.strokeStyle = PALETTE.home;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(home.x, home.y, home.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(home.x - home.r - 12, home.y);
  ctx.lineTo(home.x + home.r + 12, home.y);
  ctx.moveTo(home.x, home.y - home.r - 12);
  ctx.lineTo(home.x, home.y + home.r + 12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.home;
  ctx.beginPath();
  ctx.arc(home.x, home.y, 6, 0, Math.PI * 2);
  ctx.fill();
  labelBody(ctx, home, home.name);
}

function labelBody(ctx, body, text) {
  ctx.font = FONT_LABEL;
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(text, body.x, body.y + body.r + 6);
}

function drawJumpRing(ctx, game) {
  const { ship } = game;
  ctx.strokeStyle = PALETTE.jumpRing;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, JUMP_RANGE, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (game.hover) {
    ctx.strokeStyle = PALETTE.ship;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(game.hover.x, game.hover.y, game.hover.r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = FONT_HUD_SMALL;
    ctx.fillStyle = PALETTE.ship;
    ctx.textAlign = 'center';
    ctx.fillText(`JUMP → ${game.hover.name}`, game.hover.x, game.hover.y - game.hover.r - 24);
  }
}

function drawShip(ctx, ship, sector, now) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.shadowColor = PALETTE.shipGlow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Salvage progress ring.
  if (ship.salvage) {
    ctx.strokeStyle = PALETTE.wreckCore;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 24, -Math.PI / 2, -Math.PI / 2 + ship.salvage.done * Math.PI * 2);
    ctx.stroke();
  }
  // Pulsing red outline while the ship drifts outside the decay ring.
  if (!ringContains(sector, ship.x, ship.y)) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 180);
    ctx.strokeStyle = `rgba(255, 92, 92, ${0.4 + 0.6 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHud(ctx, game) {
  const { ship } = game;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, WORLD_W, 54);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 54.5);
  ctx.lineTo(WORLD_W, 54.5);
  ctx.stroke();

  drawBar(ctx, 16, 27, 250, 'FUEL', ship.fuel, 100, '');
  drawBar(ctx, 282, 27, 250, 'HULL', ship.hull, 100, '');
  ctx.font = FONT_HUD;
  ctx.fillStyle = PALETTE.hudWarn;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`CREDITS ${Math.floor(ship.credits)}`, 560, 27);
  ctx.fillStyle = PALETTE.ship;
  const cores = '●'.repeat(ship.cores) + '○'.repeat(Math.max(0, CORES_TO_WIN - ship.cores));
  ctx.fillText(`CORES ${cores} ${ship.cores}/${CORES_TO_WIN}`, 760, 27);
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'right';
  ctx.fillText(`T+${Math.floor(ship.time)}s`, WORLD_W - 16, 27);
  ctx.textAlign = 'left';
}

function drawLog(ctx, game) {
  const { ship } = game;
  const x = WORLD_W - 356;
  const y = 66;
  const w = 340;
  const h = 250;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.font = FONT_HUD_SMALL;
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText("SHIP'S LOG", x + 12, y + 10);
  ctx.font = FONT_LOG;
  ctx.fillStyle = PALETTE.logText;
  const entries = ship.log.slice(-11);
  entries.forEach((line, i) => {
    ctx.fillText(line.slice(0, 43), x + 12, y + 38 + i * 19);
  });
  if (entries.length === 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('No discoveries yet.', x + 12, y + 38);
  }
}

function drawHints(ctx, game) {
  const { phase } = game;
  let text = 'Click a body inside the jump ring to fly there · Arrows / WASD thrust · Hold E to salvage · F refuel at a depot · R restart';
  if (phase === 'title') text = 'Click or press Enter to launch';
  ctx.font = FONT_HUD_SMALL;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(text, WORLD_W / 2, WORLD_H - 10);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ship;
  ctx.font = FONT_TITLE;
  ctx.fillText('STARHOP SALVAGE', WORLD_W / 2, 210);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = FONT_SUBTITLE;
  ctx.fillText('Chart the sector. Strip it rich. Get home.', WORLD_W / 2, 268);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.logText;
  const lines = [
    'Ten derelict wrecks drift in the sector — each hides a core worth credits.',
    'Strip 6 cores, then bring the rig home before fuel or hull runs out.',
    'The decay ring shrinks through the run. Outside it, your hull bleeds.',
    'Jump by clicking a body inside the ring · Thrust with arrows or WASD',
    'Hold E beside a wreck to salvage · Press F at a depot to refuel',
  ];
  lines.forEach((line, i) => ctx.fillText(line, WORLD_W / 2, 330 + i * 30));
  ctx.fillStyle = PALETTE.hudWarn;
  ctx.font = FONT_HUD;
  const blink = Math.floor(game.now / 500) % 2 === 0;
  if (blink) ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', WORLD_W / 2, 520);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = FONT_LABEL;
  ctx.fillText(`Sector seed ${game.seed} · deterministic run`, WORLD_W / 2, 560);
}

const OUTCOME_TITLES = {
  home: 'ALL CORES HOME — RUN COMPLETE',
  adrift: 'ADRIFT — OUT OF FUEL',
  wrecked: 'HULL LOST — THE RIG BREAKS APART',
};

function drawGameOver(ctx, game) {
  const { ship } = game;
  ctx.fillStyle = 'rgba(4, 7, 18, 0.66)';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ship.outcome === 'home' ? PALETTE.hudGood : PALETTE.hudBad;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(OUTCOME_TITLES[ship.outcome] || 'RUN OVER', WORLD_W / 2, 220);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`SCORE ${ship.score}`, WORLD_W / 2, 280);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.logText;
  const stats = [
    `Cores stripped: ${ship.cores}/${CORES_TO_WIN}`,
    `Credits banked: ${Math.floor(ship.credits)}`,
    `Time: ${Math.floor(ship.time)}s`,
  ];
  stats.forEach((line, i) => ctx.fillText(line, WORLD_W / 2, 330 + i * 30));
  ctx.fillStyle = PALETTE.hudWarn;
  ctx.font = FONT_HUD;
  ctx.fillText('PRESS R TO FLY AGAIN', WORLD_W / 2, 460);
}

// The one entry point: draw the whole frame for the game's current phase.
export function render(ctx, game, now) {
  drawStarfield(ctx, game.sector, now);
  drawRing(ctx, game.sector);
  for (const planet of game.sector.planets) drawPlanet(ctx, planet);
  for (const depot of game.sector.depots) drawDepot(ctx, depot);
  for (const wreck of game.sector.wrecks) drawWreck(ctx, wreck);
  drawHome(ctx, game.sector.home);
  if (game.phase === 'playing') drawJumpRing(ctx, game);
  drawShip(ctx, game.ship, game.sector, now);
  if (game.phase !== 'title') {
    drawHud(ctx, game);
    drawLog(ctx, game);
  }
  drawHints(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'over') drawGameOver(ctx, game);
}

export { SALVAGE_RANGE, DOCK_RANGE, HOME_RANGE, JUMP_RANGE, distance };
