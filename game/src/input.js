// Emberwild's input: keyboard and mouse, read once a frame. Movement keys are
// held; action keys fire once per press. The mouse aims the axe: a click swings
// toward the point clicked, in world coordinates.

import { FIELD } from './config.js';

export const ACTION_SWING = 1;
export const ACTION_BUILD_FIRE = 2;
export const ACTION_BUILD_SPIKE = 4;
export const ACTION_EAT = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_PAUSE = 32;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let aim = null;

  /** The field's scale and offset inside the canvas, as the renderer draws it. */
  function transform() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    return { scale, ox: (rect.width - FIELD.width * scale) / 2, oy: (rect.height - FIELD.height * scale) / 2, rect };
  }

  function toWorld(clientX, clientY) {
    const t = transform();
    return {
      x: (clientX - t.rect.left - t.ox) / t.scale,
      y: (clientY - t.rect.top - t.oy) / t.scale,
    };
  }

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space') queued |= ACTION_SWING | ACTION_CONFIRM;
    else if (event.code === 'KeyE') queued |= ACTION_BUILD_FIRE;
    else if (event.code === 'KeyF') queued |= ACTION_BUILD_SPIKE;
    else if (event.code === 'KeyQ') queued |= ACTION_EAT;
    else if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerDown(event) {
    aim = toWorld(event.clientX, event.clientY);
    queued |= ACTION_SWING | ACTION_CONFIRM;
  }

  function onPointerMove(event) {
    aim = toWorld(event.clientX, event.clientY);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const d = MOVE_KEYS[code];
      if (d) {
        x += d[0];
        y += d[1];
      }
    }
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  function takeAim() {
    const a = aim;
    aim = null;
    return a;
  }

  return { direction, takeActions, takeAim };
}
