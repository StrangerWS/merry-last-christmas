export const CAMERA_POS = { x: 0, y: 2.5, z: 0.35 };
export const CAMERA_LOOK_AT = { x: 0, y: 1.05, z: -15.5 };
export const CAMERA_FOV = 58;

export const YARD_X_MIN = -7.2;
export const YARD_X_MAX = 7.2;
export const YARD_Z_FENCE = -27.5;
export const YARD_Z_FAR = -29.2;
export const YARD_Z_BREACH = -1.9;
export const BASE_FENCE_SECTION_HP = 56;
export const NIGHT_TRANSITION_DURATION = 5.0; // smooth dusk -> IR filter click-in

export const BASE_MAGAZINE_SIZE = 180;
export const RELOAD_DURATION = 2.5; // seconds
export const BASE_FIRE_RATE = 19.0; // bullets/sec
export const OVERHEAT_BULLETS = 150; // 150 continuous shots => overheat
export const OVERHEAT_SHOW_THRESHOLD = 0.70; // show bar at 70%
export const OVERHEAT_COOL_RATE = 0.22; // full cool in ~4.5s when not firing
export const OVERHEAT_LOCKOUT_COOL_RATE = 0.20; // slightly slower when locked out

export const BASE_MAX_HP = 3;
export const KNOCKBACK_DISTANCE = 10.5;
export const POST_HIT_SPAWN_PAUSE_MIN = 5.0; // hidden from UI
export const POST_HIT_SPAWN_PAUSE_MAX = 7.0; // hidden from UI

export const TOTAL_DAYS = 7; // Day index 0..6 (Day 5 => idx 4, Day 7 => idx 6)
export const DAY_WAVE_DURATION = 30; // seconds of daytime defense
export const NIGHT_WAVE_DURATION = 36; // seconds of night defense
export const NIGHT_SPAWN_MULTIPLIER = 1.65; // calibrated for 5-lane intense yet fair nights

export const HEAVY_RIFLE_SHOTS_PER_SHIFT = 10;
export const HEAVY_RIFLE_BOSS_DAMAGE = 95;
export const JAMMER_SLOW_DURATION = 10.0;
export const JAMMER_SLOW_FACTOR = 0.25;
export const SNOWFALL_SPEED_FACTOR = 0.5;

export const IS_RU_LOCALE = /^ru/i.test(
  typeof navigator !== 'undefined' ? navigator.language || 'ru' : 'ru'
);

export function formatGameDate(dayIndex: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DAYS - 1, dayIndex));
  const startDay = IS_RU_LOCALE ? 25 : 18;
  const dd = String(startDay + clamped).padStart(2, '0');
  return `2026-12-${dd}`;
}

export const ENEMY_STATS = {
  zombie: { hp: 25, speed: 1.25, reward: 15, flying: false, height: 1.9, width: 0.9 },
  fox: { hp: 14, speed: 2.15, reward: 10, flying: false, height: 0.8, width: 0.85 },
  hedgehog: { hp: 11, speed: 1.65, reward: 10, flying: false, height: 0.55, width: 0.7 },
  bird: { hp: 9, speed: 2.35, reward: 10, flying: true, height: 0.65, width: 1.1 },
  quadcopter: { hp: 18, speed: 1.95, reward: 15, flying: true, height: 0.65, width: 1.15 },
  snowman: { hp: 42, speed: 1.05, reward: 20, flying: false, height: 2.25, width: 1.05 },
  bear: { hp: 55, speed: 1.05, reward: 10, flying: false, height: 1.65, width: 1.3 },
  spruce: { hp: 40, speed: 1.0, reward: 18, flying: false, height: 2.85, width: 1.45 },
  boss_tree: { hp: 425, speed: 0.43, reward: 150, flying: false, height: 5.4, width: 3.0 },
} as const;

export const VARIANT_STATS = {
  normal: { hpMult: 1.0, speedMult: 1.0, rewardMult: 1.0, scale: 1.0 },
  fast: { hpMult: 0.6, speedMult: 3.0, rewardMult: 1.25, scale: 0.86 }, // zombies: 25*0.6 = 15hp, 3x speed
  large: { hpMult: 3.0, speedMult: 0.68, rewardMult: 1.5, scale: 1.38 }, // zombies: 25*3 = 75hp
} as const;

export const PS1_RENDER_HEIGHT = 420; // crisp faceted 3D PS1 silhouettes with retro CRT charm
