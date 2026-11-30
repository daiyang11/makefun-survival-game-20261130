// Emberwild — input. Keyboard state (WASD and arrows, plus action keys) and
// the mouse aim, translated from screen pixels into world coordinates using
// the same camera math the renderer uses. Edge-triggered actions (swing,
// build, trap, eat, pause) are consumed once by main.js.
import { CONFIG } from './config.js';

export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    aimX: null, // world coordinates of the cursor, or null before it moves
    aimY: null,
    swingQueued: false,
    buildQueued: false,
    trapQueued: false,
    eatQueued: false,
    pauseQueued: false,
    startQueued: false,
    restartQueued: false,
  };

  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
  };

  function onKeyDown(event) {
    const field = keyMap[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
      return;
    }
    if (event.repeat) return;
    switch (event.code) {
      case 'Space':
        input.swingQueued = true;
        input.startQueued = true;
        event.preventDefault();
        break;
      case 'Enter':
        input.startQueued = true;
        break;
      case 'KeyE':
        input.buildQueued = true;
        break;
      case 'KeyF':
        input.trapQueued = true;
        break;
      case 'KeyQ':
        input.eatQueued = true;
        break;
      case 'KeyP':
        input.pauseQueued = true;
        break;
      case 'KeyR':
        input.restartQueued = true;
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    const field = keyMap[event.code];
    if (field) input[field] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CONFIG.viewWidth / rect.width;
    const scaleY = CONFIG.viewHeight / rect.height;
    input.mouseScreenX = (event.clientX - rect.left) * scaleX;
    input.mouseScreenY = (event.clientY - rect.top) * scaleY;
  }

  function onMouseDown(event) {
    if (event.button !== 0) return;
    input.swingQueued = true;
    input.startQueued = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  return input;
}

// Turn the cursor's screen position into world coordinates for aiming.
export function updateAim(input, player) {
  if (input.mouseScreenX === undefined) return;
  const camX = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.viewWidth, player.x - CONFIG.viewWidth / 2));
  const camY = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.viewHeight, player.y - CONFIG.viewHeight / 2));
  input.aimX = input.mouseScreenX + camX;
  input.aimY = input.mouseScreenY + camY;
}
