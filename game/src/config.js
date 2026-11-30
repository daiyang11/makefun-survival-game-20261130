// Emberwild: every tuning number and colour in one place. The world is a fixed
// 1280x720 clearing; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: bright day, short dusk, then night. Times are seconds into the day. */
export const DAY = { length: 90, duskStart: 50, nightStart: 60, nightsToWin: 3 };

export const PLAYER = {
  radius: 16,
  speed: 215,
  axeRange: 72,
  axeCooldown: 0.38,
  axeArc: 1.9,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second. */
  hungerDrain: 0.55,
  /** Health regained per second in daylight while well fed. */
  dayRegen: 0.25,
  /** Health lost per second while starving. */
  starveDrain: 0.7,
};

export const TREE = { radius: 20, hits: 3, wood: 2, count: 8, regrowAfter: 50 };
export const ROCK = { radius: 18, hits: 3, stone: 2, count: 5, regrowAfter: 70 };
export const BUSH = { radius: 16, berries: 3, berryRegrow: 18, count: 6 };

export const FOOD = { berryHunger: 22, meatHunger: 35, meatHeal: 8 };

export const CAMPFIRE = { wood: 3, stone: 2, lightRadius: 185, wolfKeepOut: 95 };
export const SPIKE = { wood: 3, damage: 2, max: 4 };

export const WOLF = {
  radius: 15,
  speed: 138,
  hp: 3,
  biteDamage: 9,
  biteCooldown: 0.9,
  /** Wolves per night: night 1 brings 2, then one more each night, capped. */
  perNight: (night) => Math.min(1 + night, 4),
  /** A wolf will not step closer than this to a lit campfire. */
  fireFear: 95,
};

export const SCORE = { resource: 1, wolf: 15, dawn: 25 };

export const PALETTE = {
  grass: '#5d8a4a',
  grassDark: '#527a41',
  grassLight: '#6b9a55',
  dirt: '#8a6f4d',
  dirtDark: '#755f42',
  pond: '#4d7ea8',
  pondDark: '#3f6d94',
  treeTrunk: '#6b4a2f',
  treeTop: '#2f6b2e',
  treeTopLight: '#3f8540',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2e7d32',
  berry: '#e5484d',
  player: '#e8b64c',
  playerDark: '#b98a2e',
  hood: '#c94f32',
  wolf: '#4a4a55',
  wolfDark: '#33333d',
  wolfEye: '#ff5a4d',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireEdge: '#e5484d',
  spike: '#9a7b4f',
  night: '#0b1026',
  dusk: '#e8823a',
  panel: 'rgba(20, 26, 20, 0.72)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4f1e6',
  muted: '#c9c4ae',
  health: '#e5484d',
  hunger: '#f2a541',
  barBack: 'rgba(0, 0, 0, 0.45)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';
