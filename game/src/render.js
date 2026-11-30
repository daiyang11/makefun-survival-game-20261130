// Emberwild — the renderer. Everything on screen is drawn on one canvas:
// grass and pond, trees, rocks and bushes, the player and the wolves, the
// campfire glow, particles and floating text, the day/night light, and the HUD.
// No images, no fonts from the network — shapes and canvas text only.
import { CONFIG } from './config.js';
import { phaseOf } from './world.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function drawBar(ctx, x, y, w, h, frac, fill, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#2c2417';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(6, w * frac), h, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(ctx, node, time) {
  const sway = Math.sin(time * 1.4 + node.x * 0.05) * 2 * node.sway + Math.sin(time * 0.7 + node.y) * 0.8;
  const hpFrac = node.hp / node.maxHp;
  ctx.save();
  ctx.translate(node.x, node.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-5, -6, 10, 22);
  // Canopy: three stacked blobs, thinner as the tree is chopped down.
  ctx.fillStyle = '#2e6b34';
  ctx.beginPath();
  ctx.arc(sway, -34, 24 * (0.7 + hpFrac * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a8040';
  ctx.beginPath();
  ctx.arc(-14 + sway, -20, 17 * (0.7 + hpFrac * 0.3), 0, Math.PI * 2);
  ctx.arc(14 + sway, -20, 17 * (0.7 + hpFrac * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57a05a';
  ctx.beginPath();
  ctx.arc(sway, -46, 13 * (0.7 + hpFrac * 0.3), 0, Math.PI * 2);
  ctx.fill();
  // Chops left.
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (node.hp < node.maxHp) ctx.fillText(`${node.hp}`, 0, -62);
  ctx.restore();
}

function drawRock(ctx, node) {
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b939c';
  ctx.beginPath();
  ctx.moveTo(-22, 8);
  ctx.lineTo(-16, -14);
  ctx.lineTo(2, -22);
  ctx.lineTo(20, -8);
  ctx.lineTo(18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab3bb';
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(2, -20);
  ctx.lineTo(12, -8);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  if (node.hp < node.maxHp) {
    ctx.fillStyle = '#fff8e6';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${node.hp}`, 0, -30);
  }
  ctx.restore();
}

function drawBush(ctx, node, time) {
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f7a33';
  ctx.beginPath();
  ctx.arc(-10, -4, 13, 0, Math.PI * 2);
  ctx.arc(10, -4, 13, 0, Math.PI * 2);
  ctx.arc(0, -12, 14, 0, Math.PI * 2);
  ctx.fill();
  // Berries glow when the bush still has fruit.
  if (node.hp > 0) {
    ctx.fillStyle = '#ff4d6d';
    const spots = [[-12, -8], [8, -14], [2, -2], [14, -4], [-4, -16]];
    for (const [bx, by] of spots) {
      ctx.beginPath();
      ctx.arc(bx + Math.sin(time * 2 + bx) * 0.6, by, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWolf(ctx, wolf, time) {
  const moving = Math.sin(time * 9 + wolf.howl * 6) * 2;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + moving * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const flash = wolf.flash > 0;
  ctx.fillStyle = flash ? '#e8e8e8' : '#5d6b7a';
  // Body and head, facing the player (drawn facing left, flipped by angle).
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-22, -6, 11, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(-30, -14);
  ctx.lineTo(-26, -24);
  ctx.lineTo(-20, -15);
  ctx.closePath();
  ctx.moveTo(-18, -16);
  ctx.lineTo(-14, -25);
  ctx.lineTo(-10, -15);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = flash ? '#e8e8e8' : '#4a5766';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(22, -2);
  ctx.quadraticCurveTo(34, -8, 32, -16);
  ctx.stroke();
  // Eyes: two amber dots that read in the dark.
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.arc(-26, -8, 2.2, 0, Math.PI * 2);
  ctx.arc(-18, -8, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a hurt wolf.
  if (wolf.hp < CONFIG.wolfHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-18, -34, 36, 5);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(-17, -33, 34 * (wolf.hp / CONFIG.wolfHealth), 3);
  }
  ctx.restore();
}

function drawPlayer(ctx, player, time) {
  const p = player;
  const bob = p.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#b3541e';
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97b2f';
  ctx.beginPath();
  ctx.arc(0, -3, 13, 0, Math.PI * 2);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#8a3d16';
  ctx.beginPath();
  ctx.arc(0, -4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(Math.cos(p.face) * 4, -4 + Math.sin(p.face) * 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the player aims.
  ctx.fillStyle = '#1d1a16';
  ctx.beginPath();
  ctx.arc(Math.cos(p.face) * 6 - 2, -5 + Math.sin(p.face) * 5, 1.4, 0, Math.PI * 2);
  ctx.arc(Math.cos(p.face) * 6 + 2, -3 + Math.sin(p.face) * 5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Axe: held at the facing angle, swinging on a hit.
  const swing = p.swingTimer > 0 ? Math.sin((1 - p.swingTimer / CONFIG.swingCooldown) * Math.PI) : 0;
  const axeAngle = p.face + (swing > 0 ? -0.9 + swing * 1.8 : 0.5);
  ctx.save();
  ctx.rotate(axeAngle);
  ctx.translate(24, 0);
  ctx.strokeStyle = '#7a4a21';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, 0);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.moveTo(14, -8);
  ctx.lineTo(24, 0);
  ctx.lineTo(14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Swing arc flash.
  if (swing > 0.25) {
    ctx.save();
    ctx.rotate(p.face);
    ctx.strokeStyle = `rgba(255, 240, 180, ${0.55 * swing})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, CONFIG.swingRange - 8, -0.9, 0.9);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawCampfire(ctx, fire, time) {
  const flick = Math.sin(time * 9 + fire.x) * 3 + Math.sin(time * 13 + fire.y) * 2;
  ctx.save();
  ctx.translate(fire.x, fire.y);
  // Stone ring.
  ctx.fillStyle = '#8b939c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 20, Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(10, -4);
  ctx.moveTo(-10, -4);
  ctx.lineTo(10, 4);
  ctx.stroke();
  // Flame.
  ctx.fillStyle = '#ff7b1c';
  ctx.beginPath();
  ctx.moveTo(0, -26 - flick);
  ctx.quadraticCurveTo(11, -8, 7, 4);
  ctx.quadraticCurveTo(0, 9, -7, 4);
  ctx.quadraticCurveTo(-11, -8, 0, -26 - flick);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(0, -16 - flick * 0.6);
  ctx.quadraticCurveTo(6, -4, 4, 3);
  ctx.quadraticCurveTo(0, 6, -4, 3);
  ctx.quadraticCurveTo(-6, -4, 0, -16 - flick * 0.6);
  ctx.fill();
  ctx.restore();
}

function drawTrap(ctx, trap) {
  ctx.save();
  ctx.translate(trap.x, trap.y);
  ctx.fillStyle = '#5d4630';
  ctx.beginPath();
  ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8d8a0';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 4);
    ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 9 - 6);
    ctx.lineTo(Math.cos(a + 0.5) * 6, Math.sin(a + 0.5) * 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawNightLight(ctx, world, camX, camY, time) {
  const phase = phaseOf(world.clock);
  if (phase === 'day') return;
  const darkness = phase === 'dusk' ? 0.28 : 0.62;
  const light = document.createElement('canvas');
  light.width = CONFIG.viewWidth;
  light.height = CONFIG.viewHeight;
  const lctx = light.getContext('2d');
  lctx.fillStyle = `rgba(6, 10, 34, ${darkness})`;
  lctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (wx, wy, radius, strength) => {
    const sx = wx - camX;
    const sy = wy - camY;
    const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  hole(world.player.x, world.player.y, 130, 0.75);
  for (const f of world.campfires) hole(f.x, f.y, CONFIG.campfireRadius, 0.95);
  ctx.drawImage(light, 0, 0);
  // Warm tint around each fire after dark.
  if (phase === 'night') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of world.campfires) {
      const sx = f.x - camX;
      const sy = f.y - camY;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, CONFIG.campfireRadius);
      g.addColorStop(0, 'rgba(255, 150, 40, 0.20)');
      g.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, CONFIG.campfireRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  const p = world.player;
  const inv = world.inventory;
  ctx.save();
  // Top-left vitals panel.
  ctx.fillStyle = 'rgba(12, 18, 12, 0.62)';
  roundRect(ctx, 14, 12, 300, 116, 10);
  ctx.fill();
  drawBar(ctx, 26, 24, 240, 18, p.hp / CONFIG.playerMaxHealth, p.hp > 30 ? '#e5484d' : '#ff2222', `Health ${Math.ceil(p.hp)}`);
  drawBar(ctx, 26, 50, 240, 18, p.hunger / CONFIG.playerMaxHunger, '#f2a541', `Hunger ${Math.ceil(p.hunger)}`);
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${world.score}`, 26, 90);
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`Wolves defeated: ${world.wolvesDefeated}`, 26, 112);
  // Inventory: four slots, wood / stone / berry / meat.
  const slots = [
    ['Wood', inv.wood, '#ffd27a'],
    ['Stone', inv.stone, '#cfd6dd'],
    ['Berry', inv.berry, '#ff7d9c'],
    ['Meat', inv.meat, '#ff9d76'],
  ];
  let x = 330;
  for (const [label, count, dot] of slots) {
    ctx.fillStyle = 'rgba(12, 18, 12, 0.62)';
    roundRect(ctx, x, 12, 108, 52, 9);
    ctx.fill();
    ctx.fillStyle = dot;
    ctx.beginPath();
    ctx.arc(x + 16, 26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 28, 31);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(String(count), x + 54, 54);
    x += 118;
  }
  // Top-right day and time.
  const phase = phaseOf(world.clock);
  const phaseName = phase === 'day' ? 'Day' : phase === 'dusk' ? 'Dusk' : 'Night';
  ctx.fillStyle = 'rgba(12, 18, 12, 0.62)';
  roundRect(ctx, CONFIG.viewWidth - 268, 12, 254, 52, 9);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Day ${world.day} / ${CONFIG.nightsToWin}  ·  ${phaseName}`, CONFIG.viewWidth - 28, 33);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd27a';
  const untilNight = phase === 'day' ? `${Math.ceil(CONFIG.dayPhaseEnd - world.clock)}s of daylight left` : phase === 'dusk' ? 'Night is coming…' : `${Math.ceil(CONFIG.dayLength - world.clock)}s until dawn`;
  ctx.fillText(untilNight, CONFIG.viewWidth - 28, 53);
  // Message line above the controls hint so the two never overlap.
  if (world.messageTimer > 0 && world.message) {
    ctx.fillStyle = 'rgba(12, 18, 12, 0.62)';
    const w = ctx.measureText(world.message).width + 36;
    roundRect(ctx, (CONFIG.viewWidth - w) / 2, CONFIG.viewHeight - 92, w, 32, 9);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, CONFIG.viewWidth / 2, CONFIG.viewHeight - 71);
  }
  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(12, 18, 12, 0.5)';
  roundRect(ctx, 14, CONFIG.viewHeight - 44, 430, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#d8e6c8';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click / Space chop · E campfire · F trap · Q eat · P pause', 24, CONFIG.viewHeight - 25);
  ctx.restore();
}

function drawTitle(ctx, world, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERWILD', CONFIG.viewWidth / 2, 210);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Three nights in the ember woods. Gather by day, survive the dark.', CONFIG.viewWidth / 2, 258);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — move      Click or Space — swing your axe',
    'E — build a campfire (3 wood + 2 stone)      F — spike trap (3 wood)',
    'Q — eat berries or meat      P — pause',
    'Chop trees, mine stone, pick berries. Wolves hunt at night —',
    'firelight holds them off, and a fallen wolf leaves meat behind.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CONFIG.viewWidth / 2, 330 + i * 30));
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const pulse = 0.65 + Math.sin(time * 2.8) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press Enter to play', CONFIG.viewWidth / 2, 540);
  ctx.globalAlpha = 1;
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText('Survive 3 nights to win. Dawn after the third night is yours.', CONFIG.viewWidth / 2, 580);
  ctx.restore();
}

function drawEndScreen(ctx, world, won) {
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20, 40, 18, 0.72)' : 'rgba(24, 8, 8, 0.72)';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffe9a8' : '#ff6b6b';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(won ? 'DAWN BREAKS — YOU LIVE' : 'THE WILD CLAIMS YOU', CONFIG.viewWidth / 2, 300);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(
    won
      ? 'Three nights survived. The ember woods are yours now.'
      : 'The ember woods keep their silence. Gather, build, and try again.',
    CONFIG.viewWidth / 2,
    352,
  );
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Days reached: ${world.day}      Score: ${world.score}      Wolves defeated: ${world.wolvesDefeated}`, CONFIG.viewWidth / 2, 420);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press R to play again', CONFIG.viewWidth / 2, 480);
  ctx.restore();
}

export function render(ctx, world, time) {
  const p = world.player;
  const camX = clamp(p.x - CONFIG.viewWidth / 2, 0, CONFIG.worldWidth - CONFIG.viewWidth);
  const camY = clamp(p.y - CONFIG.viewHeight / 2, 0, CONFIG.worldHeight - CONFIG.viewHeight);
  ctx.save();
  ctx.clearRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  // Grass base with a warm late-day tint.
  const phase = phaseOf(world.clock);
  ctx.fillStyle = phase === 'night' ? '#3d5a2e' : phase === 'dusk' ? '#5c7a35' : '#6f9a44';
  ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
  ctx.save();
  ctx.translate(-camX, -camY);
  // Grass tufts.
  ctx.strokeStyle = 'rgba(30, 70, 25, 0.5)';
  ctx.lineWidth = 2;
  for (const tuft of world.tufts) {
    if (tuft.x < camX - 20 || tuft.x > camX + CONFIG.viewWidth + 20) continue;
    if (tuft.y < camY - 20 || tuft.y > camY + CONFIG.viewHeight + 20) continue;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean * 6, tuft.y - tuft.tall);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 4 + tuft.lean * 6, tuft.y - tuft.tall * 0.8);
    ctx.stroke();
  }
  // The pond.
  ctx.fillStyle = '#3f7fae';
  ctx.beginPath();
  ctx.ellipse(CONFIG.pond.x, CONFIG.pond.y, CONFIG.pond.rx, CONFIG.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.ellipse(CONFIG.pond.x - 40, CONFIG.pond.y - 30, 150, 42, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c5f85';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(CONFIG.pond.x, CONFIG.pond.y, CONFIG.pond.rx, CONFIG.pond.ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The starting clearing: a worn ring of pale grass.
  ctx.fillStyle = 'rgba(214, 196, 130, 0.35)';
  ctx.beginPath();
  ctx.ellipse(CONFIG.clearing.x, CONFIG.clearing.y, CONFIG.clearing.r, CONFIG.clearing.r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  // World edge: dark tree line so the border reads.
  ctx.strokeStyle = '#2a4d24';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, CONFIG.worldWidth - 26, CONFIG.worldHeight - 26);
  // Traps under everything else that walks.
  for (const trap of world.traps) drawTrap(ctx, trap);
  // Nodes and creatures, sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, draw: () => drawTree(ctx, t, time) });
  for (const r of world.rocks) drawables.push({ y: r.y, draw: () => drawRock(ctx, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, draw: () => drawBush(ctx, b, time) });
  for (const f of world.campfires) drawables.push({ y: f.y, draw: () => drawCampfire(ctx, f, time) });
  for (const w of world.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, time) });
  drawables.push({ y: p.y, draw: () => drawPlayer(ctx, p, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating score text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  for (const fl of world.floaters) {
    ctx.globalAlpha = clamp(fl.life / fl.maxLife, 0, 1);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Night darkens the screen except around the fire and the player.
  drawNightLight(ctx, world, camX, camY, time);
  ctx.restore();

  drawHud(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world, time);
  if (world.paused && world.phase === 'playing') {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
    ctx.fillRect(0, 0, CONFIG.viewWidth, CONFIG.viewHeight);
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', CONFIG.viewWidth / 2, CONFIG.viewHeight / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to keep playing', CONFIG.viewWidth / 2, CONFIG.viewHeight / 2 + 44);
    ctx.restore();
  }
  if (world.phase === 'over') drawEndScreen(ctx, world, false);
  if (world.phase === 'won') drawEndScreen(ctx, world, true);
}
