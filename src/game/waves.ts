import {
  DAY_WAVE_DURATION,
  ENEMY_STATS,
  NIGHT_SPAWN_MULTIPLIER,
  NIGHT_WAVE_DURATION,
  VARIANT_STATS,
  YARD_Z_BREACH,
  YARD_Z_FAR,
  YARD_Z_FENCE,
} from './config.ts';
import type { EnemyKind, EnemyVariant } from './types.ts';

/**
 * 5 obstacle-free yard approach lanes:
 *   FAR (at breakable back fence z = -27.5, clear of shed at x = 5.8..9.0)
 *   MID (just before house corner z = -13.6 and awning posts z = -10.2)
 *   NEAR (between house wall x = -4.02 and awning inner posts x = +3.55)
 */
export const LANE_FAR_X = [-4.8, -2.4, 0.0, 2.4, 4.6] as const;
export const LANE_MID_X = [-2.85, -1.45, 0.0, 1.35, 2.65] as const;
export const LANE_NEAR_X = [-2.75, -1.4, 0.0, 1.3, 2.55] as const;
export const LANE_COUNT = LANE_FAR_X.length;

export interface WaveProfile {
  duration: number;
  spawnInterval: number;
  maxAlive: number;
  maxHeavy: number;
  packChance: number;
  packSize: number;
  flyingBudget: number;
}

export interface ComputedEnemyStats {
  hp: number;
  speed: number;
  reward: number;
  flying: boolean;
  isHeavy: boolean;
}

export function getFlyingBudget(dayIndex: number, isNight: boolean): number {
  const d = Math.max(0, Math.min(6, dayIndex));
  return isNight ? 3 + d : 2 + d; // Day 1: 2 day / 3 night -> Day 7: 8 day / 9 night
}

export function getLaneX(laneIndex: number, z: number): number {
  const idx = Math.max(0, Math.min(LANE_COUNT - 1, laneIndex));
  const zMid = -13.6;
  if (z <= zMid) {
    const t = Math.max(0, Math.min(1, (z - YARD_Z_FAR) / Math.max(0.01, zMid - YARD_Z_FAR)));
    return LANE_FAR_X[idx] + (LANE_MID_X[idx] - LANE_FAR_X[idx]) * t;
  }
  const t = Math.max(0, Math.min(1, (z - zMid) / Math.max(0.01, YARD_Z_BREACH - zMid)));
  return LANE_MID_X[idx] + (LANE_NEAR_X[idx] - LANE_MID_X[idx]) * t;
}

/** Hard clearance against house wall, house corner, awning posts, and backyard shed */
export function clampGroundPosition(x: number, z: number, halfWidth: number): number {
  let minX = -6.8 + halfWidth;
  let maxX = 6.8 - halfWidth;

  // Back fence corridor opening (just behind fence panels)
  if (z < YARD_Z_FENCE + 0.5) {
    minX = -5.85 + halfWidth;
    maxX = 5.65 - halfWidth;
  }
  // Right backyard tool shed (z in [-23.4, -19.6], x >= 5.8)
  if (z >= -23.4 && z <= -19.6) {
    maxX = Math.min(maxX, 5.45 - halfWidth);
  }
  // Left house wall + corner (wall face at x = -4.02, ends at z = -12.4)
  if (z > -13.3) {
    minX = Math.max(minX, -3.72 + halfWidth);
  }
  // Right awning inner support posts (at x = +3.55, z from -9.2 to -1.4)
  if (z > -10.2) {
    maxX = Math.min(maxX, 3.22 - halfWidth);
  }

  return Math.max(minX, Math.min(maxX, x));
}

export function pickLeastCrowdedLane(
  activeLaneCounts: number[],
  exclude: number[] = [],
  rng: () => number = Math.random
): number {
  let minCount = Infinity;
  const candidates: number[] = [];
  for (let i = 0; i < LANE_COUNT; i++) {
    if (exclude.includes(i)) continue;
    const c = activeLaneCounts[i] ?? 0;
    if (c < minCount) {
      minCount = c;
      candidates.length = 0;
      candidates.push(i);
    } else if (c === minCount) {
      candidates.push(i);
    }
  }
  if (candidates.length === 0) {
    return Math.floor(rng() * LANE_COUNT);
  }
  return candidates[Math.floor(rng() * candidates.length)];
}

export function getWaveProfile(dayIndex: number, isNight: boolean): WaveProfile {
  const d = Math.max(0, Math.min(6, dayIndex));
  const isBossNight = d === 6 && isNight;

  const baseDayInterval = Math.max(3.05, 5.25 - d * 0.35);
  const spawnInterval = isBossNight
    ? 4.1
    : isNight
      ? baseDayInterval / NIGHT_SPAWN_MULTIPLIER
      : baseDayInterval;

  const maxAlive = isBossNight
    ? 6
    : isNight
      ? Math.min(9, 5 + Math.floor(d * 0.7))
      : Math.min(7, 3 + Math.floor(d * 0.65));

  const maxHeavy = isBossNight
    ? 2
    : isNight
      ? Math.min(3, d >= 4 ? 2 : 1)
      : Math.min(2, d >= 4 ? 2 : 1);

  return {
    duration: isNight ? NIGHT_WAVE_DURATION : DAY_WAVE_DURATION,
    spawnInterval,
    maxAlive,
    maxHeavy,
    packChance: isBossNight ? 0.08 : isNight ? Math.min(0.28, 0.06 + d * 0.035) : Math.min(0.18, 0.04 + d * 0.02),
    packSize: 2,
    flyingBudget: getFlyingBudget(d, isNight),
  };
}

export function computeEnemyStats(
  kind: EnemyKind,
  variant: EnemyVariant,
  snowmanSegs = 1
): ComputedEnemyStats {
  const stats = ENEMY_STATS[kind];
  const vStats = VARIANT_STATS[variant];
  const isSite = kind === 'snowman' && snowmanSegs < 3;

  if (kind === 'bear') {
    return {
      hp: stats.hp,
      speed: stats.speed,
      reward: stats.reward,
      flying: false,
      isHeavy: true,
    };
  }

  if (kind === 'boss_tree') {
    return {
      hp: stats.hp,
      speed: stats.speed,
      reward: stats.reward,
      flying: false,
      isHeavy: true,
    };
  }

  if (kind === 'snowman') {
    return {
      hp: isSite ? 15 * snowmanSegs : stats.hp,
      speed: stats.speed,
      reward: isSite ? 10 * Math.max(1, snowmanSegs) : stats.reward,
      flying: false,
      isHeavy: false,
    };
  }

  if (kind === 'spruce') {
    const isLarge = variant === 'large';
    return {
      hp: isLarge ? 65 : stats.hp,
      speed: isLarge ? stats.speed * 0.85 : stats.speed,
      reward: isLarge ? Math.round(stats.reward * 1.35) : stats.reward,
      flying: false,
      isHeavy: isLarge,
    };
  }

  const hp = Math.round(stats.hp * vStats.hpMult);
  const speed = stats.speed * vStats.speedMult;
  const reward = Math.round(stats.reward * vStats.rewardMult);
  const isHeavy = variant === 'large';

  return { hp, speed, reward, flying: stats.flying, isHeavy };
}

export function pickWaveSpawnSpec(
  dayIndex: number,
  isNight: boolean,
  currentHeavy: number,
  maxHeavy: number,
  rng: () => number = Math.random,
  flyingLeft = 99,
  preferFlying = false
): { kind: EnemyKind; variant: EnemyVariant } {
  const d = dayIndex;
  const canSpawnHeavy = currentHeavy < maxHeavy;

  // Early morning aerial opener so flying targets soar over the intact fence first!
  if (preferFlying && flyingLeft > 0) {
    return { kind: rng() < 0.5 ? 'bird' : 'quadcopter', variant: 'normal' };
  }

  const r = rng();
  const flyingChance = flyingLeft > 0 ? Math.min(0.32, 0.14 + d * 0.03) : 0;

  let kind: EnemyKind = 'zombie';
  if (r < flyingChance) {
    kind = rng() < 0.5 ? 'bird' : 'quadcopter';
  } else {
    const g = rng();
    if (d >= 4 && g < 0.18) {
      kind = 'spruce';
    } else if (isNight && canSpawnHeavy && g < 0.34) {
      kind = 'bear';
    } else if (g < 0.50) {
      kind = 'fox';
    } else if (g < 0.64) {
      kind = 'hedgehog';
    } else {
      kind = 'zombie';
    }
  }

  let variant: EnemyVariant = 'normal';
  const vr = rng();
  if (kind === 'zombie') {
    if (vr < (isNight ? 0.26 : 0.18)) variant = 'fast';
    else if (canSpawnHeavy && vr < (isNight ? 0.42 : 0.3)) variant = 'large';
  } else if (kind === 'fox' && vr < 0.25) {
    variant = 'fast';
  } else if (kind === 'spruce' && canSpawnHeavy && vr < 0.35) {
    variant = 'large';
  }

  return { kind, variant };
}
