// Emberwild — entry point. Boots the canvas, owns the fixed-step loop, and
// wires input to the world: title → playing → paused → game over / win.
// In shot mode (?shot=name&seed=n) it renders one deterministic frame of the
// named scene and sets window.__shotReady for the screenshot capture.
import { CONFIG } from './config.js';
import { createWorld, update, startGame, buildCampfire, setTrap, eatFood, phaseOf, timeLabel } from './world.js';
import { render } from './render.js';
import { createInput, updateAim } from './input.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = CONFIG.viewWidth;
canvas.height = CONFIG.viewHeight;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;

const input = createInput(canvas);
let world = shotName ? buildShot(shotName, seed) : createWorld(seed);
let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function refreshStatus() {
  if (!statusEl) return;
  const p = world.player;
  const inv = world.inventory;
  statusEl.textContent =
    `Day ${world.day} ${timeLabel(world)} | HP ${Math.ceil(p.hp)} | Hunger ${Math.ceil(p.hunger)} | ` +
    `Score ${world.score} | Wood ${inv.wood} Stone ${inv.stone} Berry ${inv.berry} Meat ${inv.meat} | ` +
    `Wolves ${world.wolvesDefeated} defeated | ${world.phase}`;
}

function consumeActions() {
  if (input.startQueued) {
    input.startQueued = false;
    if (world.phase === 'title') {
      startGame(world);
    }
  }
  if (input.restartQueued) {
    input.restartQueued = false;
    if (world.phase === 'over' || world.phase === 'won') {
      world = createWorld(seed);
      startGame(world);
    }
  }
  if (input.pauseQueued) {
    input.pauseQueued = false;
    if (world.phase === 'playing') world.paused = !world.paused;
  }
  if (world.phase === 'playing' && !world.paused) {
    if (input.buildQueued) {
      input.buildQueued = false;
      buildCampfire(world);
    }
    if (input.trapQueued) {
      input.trapQueued = false;
      setTrap(world);
    }
    if (input.eatQueued) {
      input.eatQueued = false;
      eatFood(world);
    }
  } else {
    input.buildQueued = false;
    input.trapQueued = false;
    input.eatQueued = false;
  }
}

function frame(now) {
  const elapsed = Math.min(0.25, (now - lastTime) / 1000);
  lastTime = now;
  updateAim(input, world.player);
  consumeActions();
  accumulator += elapsed;
  while (accumulator >= STEP) {
    update(world, STEP, input);
    accumulator -= STEP;
  }
  // Title screen idles in late afternoon: the clock drifts but night never falls.
  if (world.phase === 'title') {
    world.clock = 46 + Math.sin(now / 4000) * 2;
  }
  render(ctx, world, now / 1000);
  refreshStatus();
  requestAnimationFrame(frame);
}

if (shotName) {
  // One deterministic frame: fixed scene time, no input, no clock drift.
  render(ctx, world, 3.0);
  refreshStatus();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
