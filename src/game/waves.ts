import {
  DAY_WAVE_DURATION,
  ENEMY_STATS,
  NIGHT_SPAWN_MULTIPLIER,
  NIGHT_WAVE_DURATION,
  VARIANT_STATS,
  YARD_Z_BREACH,
  YARD_Z_FAR,
} from './config.ts';
import type { EnemyKind, EnemyVariant } from './types.ts';

/** 5 distinct yard approach lanes (wide back fence -> spread porch perimeter) */
export const LANE_FAR_X = [-5.8, -2.9, 0.0, 2.9, 5.8] as const;
export const LANE_NEAR_X = [-3.2, -1.6, 0.0, 1.6, 3.2] as const;
export const LANE_COUNT = LANE_FAR_X.length;

export interface WaveProfile {
  duration: number;
  spawnInterval: number;
  maxAlive: number;
  maxHeavy: number;
  packChance: number;
  packSize: number;
}

export interface ComputedEnemyStats {
  hp: number;
  speed: number;
  reward: number;
  flying: boolean;
  isHeavy: boolean;
}

export function getLaneX(laneIndex: number, z: number): number {
  const idx = Math.max(0, Math.min(LANE_COUNT - 1, laneIndex));
  const span = YARD_Z_BREACH - YARD_Z_FAR;
  const t = Math.max(0, Math.min(1, (z - YARD_Z_FAR) / Math.max(0.01, span)));
  return LANE_FAR_X[idx] + (LANE_NEAR_X[idx] - LANE_FAR_X[idx]) * t;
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

  // Bears & Bosses do NOT triple-multiply HP via variant!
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
  rng: () => number = Math.random
): { kind: EnemyKind; variant: EnemyVariant } {
  const d = dayIndex;
  const canSpawnHeavy = currentHeavy < maxHeavy;
  const r = rng();

  let kind: EnemyKind = 'zombie';
  if (d >= 4 && r < 0.14) {
    kind = 'spruce';
  } else if (isNight && canSpawnHeavy && r < 0.25) {
    kind = 'bear';
  } else if (r < 0.34) {
    kind = 'quadcopter';
  } else if (r < 0.44) {
    kind = 'bird';
  } else if (r < 0.58) {
    kind = 'fox';
  } else if (r < 0.69) {
    kind = 'hedgehog';
  } else {
    kind = 'zombie';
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
  // Note: 'bear' intentionally stays variant: 'normal' so HP stays 58 (no 3x bug!)

  return { kind, variant };
}
