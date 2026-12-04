// Starhop Salvage — input.
// Keyboard thrust and actions, mouse clicks to jump. The canvas is a fixed
// 1280x720 world scaled by CSS, so pointer positions are mapped back through
// the canvas's on-screen rectangle before anything reads them.

import { WORLD_W, WORLD_H } from './config.js';

const THRUST_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

// Attach listeners; returns the live input state the loop reads each tick.
export function attachInput(canvas, callbacks) {
  const input = {
    keys: new Set(),
    mouse: { x: WORLD_W / 2, y: WORLD_H / 2, inside: false },
    salvageHeld: false,
  };

  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((event.clientY - rect.top) / rect.height) * WORLD_H,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code in THRUST_KEYS || event.code === 'KeyE' || event.code === 'Space') {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'KeyE') input.salvageHeld = true;
    if (event.code === 'Enter' && callbacks.onConfirm) callbacks.onConfirm();
    if (event.code === 'KeyF' && callbacks.onRefuel) callbacks.onRefuel();
    if (event.code === 'KeyR' && callbacks.onRestart) callbacks.onRestart();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    if (event.code === 'KeyE') input.salvageHeld = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouse = { ...toWorld(event), inside: true };
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('click', (event) => {
    const point = toWorld(event);
    if (callbacks.onConfirm) callbacks.onConfirm();
    if (callbacks.onJumpClick) callbacks.onJumpClick(point.x, point.y);
  });

  return input;
}

// The thrust direction held down right now, or null.
export function thrustDirection(input) {
  let dx = 0;
  let dy = 0;
  for (const code of input.keys) {
    const dir = THRUST_KEYS[code];
    if (dir) {
      dx += dir[0];
      dy += dir[1];
    }
  }
  if (dx === 0 && dy === 0) return null;
  return { dx, dy };
}
