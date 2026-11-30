// Emberwild's renderer: one canvas, one fixed 1280x720 world, scaled to the
// window. Everything is drawn with canvas shapes — no image assets — so the
// game loads offline from its own files and the screenshots are renders of
// this code alone.

import { DAY, FIELD, FONT, PALETTE, SPIKE, WOLF } from './config.js';
import { darknessOf, phaseOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// Fixed stars and grass tufts, placed once from a tiny hash so they never move.
function hash01(i, salt) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = FIELD.width;
  light.height = FIELD.height;
  const lctx = light.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
  }

  function frame() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#10140f';
    ctx.fillRect(0, 0, w, h);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    return { scale, ox, oy };
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, align, weight) {
    ctx.font = `${weight ?? 600} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawGround(state) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown patches and tufts, fixed by hash so they never shimmer.
    for (let i = 0; i < 90; i += 1) {
      const x = hash01(i, 1) * FIELD.width;
      const y = 70 + hash01(i, 2) * (FIELD.height - 80);
      const r = 12 + hash01(i, 3) * 26;
      ctx.fillStyle = hash01(i, 4) > 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 26; i += 1) {
      const x = hash01(i, 5) * FIELD.width;
      const y = 80 + hash01(i, 6) * (FIELD.height - 90);
      ctx.fillStyle = ['#e8e36a', '#e8a0c0', '#ffffff'][i % 3];
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // The worn dirt clearing where the survivor wakes up.
    ctx.fillStyle = PALETTE.dirt;
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, 390, 105, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.dirtDark;
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2 - 24, 400, 48, 21, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // The pond, bottom right.
    const pond = { x: 1060, y: 565, rx: 105, ry: 58 };
    ctx.fillStyle = PALETTE.pondDark;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pond;
    ctx.beginPath();
    ctx.ellipse(pond.x - 6, pond.y - 5, pond.rx - 12, pond.ry - 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(pond.x - 20, pond.y - 8, 46, 14, -0.2, 0.3, 2.4);
    ctx.stroke();
  }

  function drawTree(t, now) {
    const shake = t.shake > 0 ? Math.sin(now * 40) * 3 * t.shake : 0;
    if (t.stump) {
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y - 1, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const x = t.x + shake;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(x - 5, t.y - 26, 10, 30);
    ctx.fillStyle = PALETTE.treeTop;
    ctx.beginPath();
    ctx.arc(x, t.y - 42, 26, 0, Math.PI * 2);
    ctx.arc(x - 18, t.y - 28, 18, 0, Math.PI * 2);
    ctx.arc(x + 18, t.y - 28, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTopLight;
    ctx.beginPath();
    ctx.arc(x - 8, t.y - 50, 14, 0, Math.PI * 2);
    ctx.arc(x + 10, t.y - 34, 10, 0, Math.PI * 2);
    ctx.fill();
    // Hit points read as notches on the trunk.
    if (t.hp < t.maxHp) {
      ctx.fillStyle = '#f4f1e6';
      for (let i = 0; i < t.maxHp - t.hp; i += 1) {
        ctx.fillRect(x - 8 + i * 7, t.y - 18, 4, 8);
      }
    }
  }

  function drawRock(r, now) {
    if (r.gone) return;
    const shake = r.shake > 0 ? Math.sin(now * 40) * 2 * r.shake : 0;
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(r.x - 20 + shake, r.y + 8);
    ctx.lineTo(r.x - 12 + shake, r.y - 16);
    ctx.lineTo(r.x + 8 + shake, r.y - 20);
    ctx.lineTo(r.x + 20 + shake, r.y + 2);
    ctx.lineTo(r.x + 10 + shake, r.y + 12);
    ctx.lineTo(r.x - 12 + shake, r.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(r.x - 14 + shake, r.y + 4);
    ctx.lineTo(r.x - 8 + shake, r.y - 12);
    ctx.lineTo(r.x + 8 + shake, r.y - 14);
    ctx.lineTo(r.x + 14 + shake, r.y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(b) {
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 6, 17, 0, Math.PI * 2);
    ctx.arc(b.x - 12, b.y + 2, 12, 0, Math.PI * 2);
    ctx.arc(b.x + 12, b.y + 2, 12, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < b.berries; i += 1) {
      const a = -0.6 + i * 0.7;
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 11, b.y - 6 + Math.sin(a) * 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCampfire(f, now) {
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 22, f.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.x - 12, f.y + 4);
    ctx.lineTo(f.x + 12, f.y - 4);
    ctx.moveTo(f.x + 12, f.y + 4);
    ctx.lineTo(f.x - 12, f.y - 4);
    ctx.stroke();
    // Flames, flickering with the clock.
    const fl = 1 + Math.sin(now * 9) * 0.12 + Math.sin(now * 23) * 0.08;
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(f.x - 13, f.y + 2);
    ctx.quadraticCurveTo(f.x - 8, f.y - 26 * fl, f.x, f.y - 34 * fl);
    ctx.quadraticCurveTo(f.x + 8, f.y - 26 * fl, f.x + 13, f.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(f.x - 9, f.y + 2);
    ctx.quadraticCurveTo(f.x - 5, f.y - 18 * fl, f.x, f.y - 24 * fl);
    ctx.quadraticCurveTo(f.x + 5, f.y - 18 * fl, f.x + 9, f.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y - 4, 4.5, 8 * fl, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSpike(s) {
    ctx.fillStyle = PALETTE.spike;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 10 - 4, s.y + 8);
      ctx.lineTo(s.x + i * 10, s.y - 12);
      ctx.lineTo(s.x + i * 10 + 4, s.y + 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWolf(w, now) {
    const flash = w.flash > 0;
    const body = flash ? '#e8e8f0' : PALETTE.wolf;
    const dark = flash ? '#ffffff' : PALETTE.wolfDark;
    // Tail, body, head, ears — one dark shape the eye reads at a glance.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(w.x - 14, w.y + 2, 10, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x + 16, w.y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(w.x + 10, w.y - 10);
    ctx.lineTo(w.x + 13, w.y - 19);
    ctx.lineTo(w.x + 17, w.y - 10);
    ctx.closePath();
    ctx.fill();
    // Snout and legs.
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(w.x + 24, w.y - 1, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const run = Math.sin(now * 14 + w.x) * 3;
    ctx.fillStyle = dark;
    ctx.fillRect(w.x - 12, w.y + 8 + run * 0.3, 4, 8);
    ctx.fillRect(w.x + 8, w.y + 8 - run * 0.3, 4, 8);
    // Eyes: two red dots, the threat's tell at night.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(w.x + 18, w.y - 6, 2.2, 0, Math.PI * 2);
    ctx.arc(w.x + 13, w.y - 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Hit points as small pips above.
    if (w.hp < WOLF.hp) {
      ctx.fillStyle = PALETTE.wolfEye;
      for (let i = 0; i < w.hp; i += 1) ctx.fillRect(w.x - 10 + i * 8, w.y - 28, 5, 5);
    }
  }

  function drawPlayer(p, now) {
    const bob = p.moving ? Math.sin(now * 12) * 2 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body and hood.
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob * 0.4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hood;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4 + bob * 0.4, 11, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 11, p.y - 4 + bob * 0.4);
    ctx.lineTo(p.x, p.y - 20 + bob * 0.4);
    ctx.lineTo(p.x + 11, p.y - 4 + bob * 0.4);
    ctx.closePath();
    ctx.fill();
    // Face, turned where the axe points.
    ctx.fillStyle = '#f4d7b0';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * 4, p.y - 2 + Math.sin(p.facing) * 3 + bob * 0.4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // The axe: it sweeps while swinging, rests on the shoulder otherwise.
    const swing = p.swing >= 0 ? p.swing : 0;
    const rest = p.facing + 0.9;
    const sweep = p.facing - 1.1 + swing * 2.4;
    const a = p.swing >= 0 ? sweep : rest;
    const hx = p.x + Math.cos(a) * 20;
    const hy = p.y + Math.sin(a) * 20 + bob * 0.4;
    ctx.strokeStyle = '#8a6f4d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c9c9cf';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.arc(hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, 4, 0, Math.PI * 2);
    ctx.fill();
    // The slash: in the swing's second half a white arc with a dark outline
    // marks where the axe passes, so a chop reads on light grass and at night.
    if (p.swing >= 0 && p.swing < 0.12) {
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(32, 24, 14, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob * 0.4, 42, p.facing - 1.2, p.facing - 0.3);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob * 0.4, 42, p.facing - 1.2, p.facing - 0.3);
      ctx.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 17, f.color, 'center', 700);
    }
    ctx.globalAlpha = 1;
  }

  function drawLighting(state, now) {
    const dark = darknessOf(state.time);
    if (dark <= 0) return;
    lctx.clearRect(0, 0, FIELD.width, FIELD.height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8, 12, 30, ${0.62 * dark})`;
    lctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Dusk warms the dark before night falls.
    const phase = phaseOf(state.time);
    if (phase === 'dusk') {
      lctx.fillStyle = 'rgba(232, 130, 58, 0.16)';
      lctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Punch holes of light: the survivor's lantern, the campfire, the pond's glint.
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r) => {
      const g = lctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };
    const p = state.player;
    hole(p.x, p.y, 115);
    if (state.campfire) {
      const flicker = 1 + Math.sin(now * 7) * 0.06;
      hole(state.campfire.x, state.campfire.y, 185 * flicker);
    }
    ctx.drawImage(light, 0, 0);
    // Stars once it is properly dark.
    if (dark > 0.6) {
      ctx.fillStyle = `rgba(255,255,255,${(dark - 0.6) * 1.6})`;
      for (let i = 0; i < 40; i += 1) {
        const x = hash01(i, 9) * FIELD.width;
        const y = hash01(i, 10) * 300;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = PALETTE.barBack;
    roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    if (frac > 0.01) {
      roundRect(x + 2, y + 2, Math.max(6, (w - 4) * frac), h - 4, (h - 4) / 2);
      ctx.fill();
    }
    text(label, x + 10, y + h / 2 + 0.5, 13, PALETTE.text, 'left', 700);
    text(value, x + w - 10, y + h / 2 + 0.5, 13, PALETTE.text, 'right', 700);
  }

  function drawHud(state) {
    const p = state.player;
    const phase = phaseOf(state.time);
    // Top panel.
    ctx.fillStyle = PALETTE.panel;
    roundRect(12, 10, FIELD.width - 24, 52, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Day and the time of day: a little sun/moon dial.
    const cx = 48;
    const cy = 36;
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, Math.PI, 0);
    ctx.stroke();
    const t = state.time / DAY.length;
    const a = Math.PI * (1 - t);
    const mx = cx + Math.cos(a) * 15;
    const my = cy - Math.sin(a) * 15;
    ctx.fillStyle = phase === 'night' ? '#e8e8f0' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
    text(`Day ${state.day}`, 74, 28, 17, PALETTE.text, 'left', 700);
    text(phase === 'day' ? 'Daylight — gather' : phase === 'dusk' ? 'Dusk — get to the fire' : `Night ${state.nightNumber || 1} — wolves out`, 74, 47, 13, PALETTE.muted, 'left', 600);
    // Health and hunger.
    bar(330, 19, 240, 16, p.health / 100, PALETTE.health, 'HEALTH', `${Math.ceil(p.health)}`);
    bar(330, 39, 240, 16, p.hunger / 100, PALETTE.hunger, 'HUNGER', `${Math.ceil(p.hunger)}`);
    // Score, right.
    text(`SCORE ${state.score}`, FIELD.width - 28, 28, 18, PALETTE.text, 'right', 700);
    text(`Wolves ${state.wolvesKilled}   Built ${state.built}`, FIELD.width - 28, 47, 13, PALETTE.muted, 'right', 600);

    // Inventory, bottom left: a slot per resource, count beside a drawn token.
    const inv = state.inventory;
    const slots = [
      { label: 'WOOD', n: inv.wood, draw: (x, y) => { ctx.fillStyle = '#8a6f4d'; ctx.fillRect(x, y - 3, 18, 7); ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x, y + 3, 18, 7); } },
      { label: 'STONE', n: inv.stone, draw: (x, y) => { ctx.fillStyle = PALETTE.rock; ctx.beginPath(); ctx.moveTo(x + 2, y + 7); ctx.lineTo(x + 7, y - 6); ctx.lineTo(x + 16, y + 7); ctx.closePath(); ctx.fill(); } },
      { label: 'BERRY', n: inv.berry, draw: (x, y) => { ctx.fillStyle = PALETTE.berry; ctx.beginPath(); ctx.arc(x + 9, y, 6, 0, Math.PI * 2); ctx.fill(); } },
      { label: 'MEAT', n: inv.meat, draw: (x, y) => { ctx.fillStyle = '#c96a4a'; ctx.beginPath(); ctx.ellipse(x + 9, y, 8, 5, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f4f1e6'; ctx.fillRect(x + 15, y - 2, 5, 3); } },
    ];
    ctx.fillStyle = PALETTE.panel;
    roundRect(12, FIELD.height - 52, 400, 40, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    slots.forEach((s, i) => {
      const x = 28 + i * 98;
      s.draw(x, FIELD.height - 32);
      text(`${s.label} ${s.n}`, x + 26, FIELD.height - 31, 14, PALETTE.text, 'left', 700);
    });
    // Controls hint, bottom right.
    text('WASD move · Click / Space chop & fight · E campfire · F spikes · Q eat', FIELD.width - 16, FIELD.height - 32, 13, PALETTE.muted, 'right', 600);
    // A hint line under the top panel while the game speaks.
    if (state.message) {
      text(state.message, FIELD.width / 2, 82, 15, '#ffe9a8', 'center', 600);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('EMBERWILD', FIELD.width / 2, 240, 84, '#ffd23e', 'center', 800);
    text('Gather by day. Survive the night.', FIELD.width / 2, 300, 24, PALETTE.text, 'center', 600);
    text('Chop wood, mine stone, pick berries — then build a campfire before dark.', FIELD.width / 2, 336, 17, PALETTE.muted, 'center', 600);
    text('Wolves hunt at night. Fire holds them off; your axe finishes the job.', FIELD.width / 2, 362, 17, PALETTE.muted, 'center', 600);
    text('WASD move · Click or Space to chop and fight · E campfire (3 wood + 2 stone)', FIELD.width / 2, 420, 16, PALETTE.text, 'center', 600);
    text('F spike trap (3 wood) · Q eat · P pause', FIELD.width / 2, 446, 16, PALETTE.text, 'center', 600);
    text('Press SPACE or click to start', FIELD.width / 2, 510, 22, '#ffd23e', 'center', 700);
    if (best > 0) text(`Best score: ${best}`, FIELD.width / 2, 548, 16, PALETTE.muted, 'center', 600);
  }

  function drawOver(state, best, won) {
    ctx.fillStyle = 'rgba(10, 8, 8, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (won) {
      text('YOU SURVIVED THREE NIGHTS', FIELD.width / 2, 250, 52, '#ffd23e', 'center', 800);
      text('Dawn breaks on day four. The wild is yours — for now.', FIELD.width / 2, 306, 20, PALETTE.text, 'center', 600);
    } else {
      text('THE WILD CLAIMS YOU', FIELD.width / 2, 250, 52, '#ff6a5e', 'center', 800);
      text('Your fire burns on without you.', FIELD.width / 2, 306, 20, PALETTE.text, 'center', 600);
    }
    text(`Days survived: ${state.day - 1}    Wolves defeated: ${state.wolvesKilled}    Gathered: ${state.gathered}`, FIELD.width / 2, 372, 18, PALETTE.text, 'center', 600);
    text(`Score: ${state.score}    Best: ${Math.max(best, state.score)}`, FIELD.width / 2, 406, 18, PALETTE.text, 'center', 700);
    text(won ? 'Press SPACE to keep playing' : 'Press SPACE to try again', FIELD.width / 2, 478, 20, '#ffd23e', 'center', 700);
  }

  function draw(state, screen, best, nowOverride) {
    // A fixed clock makes a staged scene byte-identical every time it is
    // rendered; the live game leaves it out and runs on wall-clock time.
    const now = nowOverride ?? performance.now() / 1000;
    frame();
    drawGround(state);
    // Depth order: everything that stands on the ground, lowest first.
    const items = [];
    for (const t of state.trees) items.push({ y: t.y, draw: () => drawTree(t, now) });
    for (const r of state.rocks) items.push({ y: r.y, draw: () => drawRock(r, now) });
    for (const b of state.bushes) items.push({ y: b.y, draw: () => drawBush(b) });
    for (const s of state.spikes) items.push({ y: s.y, draw: () => drawSpike(s) });
    if (state.campfire) items.push({ y: state.campfire.y, draw: () => drawCampfire(state.campfire, now) });
    for (const w of state.wolves) items.push({ y: w.y, draw: () => drawWolf(w, now) });
    items.push({ y: state.player.y, draw: () => drawPlayer(state.player, now) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();
    drawParticles(state);
    drawLighting(state, now);
    drawHud(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 48, PALETTE.text, 'center', 800);
      text('Press P or SPACE to carry on', FIELD.width / 2, FIELD.height / 2 + 40, 18, PALETTE.muted, 'center', 600);
    } else if (screen === SCREEN_OVER) drawOver(state, best, state.won);
    else if (screen === SCREEN_WIN) drawOver(state, best, true);
  }

  return { draw, resize };
}
