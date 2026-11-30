// Emberwild's world: one fixed-step simulation. Everything the game is —
// gathering, building, hunger, wolves, the day-night cycle — lives here, so the
// renderer only paints state and the autopilot only steers it.

import { BUSH, CAMPFIRE, DAY, FIELD, FOOD, PLAYER, ROCK, SCORE, SPIKE, TREE, WOLF } from './config.js';
import { createRandom, randomPoint } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_DAWN = 4;
export const EVENT_PICKUP = 8;

const POND = { x: 1060, y: 565, rx: 105, ry: 58 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where the day is: 'day', 'dusk' or 'night'. */
export function phaseOf(time) {
  if (time < DAY.duskStart) return 'day';
  if (time < DAY.nightStart) return 'dusk';
  return 'night';
}

/** How dark the world is, 0 in full day, 1 in full night. */
export function darknessOf(time) {
  if (time < DAY.duskStart) return 0;
  if (time < DAY.nightStart) return (time - DAY.duskStart) / (DAY.nightStart - DAY.duskStart);
  return 1;
}

export function createWorld(seed) {
  // One generator per world, rebuilt from the seed on every reset: the same
  // seed always grows the same world, so a screenshot scene repeats exactly.
  let seedRandom = createRandom(seed);
  const state = {
    day: 1,
    time: 0,
    elapsed: 0,
    score: 0,
    wolvesKilled: 0,
    gathered: 0,
    built: 0,
    over: false,
    won: false,
    winDone: false,
    message: '',
    messageAt: -99,
    player: null,
    inventory: null,
    trees: [],
    rocks: [],
    bushes: [],
    campfire: null,
    spikes: [],
    wolves: [],
    particles: [],
    floaters: [],
    wolvesSpawnedTonight: 0,
    nightNumber: 0,
  };

  function scatter(count, minDist, avoidPond) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 400) {
      guard += 1;
      const p = randomPoint(seedRandom, 70);
      if (dist(p.x, p.y, FIELD.width / 2, 390) < 130) continue;
      if (avoidPond && Math.abs(p.x - POND.x) / (POND.rx + 50) < 1 && Math.abs(p.y - POND.y) / (POND.ry + 50) < 1) continue;
      if (placed.some((q) => dist(p.x, p.y, q.x, q.y) < minDist)) continue;
      placed.push(p);
    }
    return placed;
  }

  function reset() {
    seedRandom = createRandom(seed);
    state.day = 1;
    state.time = 0;
    state.elapsed = 0;
    state.score = 0;
    state.wolvesKilled = 0;
    state.gathered = 0;
    state.built = 0;
    state.over = false;
    state.won = false;
    state.winDone = false;
    state.message = '';
    state.messageAt = -99;
    state.player = {
      x: FIELD.width / 2,
      y: 390,
      facing: -Math.PI / 2,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      axeCooldown: 0,
      swing: -1,
      moving: false,
    };
    state.inventory = { wood: 0, stone: 0, berry: 0, meat: 0 };
    state.trees = scatter(TREE.count, 95, true).map((p) => ({ ...p, hp: TREE.hits, maxHp: TREE.hits, shake: 0, stump: false, regrowAt: 0 }));
    state.rocks = scatter(ROCK.count, 100, true).map((p) => ({ ...p, hp: ROCK.hits, maxHp: ROCK.hits, shake: 0, gone: false, regrowAt: 0 }));
    state.bushes = scatter(BUSH.count, 90, true).map((p) => ({ ...p, berries: BUSH.berries, regrowAt: 0 }));
    state.campfire = null;
    state.spikes = [];
    state.wolves = [];
    state.particles = [];
    state.floaters = [];
    state.wolvesSpawnedTonight = 0;
    state.nightNumber = 0;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = seedRandom() * Math.PI * 2;
      const v = speed * (0.4 + seedRandom() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + seedRandom() * 0.4, maxLife: 0.9, color, size: 2 + seedRandom() * 3 });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color ?? '#f4f1e6', life: 1.4 });
  }

  function say(text) {
    state.message = text;
    state.messageAt = state.elapsed;
  }

  function pushOut(x, y, r, cx, cy, cr) {
    const d = dist(x, y, cx, cy);
    if (d < r + cr && d > 0.01) {
      const push = (r + cr - d) / d;
      return { x: x + (x - cx) * push, y: y + (y - cy) * push };
    }
    return { x, y };
  }

  function swingAxe() {
    const p = state.player;
    if (p.axeCooldown > 0) return;
    p.axeCooldown = PLAYER.axeCooldown;
    p.swing = 0;
    const reach = PLAYER.axeRange + 14;
    const arc = PLAYER.axeArc / 2;
    const inArc = (tx, ty, extra) => {
      const d = dist(p.x, p.y, tx, ty);
      if (d > reach + extra) return false;
      let a = Math.atan2(ty - p.y, tx - p.x) - p.facing;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return Math.abs(a) <= arc;
    };
    // Wolves first: a threat in range is always the swing's target.
    for (const w of state.wolves) {
      if (inArc(w.x, w.y, WOLF.radius)) {
        w.hp -= 1;
        w.flash = 1;
        const d = dist(p.x, p.y, w.x, w.y) || 1;
        w.x += ((w.x - p.x) / d) * 42;
        w.y += ((w.y - p.y) / d) * 42;
        burst(w.x, w.y, '#e5484d', 6, 90);
        if (w.hp <= 0) killWolf(w);
        return;
      }
    }
    for (const t of state.trees) {
      if (!t.stump && inArc(t.x, t.y, TREE.radius)) {
        t.hp -= 1;
        t.shake = 1;
        burst(t.x, t.y - 20, '#3f8540', 7, 80);
        if (t.hp <= 0) {
          t.stump = true;
          t.regrowAt = state.elapsed + TREE.regrowAfter;
          state.inventory.wood += TREE.wood;
          state.gathered += TREE.wood;
          state.score += TREE.wood * SCORE.resource;
          floater(t.x, t.y - 30, `+${TREE.wood} Wood`, '#ffd23e');
        }
        return;
      }
    }
    for (const r of state.rocks) {
      if (!r.gone && inArc(r.x, r.y, ROCK.radius)) {
        r.hp -= 1;
        r.shake = 1;
        burst(r.x, r.y - 10, '#c9c9cf', 7, 80);
        if (r.hp <= 0) {
          r.gone = true;
          r.regrowAt = state.elapsed + ROCK.regrowAfter;
          state.inventory.stone += ROCK.stone;
          state.gathered += ROCK.stone;
          state.score += ROCK.stone * SCORE.resource;
          floater(r.x, r.y - 30, `+${ROCK.stone} Stone`, '#c9c9cf');
        }
        return;
      }
    }
    for (const b of state.bushes) {
      if (b.berries > 0 && inArc(b.x, b.y, BUSH.radius)) {
        b.berries -= 1;
        b.regrowAt = state.elapsed + BUSH.berryRegrow;
        state.inventory.berry += 1;
        state.gathered += 1;
        state.score += SCORE.resource;
        burst(b.x, b.y - 8, '#e5484d', 5, 60);
        floater(b.x, b.y - 26, '+1 Berry', '#ff8a8a');
        return;
      }
    }
  }

  function killWolf(w) {
    state.wolves = state.wolves.filter((x) => x !== w);
    state.wolvesKilled += 1;
    state.score += SCORE.wolf;
    state.inventory.meat += 1;
    burst(w.x, w.y, '#8a8a99', 10, 110);
    floater(w.x, w.y - 24, '+1 Meat', '#ff9a7a');
  }

  function buildCampfire() {
    const p = state.player;
    const inv = state.inventory;
    if (state.campfire) {
      say('The campfire is already burning.');
      return;
    }
    if (inv.wood < CAMPFIRE.wood || inv.stone < CAMPFIRE.stone) {
      say(`Campfire needs ${CAMPFIRE.wood} wood and ${CAMPFIRE.stone} stone.`);
      return;
    }
    inv.wood -= CAMPFIRE.wood;
    inv.stone -= CAMPFIRE.stone;
    const fx = Math.max(60, Math.min(FIELD.width - 60, p.x + Math.cos(p.facing) * 52));
    const fy = Math.max(110, Math.min(FIELD.height - 60, p.y + Math.sin(p.facing) * 52));
    state.campfire = { x: fx, y: fy };
    state.built += 1;
    burst(fx, fy - 10, '#ff8a2a', 14, 70);
    floater(fx, fy - 34, 'Campfire built!', '#ffd23e');
  }

  function buildSpike() {
    const p = state.player;
    const inv = state.inventory;
    if (state.spikes.length >= SPIKE.max) {
      say('No more spike traps fit here.');
      return;
    }
    if (inv.wood < SPIKE.wood) {
      say(`A spike trap needs ${SPIKE.wood} wood.`);
      return;
    }
    inv.wood -= SPIKE.wood;
    state.spikes.push({ x: p.x, y: Math.min(FIELD.height - 30, p.y + 26) });
    state.built += 1;
    floater(p.x, p.y - 30, 'Spike trap set!', '#ffd23e');
  }

  function eat() {
    const p = state.player;
    const inv = state.inventory;
    if (inv.meat > 0) {
      inv.meat -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.meatHunger);
      p.health = Math.min(PLAYER.maxHealth, p.health + FOOD.meatHeal);
      floater(p.x, p.y - 30, 'Ate meat  +35', '#ff9a7a');
    } else if (inv.berry > 0) {
      inv.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      floater(p.x, p.y - 30, 'Ate a berry  +22', '#ff8a8a');
    } else {
      say('Nothing to eat — pick berries from bushes.');
    }
  }

  function spawnWolves(night) {
    const n = WOLF.perNight(night);
    for (let i = 0; i < n; i += 1) {
      const side = Math.floor(seedRandom() * 4);
      let x = 40;
      let y = 120;
      if (side === 0) { x = 40 + seedRandom() * (FIELD.width - 80); y = 90; }
      else if (side === 1) { x = 40 + seedRandom() * (FIELD.width - 80); y = FIELD.height - 40; }
      else if (side === 2) { x = 40; y = 120 + seedRandom() * (FIELD.height - 160); }
      else { x = FIELD.width - 40; y = 120 + seedRandom() * (FIELD.height - 160); }
      state.wolves.push({ x, y, hp: WOLF.hp, biteCooldown: 0, flash: 0 });
    }
    state.wolvesSpawnedTonight = n;
  }

  function step(dt, c) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.elapsed += dt;

    // --- the clock: day, dusk, night, then a new day ---
    // On the title screen the world idles in late afternoon: time passes, but
    // night never falls and nothing hunts, so the player cannot die there.
    state.time += dt;
    if (c.peaceful && state.time >= DAY.duskStart) state.time = DAY.duskStart - 0.01;
    if (state.time >= DAY.length) {
      state.time -= DAY.length;
      state.day += 1;
      state.nightNumber = state.day - 1;
      state.wolvesSpawnedTonight = 0;
      state.score += SCORE.dawn;
      state.wolves = [];
      events |= EVENT_DAWN;
      floater(p.x, p.y - 40, `Dawn of day ${state.day}!  +${SCORE.dawn}`, '#ffd23e');
      if (state.day - 1 >= DAY.nightsToWin && !state.winDone) {
        state.won = true;
        state.over = true;
        return events | EVENT_OVER;
      }
    }
    const phase = phaseOf(state.time);
    if (phase === 'night' && !c.peaceful && state.wolvesSpawnedTonight === 0) {
      spawnWolves(state.nightNumber || 1);
    }

    // --- hunger and health ---
    if (!c.peaceful) {
      p.hunger -= PLAYER.hungerDrain * dt;
      if (p.hunger <= 0) {
        p.hunger = 0;
        p.health -= PLAYER.starveDrain * dt;
      } else if (phase === 'day' && p.hunger > 60) {
        p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.dayRegen * dt);
      }
    }

    // --- facing and movement ---
    if (c.aimX !== undefined && c.aimY !== undefined) {
      p.facing = Math.atan2(c.aimY - p.y, c.aimX - p.x);
    }
    const mx = c.moveX ?? 0;
    const my = c.moveY ?? 0;
    const len = Math.hypot(mx, my);
    p.moving = len > 0.1;
    if (p.moving) {
      if (c.aimX === undefined) p.facing = Math.atan2(my, mx);
      const nx = p.x + (mx / Math.max(1, len)) * PLAYER.speed * dt;
      const ny = p.y + (my / Math.max(1, len)) * PLAYER.speed * dt;
      p.x = Math.max(28, Math.min(FIELD.width - 28, nx));
      p.y = Math.max(84, Math.min(FIELD.height - 28, ny));
      // Solid trunks, rocks and the campfire push the player out.
      for (const t of state.trees) {
        if (t.stump) continue;
        const r = pushOut(p.x, p.y, PLAYER.radius, t.x, t.y, 13);
        p.x = r.x; p.y = r.y;
      }
      for (const r of state.rocks) {
        if (r.gone) continue;
        const o = pushOut(p.x, p.y, PLAYER.radius, r.x, r.y, 15);
        p.x = o.x; p.y = o.y;
      }
      if (state.campfire) {
        const o = pushOut(p.x, p.y, PLAYER.radius, state.campfire.x, state.campfire.y, 20);
        p.x = o.x; p.y = o.y;
      }
    }

    // --- actions ---
    p.axeCooldown = Math.max(0, p.axeCooldown - dt);
    if (p.swing >= 0) {
      p.swing += dt / 0.25;
      if (p.swing >= 1) p.swing = -1;
    }
    if (c.swing) swingAxe();
    if (c.buildFire) buildCampfire();
    if (c.buildSpike) buildSpike();
    if (c.eat) eat();

    // --- regrowth ---
    for (const t of state.trees) {
      if (t.stump && state.elapsed >= t.regrowAt) {
        const spot = randomPoint(seedRandom, 70);
        t.x = spot.x; t.y = spot.y;
        t.hp = TREE.hits; t.stump = false; t.shake = 0;
      }
      t.shake = Math.max(0, t.shake - dt * 3);
    }
    for (const r of state.rocks) {
      if (r.gone && state.elapsed >= r.regrowAt) {
        const spot = randomPoint(seedRandom, 70);
        r.x = spot.x; r.y = spot.y;
        r.hp = ROCK.hits; r.gone = false; r.shake = 0;
      }
      r.shake = Math.max(0, r.shake - dt * 3);
    }
    for (const b of state.bushes) {
      if (b.berries < BUSH.berries && state.elapsed >= b.regrowAt) {
        b.berries += 1;
        b.regrowAt = state.elapsed + BUSH.berryRegrow;
      }
    }

    // --- wolves ---
    for (const w of [...state.wolves]) {
      w.flash = Math.max(0, w.flash - dt * 4);
      w.biteCooldown = Math.max(0, w.biteCooldown - dt);
      const dFire = state.campfire ? dist(w.x, w.y, state.campfire.x, state.campfire.y) : Infinity;
      let tx = p.x;
      let ty = p.y;
      let speed = WOLF.speed;
      if (dFire < CAMPFIRE.wolfKeepOut) {
        // A lit fire holds them off: they back away and circle it.
        const a = Math.atan2(w.y - state.campfire.y, w.x - state.campfire.x);
        tx = state.campfire.x + Math.cos(a) * (CAMPFIRE.wolfKeepOut + 30);
        ty = state.campfire.y + Math.sin(a) * (CAMPFIRE.wolfKeepOut + 30);
        speed = WOLF.speed * 0.8;
      }
      const d = dist(w.x, w.y, tx, ty);
      if (d > 1) {
        w.x += ((tx - w.x) / d) * speed * dt;
        w.y += ((ty - w.y) / d) * speed * dt;
      }
      // Spikes bite back.
      for (const s of [...state.spikes]) {
        if (dist(w.x, w.y, s.x, s.y) < WOLF.radius + 14) {
          state.spikes = state.spikes.filter((x) => x !== s);
          w.hp -= SPIKE.damage;
          w.flash = 1;
          burst(s.x, s.y, '#9a7b4f', 6, 80);
          if (w.hp <= 0) killWolf(w);
          break;
        }
      }
      if (!state.wolves.includes(w)) continue;
      if (dist(w.x, w.y, p.x, p.y) < WOLF.radius + PLAYER.radius + 4 && w.biteCooldown <= 0) {
        w.biteCooldown = WOLF.biteCooldown;
        p.health -= WOLF.biteDamage;
        events |= EVENT_HIT;
        burst(p.x, p.y, '#e5484d', 8, 100);
        if (p.health <= 0) {
          p.health = 0;
          state.over = true;
          return events | EVENT_OVER;
        }
      }
    }

    // --- particles and floating text ---
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
    for (const f of state.floaters) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.elapsed - state.messageAt > 3) state.message = '';

    return events;
  }

  function pond() {
    return POND;
  }

  reset();
  return { state, reset, step, pond, phaseOf, darknessOf };
}
