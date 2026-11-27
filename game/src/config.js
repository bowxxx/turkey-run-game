// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The run is 2400 metres through three stages: the farmyard, the
// barn and the kitchen. Reach the woods at the end and the turkey is free.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels of running for one metre of distance. */
export const PX_PER_METRE = 24;

export const PLAYER = {
  /** Where the turkey stands on screen (its left edge); the world scrolls past it. */
  x: 240,
  width: 66,
  height: 58,
  slideHeight: 30,
  jumpVelocity: 1060,
  gravity: 2500,
  /** Air jumps after leaving the ground: one double jump, so a mistimed first jump
   *  or a second obstacle right behind the first is still survivable. */
  airJumps: 1,
  dashSpeed: 300,
  dashTime: 0.35,
  dashCooldown: 1.4,
  invulnerable: 1.6,
  hideTime: 2.0,
};

export const LIVES = 3;

/** The run in three stages, each 800 metres; the last metre is the woods. */
export const STAGES = [
  { name: 'The Farmyard', length: 800, speed: 380, spawn: 1.25 },
  { name: 'The Barn', length: 800, speed: 470, spawn: 0.95 },
  { name: 'The Kitchen', length: 800, speed: 560, spawn: 0.8 },
];
export const TOTAL_DISTANCE = 2400;

/** The farmer behind the turkey, in metres. He closes in over time; hits and slow
 *  moments let him gain, corn and hiding push him back. At zero he catches the turkey. */
export const FARMER = {
  startGap: 55,
  closePerSecond: 1.15,
  closePerStage: 0.45,
  hitGain: 9,
  stumbleGain: 14,
  cornPush: 1.6,
  featherPush: 7,
  piePush: 3,
  hidePush: 22,
  /** The gap the farmer never closes past while the turkey keeps running clean. */
  safeGap: 26,
};

export const OBSTACLE = {
  fence: { width: 26, height: 58, score: 5 },
  bale: { width: 58, height: 48, score: 5 },
  beam: { width: 70, height: 34, top: true, score: 5 },
  pumpkin: { width: 46, height: 46, roll: 130, score: 8 },
  knife: { width: 34, height: 78, telegraph: 0.7, score: 10 },
  oven: { width: 64, height: 92, score: 12 },
  haystack: { width: 84, height: 62, score: 0 },
};

export const PICKUP = {
  corn: { size: 26, points: 10 },
  feather: { size: 30, points: 50 },
  pie: { size: 30, points: 25 },
};

/** How many moving things can exist at once; the pools are allocated once, at boot. */
export const POOL_SIZE = 48;

export const PALETTE = {
  backdrop: '#241608',
  // Farmyard: warm autumn morning.
  yardSkyTop: '#f7b267',
  yardSkyBottom: '#f4845f',
  yardSun: '#ffd97a',
  yardHills: '#c98a4b',
  yardHillsFar: '#d9a05b',
  yardGround: '#8a5a2b',
  yardGrass: '#a9713a',
  // Barn: dim wooden interior.
  barnWall: '#6b4226',
  barnWallDark: '#54331d',
  barnBeam: '#4a2c14',
  barnGround: '#7a4e28',
  barnHay: '#e0aa4e',
  // Kitchen: cream tiles and warm lamplight.
  kitchenWall: '#f3e3c2',
  kitchenTile: '#e8cfa3',
  kitchenFloor: '#b98a5a',
  kitchenOven: '#5b6068',
  kitchenOvenHot: '#c94f32',
  // Shared.
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c94f32'],
  turkeyHead: '#e8e0d0',
  turkeyWattle: '#e5534b',
  turkeyBeak: '#f2a541',
  farmerShirt: '#4a6fa5',
  farmerOveralls: '#3a5a8a',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9c27a',
  farmerBeard: '#8a6a4a',
  knifeBlade: '#d7dce4',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornLeaf: '#7a9a3a',
  featherGold: '#ffd94a',
  pie: '#d98a4b',
  pumpkin: '#e8722a',
  flame: ['#ffdd55', '#ff9a2a', '#ff5a1e'],
  hay: '#e0aa4e',
  fenceWood: '#7a4e28',
  panel: '#2b1a0c',
  panelEdge: '#e8a33c',
  text: '#fff3dd',
  muted: '#d9b98a',
  danger: '#ff5a3c',
  good: '#8fd14f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';
