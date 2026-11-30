// Emberwild — the world simulation. World growth, the day clock, gathering,
// building, eating, wolves and scoring all live here, stepped at a fixed
// 60 Hz by main.js. Every random choice comes from the seeded RNG, so a
// given seed always plays out the same way.
import { CONFIG } from './config.js';
import { createRng, range, pickInt } from './random.js';

export function makeNode(kind, x, y, hits) {
  return { kind, x, y, hp: hits, maxHp: hits, sway: 0 };
}

export function createWorld(seed) {
  const rng = createRng(seed);
  const world = {
    seed,
    rng,
    day: 1,
    clock: 46, // seconds into the 90-second day; title idles in late afternoon
    score: 0,
    wolvesDefeated: 0,
    wolvesSpawnedTonight: 0,
    nightSpawned: false,
    phase: 'title',
    paused: false,
    player: {
      x: CONFIG.clearing.x,
      y: CONFIG.clearing.y,
      hp: CONFIG.playerMaxHealth,
      hunger: CONFIG.playerMaxHunger,
      face: -Math.PI / 2,
      swingTimer: 0,
      swingAngle: -Math.PI / 2,
      moving: false,
    },
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    tufts: [],
    campfires: [],
    traps: [],
    wolves: [],
    particles: [],
    floaters: [],
    message: 'Chop wood and stone before dark. The wolves come at night.',
    messageTimer: 6,
  };

  const farFromClearing = (x, y, pad) => {
    const dx = x - CONFIG.clearing.x;
    const dy = y - CONFIG.clearing.y;
    return dx * dx + dy * dy > (CONFIG.clearing.r + pad) * (CONFIG.clearing.r + pad);
  };
  const inPond = (x, y) => {
    const dx = (x - CONFIG.pond.x) / CONFIG.pond.rx;
    const dy = (y - CONFIG.pond.y) / CONFIG.pond.ry;
    return dx * dx + dy * dy < 1.15;
  };
  const scatter = (count, pad) => {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard < count * 40) {
      guard++;
      const x = range(rng, 90, CONFIG.worldWidth - 90);
      const y = range(rng, 90, CONFIG.worldHeight - 90);
      if (!farFromClearing(x, y, pad)) continue;
      if (inPond(x, y)) continue;
      if (spots.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < 70 * 70)) continue;
      spots.push({ x, y });
    }
    return spots;
  };

  for (const s of scatter(CONFIG.treeCount, 30)) world.trees.push(makeNode('tree', s.x, s.y, CONFIG.treeHits));
  for (const s of scatter(CONFIG.rockCount, 10)) world.rocks.push(makeNode('rock', s.x, s.y, CONFIG.rockHits));
  for (const s of scatter(CONFIG.bushCount, 20)) world.bushes.push(makeNode('bush', s.x, s.y, CONFIG.bushHits));
  for (let i = 0; i < CONFIG.grassTuftCount; i++) {
    world.tufts.push({
      x: range(rng, 40, CONFIG.worldWidth - 40),
      y: range(rng, 40, CONFIG.worldHeight - 40),
      lean: range(rng, -0.4, 0.4),
      tall: range(rng, 7, 15),
    });
  }
  return world;
}

export function phaseOf(clock) {
  if (clock < CONFIG.dayPhaseEnd) return 'day';
  if (clock < CONFIG.duskPhaseEnd) return 'dusk';
  return 'night';
}

export function isNight(world) {
  return phaseOf(world.clock) === 'night';
}

export function timeLabel(world) {
  const phase = phaseOf(world.clock);
  if (phase === 'day') return 'Day';
  if (phase === 'dusk') return 'Dusk';
  return 'Night';
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4, maxLife: 1.4 });
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const v = range(world.rng, speed * 0.4, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 30,
      life: range(world.rng, 0.35, 0.7),
      maxLife: 0.7,
      color,
      size: range(world.rng, 2, 5),
    });
  }
}

export function setMessage(world, text, seconds) {
  world.message = text;
  world.messageTimer = seconds || 4;
}

function nearestNodeInArc(world, originX, originY, angle) {
  let best = null;
  let bestDist = CONFIG.swingRange + 26;
  const all = [...world.trees, ...world.rocks, ...world.bushes];
  for (const node of all) {
    const dx = node.x - originX;
    const dy = node.y - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > bestDist) continue;
    let diff = Math.atan2(dy, dx) - angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > CONFIG.swingArc / 2 + 0.35) continue;
    if (dist < bestDist) {
      best = node;
      bestDist = dist;
    }
  }
  return best;
}

function harvest(world, node) {
  const p = world.player;
  if (node.kind === 'tree') {
    world.inventory.wood += CONFIG.woodPerHit;
    world.score += CONFIG.gatherScore;
    addFloater(world, node.x, node.y - 34, `+${CONFIG.woodPerHit} Wood`, '#ffd27a');
    burst(world, node.x, node.y - 10, '#8a5a2b', 7, 90);
  } else if (node.kind === 'rock') {
    world.inventory.stone += CONFIG.stonePerHit;
    world.score += CONFIG.gatherScore;
    addFloater(world, node.x, node.y - 26, `+${CONFIG.stonePerHit} Stone`, '#cfd6dd');
    burst(world, node.x, node.y - 6, '#9aa5ad', 7, 90);
  } else {
    world.inventory.berry += CONFIG.berriesPerHit;
    world.score += CONFIG.gatherScore;
    addFloater(world, node.x, node.y - 26, `+${CONFIG.berriesPerHit} Berries`, '#ff7d9c');
    burst(world, node.x, node.y - 6, '#e5486f', 8, 80);
  }
  node.hp -= 1;
  node.sway = 1;
  if (node.hp <= 0) {
    const list = node.kind === 'tree' ? world.trees : node.kind === 'rock' ? world.rocks : world.bushes;
    const at = list.indexOf(node);
    if (at >= 0) list.splice(at, 1);
    burst(world, node.x, node.y - 12, '#ffffff', 10, 120);
  }
}

export function swingAxe(world) {
  const p = world.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = CONFIG.swingCooldown;
  p.swingAngle = p.face;
  // Wolves are hit first: the axe is also the only defence.
  let wolf = null;
  let wolfDist = CONFIG.swingRange + 24;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < wolfDist) {
      wolf = w;
      wolfDist = d;
    }
  }
  if (wolf) {
    damageWolf(world, wolf, CONFIG.axeDamage);
    burst(world, wolf.x, wolf.y - 8, '#ff5d5d', 8, 110);
    return;
  }
  const node = nearestNodeInArc(world, p.x, p.y, p.face);
  if (node) harvest(world, node);
}

export function damageWolf(world, wolf, amount) {
  wolf.hp -= amount;
  wolf.flash = 0.12;
  if (wolf.hp <= 0) {
    const at = world.wolves.indexOf(wolf);
    if (at >= 0) world.wolves.splice(at, 1);
    world.wolvesDefeated += 1;
    world.score += CONFIG.wolfKillScore;
    world.inventory.meat += 1;
    addFloater(world, wolf.x, wolf.y - 24, `+${CONFIG.wolfKillScore}  Wolf down! +1 Meat`, '#ffb066');
    burst(world, wolf.x, wolf.y - 8, '#8d99ae', 14, 130);
  }
}

export function buildCampfire(world) {
  const inv = world.inventory;
  if (inv.wood < CONFIG.campfireWood || inv.stone < CONFIG.campfireStone) {
    setMessage(world, `Campfire needs ${CONFIG.campfireWood} wood + ${CONFIG.campfireStone} stone.`, 3);
    return false;
  }
  const p = world.player;
  const fx = p.x + Math.cos(p.face) * 52;
  const fy = p.y + Math.sin(p.face) * 52;
  inv.wood -= CONFIG.campfireWood;
  inv.stone -= CONFIG.campfireStone;
  world.campfires.push({ x: fx, y: fy, born: world.clock });
  addFloater(world, fx, fy - 30, 'Campfire lit!', '#ffb347');
  burst(world, fx, fy, '#ff9d2e', 16, 90);
  setMessage(world, 'The fire keeps the wolves at bay. Stay near its light.', 4);
  return true;
}

export function setTrap(world) {
  const inv = world.inventory;
  if (world.traps.length >= CONFIG.trapMax) {
    setMessage(world, `No more traps — ${CONFIG.trapMax} already set.`, 3);
    return false;
  }
  if (inv.wood < CONFIG.trapWood) {
    setMessage(world, `A spike trap needs ${CONFIG.trapWood} wood.`, 3);
    return false;
  }
  const p = world.player;
  inv.wood -= CONFIG.trapWood;
  world.traps.push({ x: p.x + Math.cos(p.face) * 56, y: p.y + Math.sin(p.face) * 56 });
  addFloater(world, p.x, p.y - 34, 'Trap set', '#d8c9a3');
  return true;
}

export function eatFood(world) {
  const inv = world.inventory;
  const p = world.player;
  if (inv.meat > 0) {
    inv.meat -= 1;
    p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + CONFIG.meatHunger);
    p.hp = Math.min(CONFIG.playerMaxHealth, p.hp + CONFIG.meatHealing);
    addFloater(world, p.x, p.y - 34, `+${CONFIG.meatHunger} hunger  +${CONFIG.meatHealing} health`, '#ff9d76');
    return true;
  }
  if (inv.berry > 0) {
    inv.berry -= 1;
    p.hunger = Math.min(CONFIG.playerMaxHunger, p.hunger + CONFIG.berryHunger);
    addFloater(world, p.x, p.y - 34, `+${CONFIG.berryHunger} hunger`, '#ff7d9c');
    return true;
  }
  setMessage(world, 'Nothing to eat — pick berries from the bushes.', 3);
  return false;
}

function spawnWolves(world) {
  const count = CONFIG.wolvesPerNight[Math.min(world.day - 1, CONFIG.wolvesPerNight.length - 1)];
  for (let i = 0; i < count; i++) {
    const edge = pickInt(world.rng, 0, 3);
    let x;
    let y;
    const m = CONFIG.wolfSpawnMargin;
    if (edge === 0) { x = range(world.rng, m, CONFIG.worldWidth - m); y = m; }
    else if (edge === 1) { x = range(world.rng, m, CONFIG.worldWidth - m); y = CONFIG.worldHeight - m; }
    else if (edge === 2) { x = m; y = range(world.rng, m, CONFIG.worldHeight - m); }
    else { x = CONFIG.worldWidth - m; y = range(world.rng, m, CONFIG.worldHeight - m); }
    world.wolves.push({ x, y, hp: CONFIG.wolfHealth, biteTimer: 0, flash: 0, howl: range(world.rng, 0, 1) });
  }
  world.wolvesSpawnedTonight = count;
  setMessage(world, `Night ${world.day} — ${count} wolves are hunting you!`, 5);
}

function fireDistance(world, x, y) {
  let best = Infinity;
  for (const f of world.campfires) best = Math.min(best, Math.hypot(f.x - x, f.y - y));
  return best;
}

function updateWolves(world, dt) {
  const p = world.player;
  for (const w of [...world.wolves]) {
    if (w.flash > 0) w.flash -= dt;
    if (w.biteTimer > 0) w.biteTimer -= dt;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A lit campfire holds wolves off: they circle at its edge instead.
    const fireDist = fireDistance(world, w.x, w.y);
    const nearFire = world.campfires.length > 0 && fireDist < CONFIG.campfireSafeRadius + 40;
    let speed = CONFIG.wolfSpeed;
    let tx = dx / dist;
    let ty = dy / dist;
    if (nearFire) {
      // Circle the fire rather than closing in.
      const f = world.campfires[0];
      const fx = w.x - f.x;
      const fy = w.y - f.y;
      const fd = Math.hypot(fx, fy) || 1;
      const tangentX = -fy / fd;
      const tangentY = fx / fd;
      const push = fd < CONFIG.campfireSafeRadius ? 0.9 : -0.25;
      tx = tangentX * 0.7 + (fx / fd) * push;
      ty = tangentY * 0.7 + (fy / fd) * push;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      speed *= 0.75;
    }
    w.x += tx * speed * dt;
    w.y += ty * speed * dt;
    w.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, w.x));
    w.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, w.y));
    // Spike traps bite back.
    for (const trap of [...world.traps]) {
      if (Math.hypot(w.x - trap.x, w.y - trap.y) < 26) {
        world.traps.splice(world.traps.indexOf(trap), 1);
        damageWolf(world, w, CONFIG.trapDamage);
        burst(world, trap.x, trap.y, '#e8d8a0', 10, 120);
        if (!world.wolves.includes(w)) break;
      }
    }
    if (!world.wolves.includes(w)) continue;
    // The bite: close enough to reach the player.
    if (dist < 34) {
      if (w.biteTimer <= 0) {
        w.biteTimer = CONFIG.wolfBiteCooldown;
        p.hp -= CONFIG.wolfBiteDamage;
        addFloater(world, p.x, p.y - 34, `-${CONFIG.wolfBiteDamage}`, '#ff6b6b');
        burst(world, p.x, p.y - 6, '#ff6b6b', 8, 100);
        if (p.hp <= 0) {
          p.hp = 0;
          world.phase = 'over';
        }
      }
    }
  }
}

export function startGame(world) {
  world.phase = 'playing';
  world.day = 1;
  world.clock = 8; // morning of day one
  world.score = 0;
  world.wolvesDefeated = 0;
  setMessage(world, 'Gather wood and stone. Build a fire before night falls.', 6);
}

export function update(world, dt, input) {
  // Ambient particles and floaters always tick, even on the title screen.
  for (const pt of [...world.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    if (pt.life <= 0) world.particles.splice(world.particles.indexOf(pt), 1);
  }
  for (const fl of [...world.floaters]) {
    fl.life -= dt;
    fl.y -= 26 * dt;
    if (fl.life <= 0) world.floaters.splice(world.floaters.indexOf(fl), 1);
  }
  if (world.messageTimer > 0) world.messageTimer -= dt;
  for (const node of [...world.trees, ...world.rocks, ...world.bushes]) {
    if (node.sway > 0) node.sway = Math.max(0, node.sway - dt * 2.5);
  }
  if (world.phase !== 'playing' || world.paused) return;

  const p = world.player;
  if (p.swingTimer > 0) p.swingTimer -= dt;

  // Movement.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  p.moving = mag > 0;
  if (mag > 0) {
    mx /= mag;
    my /= mag;
    p.x = Math.max(30, Math.min(CONFIG.worldWidth - 30, p.x + mx * CONFIG.playerSpeed * dt));
    p.y = Math.max(30, Math.min(CONFIG.worldHeight - 30, p.y + my * CONFIG.playerSpeed * dt));
    // The pond is wadeable but slow.
    const inPond = (() => {
      const dx = (p.x - CONFIG.pond.x) / CONFIG.pond.rx;
      const dy = (p.y - CONFIG.pond.y) / CONFIG.pond.ry;
      return dx * dx + dy * dy < 1;
    })();
    if (inPond) {
      p.x -= mx * CONFIG.playerSpeed * dt * 0.45;
      p.y -= my * CONFIG.playerSpeed * dt * 0.45;
    }
  }
  // Aim follows the cursor; keyboard-only players face where they walk.
  if (input.aimX !== null && input.aimY !== null) {
    const dx = input.aimX - p.x;
    const dy = input.aimY - p.y;
    if (Math.hypot(dx, dy) > 12) p.face = Math.atan2(dy, dx);
  } else if (mag > 0) {
    p.face = Math.atan2(my, mx);
  }
  if (input.swingQueued) {
    input.swingQueued = false;
    swingAxe(world);
  }

  // The day clock.
  const wasNight = isNight(world);
  world.clock += dt;
  if (world.clock >= CONFIG.dayLength) {
    world.clock -= CONFIG.dayLength;
    world.day += 1;
    world.nightSpawned = false;
    world.score += CONFIG.dawnScore;
    addFloater(world, p.x, p.y - 44, `Dawn! +${CONFIG.dawnScore} — you survived the night`, '#ffe9a8');
    setMessage(world, `Day ${world.day} dawns. The wolves are gone — for now.`, 5);
    if (world.day > CONFIG.nightsToWin) {
      world.phase = 'won';
      return;
    }
  }
  if (isNight(world) && !world.nightSpawned) {
    world.nightSpawned = true;
    spawnWolves(world);
  }

  // Hunger and health.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) {
    p.hp -= CONFIG.starveDamagePerSecond * dt;
  } else if (phaseOf(world.clock) === 'day' && p.hunger > CONFIG.regenHungerThreshold) {
    p.hp = Math.min(CONFIG.playerMaxHealth, p.hp + CONFIG.daylightRegenPerSecond * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    world.phase = 'over';
    return;
  }

  if (isNight(world)) updateWolves(world, dt);
}
