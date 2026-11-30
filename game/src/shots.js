// Emberwild — deterministic screenshot scenes. Each ?shot= name builds the
// same scene from the same seed every time: no wall-clock randomness, no
// input, just the seeded world plus a fixed pose. main.js renders one frame
// of the scene and sets window.__shotReady so the capture script can shoot.
import { CONFIG } from './config.js';
import { createWorld, startGame, setMessage, addFloater } from './world.js';

function placePlayerByTree(world) {
  const p = world.player;
  let best = null;
  let bestDist = Infinity;
  for (const tree of world.trees) {
    const d = Math.hypot(tree.x - p.x, tree.y - p.y);
    if (d < bestDist) {
      best = tree;
      bestDist = d;
    }
  }
  if (!best) return null;
  p.x = best.x - 52;
  p.y = best.y + 18;
  p.face = Math.atan2(best.y - p.y, best.x - p.x);
  return best;
}

export function buildShot(name, seed) {
  const world = createWorld(seed);
  if (name === 'start') {
    // Title over a fresh clearing, late afternoon, night never falls here.
    world.clock = 46;
    world.phase = 'title';
    return world;
  }
  if (name === 'play') {
    startGame(world);
    world.clock = 24; // bright midday
    world.inventory.wood = 6;
    world.inventory.stone = 4;
    world.inventory.berry = 3;
    world.score = 24; // a morning's gathering, already banked
    const tree = placePlayerByTree(world);
    world.player.swingTimer = CONFIG.swingCooldown * 0.55;
    world.player.swingAngle = world.player.face;
    world.campfires.push({
      x: world.player.x + 110,
      y: world.player.y + 70,
      born: world.clock,
    });
    if (tree) addFloater(world, tree.x, tree.y - 40, '+1 Wood', '#ffd27a');
    addFloater(world, world.player.x + 40, world.player.y - 40, 'Campfire lit!', '#ffb347');
    setMessage(world, 'Midday — chop, build, and eat before the wolves come.', 8);
    return world;
  }
  if (name === 'night') {
    startGame(world);
    world.day = 2;
    world.clock = 79; // deep night
    world.player.hp = 82;
    world.player.hunger = 54;
    world.inventory.wood = 2;
    world.inventory.stone = 1;
    world.inventory.berry = 4;
    world.inventory.meat = 1;
    world.score = 96;
    world.wolvesDefeated = 1;
    const p = world.player;
    world.campfires.push({ x: p.x + 130, y: p.y + 60, born: world.clock });
    world.traps.push({ x: p.x - 90, y: p.y + 90 });
    // Three wolves closing in from the dark, held off by the firelight.
    world.wolves.push(
      { x: p.x + 300, y: p.y - 160, hp: CONFIG.wolfHealth, biteTimer: 0, flash: 0, howl: 0.2 },
      { x: p.x - 260, y: p.y - 190, hp: CONFIG.wolfHealth, biteTimer: 0, flash: 0, howl: 0.6 },
      { x: p.x + 240, y: p.y + 230, hp: 18, biteTimer: 0, flash: 0.1, howl: 0.9 },
    );
    world.nightSpawned = true;
    setMessage(world, 'Night 2 — the wolves are circling. Stay in the firelight!', 8);
    return world;
  }
  if (name === 'end') {
    startGame(world);
    world.day = 2;
    world.clock = 84;
    world.player.hp = 0;
    world.player.hunger = 8;
    world.score = 148;
    world.wolvesDefeated = 2;
    world.inventory.wood = 1;
    world.inventory.berry = 2;
    world.wolves.push(
      { x: world.player.x + 60, y: world.player.y - 40, hp: CONFIG.wolfHealth, biteTimer: 0, flash: 0, howl: 0.3 },
      { x: world.player.x - 80, y: world.player.y + 50, hp: CONFIG.wolfHealth, biteTimer: 0, flash: 0, howl: 0.7 },
    );
    world.phase = 'over';
    return world;
  }
  // Unknown shot name: fall back to the title scene.
  world.phase = 'title';
  return world;
}
