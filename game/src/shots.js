// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot, so the frame is what a real game looks like and the same
// seed always gives the same frame.

import { CAMPFIRE, DAY, FIELD, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_LIMIT_SECONDS = 90;
const NIGHT_SECONDS = 64;
const END_LIMIT_SECONDS = 600;

/** How close the pilot gets before it swings. */
const REACH = 58;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/**
 * One pilot decision for a step. Returns the controls the world step takes:
 * a move direction, an aim point, and which buttons are pressed.
 */
function pilot(state) {
  const p = state.player;
  const inv = state.inventory;
  const c = { moveX: 0, moveY: 0, swing: false, buildFire: false, buildSpike: false, eat: false };

  // A wolf close by is always the first job: face it, close in, swing.
  let wolf = null;
  let wolfD = Infinity;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf && wolfD < 150) {
    c.aimX = wolf.x;
    c.aimY = wolf.y;
    if (wolfD > 62) {
      c.moveX = (wolf.x - p.x) / wolfD;
      c.moveY = (wolf.y - p.y) / wolfD;
    }
    if (wolfD < PLAYER.axeRange + 12) c.swing = true;
    return c;
  }

  // Eat before starving.
  if (p.hunger < 40 && (inv.meat > 0 || inv.berry > 0)) {
    c.eat = true;
    return c;
  }

  // Build the campfire as soon as the wood and stone are in hand.
  if (!state.campfire && inv.wood >= CAMPFIRE.wood && inv.stone >= CAMPFIRE.stone) {
    c.buildFire = true;
    return c;
  }

  // At night, stay by the fire: it is the only safe ground.
  const time = state.time;
  const night = time >= DAY.nightStart;
  if (night && state.campfire) {
    const d = dist(p.x, p.y, state.campfire.x, state.campfire.y);
    if (d > 55) {
      c.moveX = (state.campfire.x - p.x) / d;
      c.moveY = (state.campfire.y - p.y) / d;
      c.aimX = state.campfire.x;
      c.aimY = state.campfire.y;
      return c;
    }
    return c;
  }

  // Otherwise gather: the nearest tree, rock or berry bush, in that order of want.
  let target = null;
  let targetD = Infinity;
  let targetKind = '';
  const consider = (x, y, d, kind) => {
    if (d < targetD) { targetD = d; target = { x, y }; targetKind = kind; }
  };
  if (inv.wood < 6) {
    for (const t of state.trees) if (!t.stump) consider(t.x, t.y, dist(p.x, p.y, t.x, t.y), 'tree');
  }
  if (inv.stone < 4) {
    for (const r of state.rocks) if (!r.gone) consider(r.x, r.y, dist(p.x, p.y, r.x, r.y), 'rock');
  }
  for (const b of state.bushes) {
    if (b.berries > 0) consider(b.x, b.y, dist(p.x, p.y, b.x, b.y), 'bush');
  }
  if (!target) {
    for (const t of state.trees) if (!t.stump) consider(t.x, t.y, dist(p.x, p.y, t.x, t.y), 'tree');
    for (const r of state.rocks) if (!r.gone) consider(r.x, r.y, dist(p.x, p.y, r.x, r.y), 'rock');
  }
  if (target) {
    c.aimX = target.x;
    c.aimY = target.y;
    if (targetD > REACH) {
      c.moveX = (target.x - p.x) / targetD;
      c.moveY = (target.y - p.y) / targetD;
    } else {
      c.swing = true;
    }
    return c;
  }

  // Nothing left to gather: drift back to the clearing.
  const d = dist(p.x, p.y, FIELD.width / 2, 390);
  if (d > 40) {
    c.moveX = (FIELD.width / 2 - p.x) / d;
    c.moveY = (390 - p.y) / d;
  }
  return c;
}

/**
 * The end scene's pilot: play properly through the first day and night, then
 * walk away from the fire in the second night and stand still, so the run ends
 * the way a careless one does.
 */
function endPilot(state) {
  const night2 = state.day === 2 && state.time >= DAY.nightStart;
  if (!night2) return pilot(state);
  const p = state.player;
  const c = { moveX: 0, moveY: 0, swing: false, buildFire: false, buildSpike: false, eat: false };
  const d = dist(p.x, p.y, 120, 640);
  if (d > 30) {
    c.moveX = (120 - p.x) / d;
    c.moveY = (640 - p.y) / d;
  }
  return c;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { moveX: 0, moveY: 0 });
    return { screen: SCREEN_TITLE, best: 0, elapsed: START_SECONDS };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'night' ? NIGHT_SECONDS : PLAY_LIMIT_SECONDS;
  const drive = name === 'end' ? endPilot : pilot;
  // The play scene ends on its best frame: the campfire built, the
  // "Campfire built!" floater faded (floaters live 1.4 s), and the axe in the
  // arc of a swing (the swing's second half, when the arc is drawn), so the
  // shot shows gathering and building at once without text over the player.
  let fireBuiltAt = -1;
  let steps = 0;
  for (let i = 0; i < limit / STEP; i += 1) {
    world.step(STEP, drive(state));
    steps = i + 1;
    if (state.over) break;
    if (name === 'play') {
      if (state.campfire && fireBuiltAt < 0) fireBuiltAt = i * STEP;
      if (fireBuiltAt >= 0 && i * STEP - fireBuiltAt > 1.5 && state.player.swing >= 0 && state.player.swing < 0.12) break;
    }
  }
  // The elapsed simulation time is the scene's fixed clock: the renderer
  // draws its flicker, bob and shake from it, so the same seed renders the
  // same pixels every time.
  const elapsed = steps * STEP;
  if (state.over) return { screen: SCREEN_OVER, best: state.score, elapsed };
  return { screen: SCREEN_PLAY, best: state.score, elapsed };
}
