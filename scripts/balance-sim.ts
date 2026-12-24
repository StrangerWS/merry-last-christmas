/**
 * 3-Archetype Monte Carlo Balance Simulator for Merry Last Christmas (CAM 07)
 * Imports the EXACT shared config.ts, waves.ts, and upgrades.ts used by GameEngine.ts!
 *
 * Run: npm.cmd run sim:balance
 */
import {
  BASE_FENCE_SECTION_HP,
  BASE_FIRE_RATE,
  BASE_MAGAZINE_SIZE,
  BASE_MAX_HP,
  ENEMY_STATS,
  HEAVY_RIFLE_BOSS_DAMAGE,
  HEAVY_RIFLE_SHOTS_PER_SHIFT,
  JAMMER_SLOW_DURATION,
  JAMMER_SLOW_FACTOR,
  KNOCKBACK_DISTANCE,
  OVERHEAT_BULLETS,
  OVERHEAT_COOL_RATE,
  OVERHEAT_LOCKOUT_COOL_RATE,
  POST_HIT_SPAWN_PAUSE_MAX,
  POST_HIT_SPAWN_PAUSE_MIN,
  RELOAD_DURATION,
  SNOWFALL_SPEED_FACTOR,
  TOTAL_DAYS,
  YARD_Z_BREACH,
  YARD_Z_FAR,
  YARD_Z_FENCE,
} from '../src/game/config.ts';
import {
  computeEnemyStats,
  getWaveProfile,
  LANE_COUNT,
  pickLeastCrowdedLane,
  pickWaveSpawnSpec,
} from '../src/game/waves.ts';
import {
  applyUpgradeEffect,
  createDefaultModifiers,
  pickRandomUpgrades,
} from '../src/game/upgrades.ts';
import type { EnemyKind, EnemyVariant, UpgradeDef, UpgradeId } from '../src/game/types.ts';

type Archetype = 'optimizer' | 'casual' | 'random';

interface SimEnemy {
  id: number;
  kind: EnemyKind;
  variant: EnemyVariant;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  reward: number;
  flying: boolean;
  isHeavy: boolean;
  isSnowmanSite: boolean;
  snowmanSegs: number;
  snowmanActive: boolean;
  lane: number;
  z: number;
  stun: number;
  burn: number;
  burnTick: number;
  trapChecked: boolean;
  aaTargeted: boolean;
  dead: boolean;
}

interface SimStats {
  runs: number;
  wins: number;
  deathsByDay: number[];
  totalCoinsEarned: number;
  totalCoinsRemaining: number;
  totalUpgradesBought: number;
  sTierBought: number;
  reachedShopCount: number;
  reachedBossCount: number;
  totalOverheats: number;
  totalHpLost: number;
}

// Fast deterministic PRNG (Mulberry32)
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface PersonaParams {
  accuracyLocked: number;
  accuracyUnlocked: number;
  lockChance: number;
  targetSwitchDelay: number; // reaction delay between kills (sec)
  heatPauseThreshold: number; // pauses burst at this heat (1.01 = never stops -> overheats!)
  heatResumeThreshold: number;
  usesHeavy: number; // probability of smartly using Heavy Rifle
  usesJammer: number; // probability of using EMP Jammer
  usesThermalPurge: number;
  shootsSnowmen: number; // probability of prioritizing night snowmen
  proactiveReloadBelow: number;
  skipsToHealAtHp: number;
}

const PERSONAS: Record<Archetype, PersonaParams> = {
  optimizer: {
    accuracyLocked: 0.96,
    accuracyUnlocked: 0.74,
    lockChance: 0.94,
    targetSwitchDelay: 0.22,
    heatPauseThreshold: 0.84,
    heatResumeThreshold: 0.34,
    usesHeavy: 0.95,
    usesJammer: 0.95,
    usesThermalPurge: 0.95,
    shootsSnowmen: 0.9,
    proactiveReloadBelow: 0.14,
    skipsToHealAtHp: 1,
  },
  casual: {
    accuracyLocked: 0.92,
    accuracyUnlocked: 0.64,
    lockChance: 0.76,
    targetSwitchDelay: 0.34,
    heatPauseThreshold: 0.94,
    heatResumeThreshold: 0.42,
    usesHeavy: 0.72,
    usesJammer: 0.72,
    usesThermalPurge: 0.55,
    shootsSnowmen: 0.6,
    proactiveReloadBelow: 0.0,
    skipsToHealAtHp: 1,
  },
  random: {
    accuracyLocked: 0.75,
    accuracyUnlocked: 0.38,
    lockChance: 0.22,
    targetSwitchDelay: 0.9,
    heatPauseThreshold: 1.05, // sprays blindly straight into overheat!
    heatResumeThreshold: 0.2,
    usesHeavy: 0.15,
    usesJammer: 0.15,
    usesThermalPurge: 0.05,
    shootsSnowmen: 0.1,
    proactiveReloadBelow: 0.0,
    skipsToHealAtHp: 0,
  },
};

const OPTIMIZER_PRIORITY: Partial<Record<UpgradeId, number>> = {
  coin_magnet: 100,
  double_barrel: 98,
  heavy_rifle: 96,
  cryo_cooling: 94,
  aa_turret: 92,
  ap_rounds: 90,
  shrapnel_turret: 88,
  tesla_garland: 86,
  fast_bolt: 82,
  jammer: 80,
  tripwires: 78,
  laser_sight: 76,
  ir_amplifier: 72,
  flamer_nozzle: 70,
  drum_mag: 66,
  shock_mesh: 64,
  floodlight: 62,
  welded_armor: 60,
  explosive_ammo: 58,
  thermal_purge: 56,
  deicer: 54,
  bear_traps: 50,
  steel_fence: 46,
  servo_overdrive: 42,
  snowfall: 40,
  flare_pods: 38,
  black_ice: 30,
  cheap_surplus: 28,
  animal_bait: 22,
  rusty_mag: 15,
};

function chooseShopAction(
  archetype: Archetype,
  coins: number,
  hp: number,
  maxHp: number,
  choices: UpgradeDef[],
  rng: () => number
): UpgradeId | 'skip' {
  const affordable = choices.filter((c) => coins >= c.price);
  if (affordable.length === 0) return 'skip';

  if (archetype === 'optimizer') {
    if (hp === 1 && !affordable.some((a) => a.id === 'welded_armor')) {
      const hasS = affordable.some((a) => a.tier === 'S');
      if (!hasS) return 'skip';
    }
    affordable.sort((a, b) => (OPTIMIZER_PRIORITY[b.id] ?? 10) - (OPTIMIZER_PRIORITY[a.id] ?? 10));
    return affordable[0].id;
  }

  if (archetype === 'casual') {
    if (hp === 1 && rng() < 0.55) return 'skip';
    if (hp < maxHp && rng() < 0.15) return 'skip';
    // Picks randomly among affordable upgrades (slightly favoring non-C)
    const solid = affordable.filter((c) => c.tier !== 'C');
    const pool = solid.length > 0 && rng() < 0.7 ? solid : affordable;
    return pool[Math.floor(rng() * pool.length)].id;
  }

  // Random/slacker: 40% random skip even when able to buy, otherwise random affordable
  if (rng() < 0.4) return 'skip';
  return affordable[Math.floor(rng() * affordable.length)].id;
}

function simulateCampaign(archetype: Archetype, seed: number) {
  const rng = makeRng(seed);
  const p = PERSONAS[archetype];

  let hp = BASE_MAX_HP;
  const maxHp = BASE_MAX_HP;
  let coins = 0;
  let coinsEarned = 0;
  let upgradesBought = 0;
  let sTierBought = 0;
  let reachedShop = false;
  let reachedBoss = false;
  let overheats = 0;
  let hpLost = 0;

  const owned = new Set<UpgradeId>();
  const mods = createDefaultModifiers();
  let nextId = 1;
  let enemies: SimEnemy[] = [];
  let aaCounter = 0;

  const getMaxAmmo = (dbl: boolean) =>
    Math.round((BASE_MAGAZINE_SIZE + mods.magBonus) * mods.magMult * (dbl ? 2 : 1));

  const spawn = (kind: EnemyKind, variant: EnemyVariant, zOverride?: number, segs = 1) => {
    const c = computeEnemyStats(kind, variant, segs);
    const laneCounts = new Array(LANE_COUNT).fill(0);
    for (const e of enemies) {
      if (!e.dead && !e.isSnowmanSite && e.kind !== 'boss_tree') laneCounts[e.lane]++;
    }
    const lane = kind === 'boss_tree' ? 2 : pickLeastCrowdedLane(laneCounts, [], rng);
    const isSite = kind === 'snowman' && segs < 3;
    aaCounter = (aaCounter + 1) % 3;
    const ent: SimEnemy = {
      id: nextId++,
      kind,
      variant,
      hp: c.hp,
      maxHp: c.hp,
      baseSpeed: c.speed,
      reward: c.reward,
      flying: c.flying,
      isHeavy: c.isHeavy,
      isSnowmanSite: isSite,
      snowmanSegs: kind === 'snowman' ? segs : 0,
      snowmanActive: kind === 'snowman' && !isSite,
      lane,
      z: zOverride ?? YARD_Z_FAR + rng() * 2.5,
      stun: 0,
      burn: 0,
      burnTick: 0,
      trapChecked: false,
      aaTargeted: c.flying && mods.aaTurret && aaCounter !== 0,
      dead: false,
    };
    enemies.push(ent);
    return ent;
  };

  const dt = 0.05;

  for (let day = 0; day < TOTAL_DAYS; day++) {
    for (const phase of ['day', 'night'] as const) {
      const isNight = phase === 'night';
      const isBossNight = day === TOTAL_DAYS - 1 && isNight;
      const wave = getWaveProfile(day, isNight);

      let waveTimer = wave.duration;
      let spawnTimer = isNight ? 0.45 : 0.65;
      let spawnPause = 0;

      let dblActive = mods.doubleBarrel;
      let ammo = getMaxAmmo(dblActive);
      let reloading = false;
      let reloadTimer = 0;
      let heat = 0;
      let overheated = false;
      let coolingPause = false;
      let fireCooldown = 0;
      let switchCooldown = 0;
      let lockedId: number | null = null;
      let heavyAmmo = mods.heavyRifle ? HEAVY_RIFLE_SHOTS_PER_SHIFT : 0;
      let jammerReady = mods.jammer;
      let jammerTimer = 0;
      let tripwires = mods.tripwires ? 3 : 0;
      let traps = mods.bearTraps;
      let aaCooldown = 0;
      let teslaTimer = 0;
      let shockTick = 0;
      let flyingSpawned = 0;
      let shiftSpawns = 0;
      const fenceHp = new Array(LANE_COUNT).fill(BASE_FENCE_SECTION_HP * (mods.fenceSlow ? 2.0 : 1.0));

      if (!isNight) {
        // Morning: restore fence panels & activate completed snowmen
        fenceHp.fill(BASE_FENCE_SECTION_HP * (mods.fenceSlow ? 2.0 : 1.0));
        for (const e of enemies) {
          if (e.kind === 'snowman' && !e.dead && e.snowmanSegs >= 3 && !e.snowmanActive) {
            e.snowmanActive = true;
            e.isSnowmanSite = false;
            e.hp = ENEMY_STATS.snowman.hp;
            e.maxHp = ENEMY_STATS.snowman.hp;
          }
        }
      } else {
        // Night: grow existing snowmen + spawn new sites
        const segGain = mods.nightSnowmanBoost;
        for (const e of enemies) {
          if (e.kind === 'snowman' && !e.dead && !e.snowmanActive) {
            e.snowmanSegs = Math.min(3, e.snowmanSegs + segGain);
            e.hp = 15 * e.snowmanSegs;
            e.maxHp = Math.max(e.maxHp, e.hp);
          }
        }
        const sitesNow = enemies.filter((e) => e.kind === 'snowman' && !e.dead && !e.snowmanActive).length;
        const newSites = day >= 3 ? 2 : 1;
        for (let i = 0; i < newSites && sitesNow + i < 4; i++) {
          spawn('snowman', 'normal', -13.5 - rng() * 10.5, segGain);
        }
        if (isBossNight) {
          reachedBoss = true;
          spawn('boss_tree', 'large', -20.5);
        }
      }

      const damage = (e: SimEnemy, amt: number) => {
        if (e.dead || amt <= 0) return;
        e.hp -= amt;
        if (e.hp <= 0) {
          e.dead = true;
          const gain = Math.round(e.reward * mods.coinMult);
          coins += gain;
          coinsEarned += gain;
          if (lockedId === e.id) {
            lockedId = null;
            switchCooldown = p.targetSwitchDelay * (0.7 + rng() * 0.6);
          }
          if (mods.shrapnelTurret && e.kind !== 'boss_tree') {
            for (const o of enemies) {
              if (!o.dead && o.id !== e.id && Math.abs(o.z - e.z) <= 2.8) {
                damage(o, 14);
              }
            }
          }
        }
      };

      const maxSteps = isBossNight ? 2400 : 1400; // cap safety
      for (let step = 0; step < maxSteps; step++) {
        waveTimer -= dt;
        if (spawnPause > 0) spawnPause = Math.max(0, spawnPause - dt);

        // Spawning with progressive flying quota + morning aerial opener
        if (waveTimer > 0 && spawnPause <= 0) {
          spawnTimer -= dt;
          const alive = enemies.filter((e) => !e.dead && !e.isSnowmanSite).length;
          if (spawnTimer <= 0 && alive < wave.maxAlive) {
            const heavy = enemies.filter((e) => !e.dead && e.isHeavy).length;
            const fLeft = Math.max(0, wave.flyingBudget - flyingSpawned);
            const preferFly = !isNight && shiftSpawns < (day >= 3 ? 2 : 1);
            const spec = pickWaveSpawnSpec(day, isNight, heavy, wave.maxHeavy, rng, fLeft, preferFly);
            const spawned = spawn(spec.kind, spec.variant);
            shiftSpawns++;
            if (spawned.flying) flyingSpawned++;
            if (alive + 1 < wave.maxAlive && rng() < wave.packChance) {
              const h2 = enemies.filter((e) => !e.dead && e.isHeavy).length;
              const fLeft2 = Math.max(0, wave.flyingBudget - flyingSpawned);
              const s2 = pickWaveSpawnSpec(day, isNight, h2, wave.maxHeavy, rng, fLeft2, false);
              const sp2 = spawn(s2.kind, s2.variant, YARD_Z_FAR + 0.6);
              shiftSpawns++;
              if (sp2.flying) flyingSpawned++;
            }
            spawnTimer = wave.spawnInterval * (0.84 + rng() * 0.36);
          }
        }

        // Active abilities
        if (jammerTimer > 0) jammerTimer = Math.max(0, jammerTimer - dt);
        if (jammerReady && jammerTimer <= 0) {
          const danger = enemies.some(
            (e) =>
              !e.dead &&
              !e.isSnowmanSite &&
              ((e.kind === 'quadcopter' && e.z > -10) || e.z > -6.8)
          );
          if (danger && rng() < p.usesJammer) {
            jammerReady = false;
            jammerTimer = JAMMER_SLOW_DURATION;
            for (const e of enemies) {
              if (!e.dead && e.kind === 'quadcopter') damage(e, e.hp + 10);
              else if (!e.dead) e.stun = Math.max(e.stun, 1.2);
            }
          }
        }

        // Heavy rifle
        if (heavyAmmo > 0 && switchCooldown <= 0) {
          const boss = enemies.find((e) => !e.dead && e.kind === 'boss_tree');
          const threatCount = enemies.filter((e) => !e.dead && !e.isSnowmanSite && e.z > -16).length;
          const bigThreat = enemies.some((e) => !e.dead && e.isHeavy && e.z > -15);
          if ((boss || threatCount >= 2 || bigThreat) && rng() < p.usesHeavy * dt * 2.5) {
            heavyAmmo--;
            let budget = 6;
            const ordered = enemies
              .filter((e) => !e.dead && !e.isSnowmanSite)
              .sort((a, b) => b.z - a.z);
            for (const e of ordered) {
              if (budget <= 0) break;
              if (e.kind === 'boss_tree') {
                damage(e, HEAVY_RIFLE_BOSS_DAMAGE);
                budget -= 3;
              } else if (e.isHeavy) {
                damage(e, Math.max(e.maxHp, 100));
                budget -= 3;
              } else {
                damage(e, Math.max(e.maxHp, 60));
                budget -= 2;
              }
            }
          }
        }

        // AA flak
        if (mods.aaTurret) {
          aaCooldown = Math.max(0, aaCooldown - dt);
          if (aaCooldown <= 0) {
            const ft = enemies.find((e) => !e.dead && e.flying && e.aaTargeted && e.z > -26);
            if (ft) {
              aaCooldown = 1.35;
              damage(ft, ft.hp + 10);
            }
          }
        }

        // Tesla garland
        if (mods.teslaGarland) {
          teslaTimer -= dt;
          if (teslaTimer <= 0) {
            const c = enemies
              .filter((e) => !e.dead && !e.isSnowmanSite)
              .sort((a, b) => b.z - a.z)[0];
            if (c) {
              teslaTimer = 2.5;
              damage(c, 26);
            }
          }
        }

        // Shock perimeter
        if (mods.shockMesh) {
          shockTick += dt;
          if (shockTick >= 0.45) {
            shockTick = 0;
            for (const e of enemies) {
              if (!e.dead && !e.flying && !e.isSnowmanSite && e.z > -4.3) damage(e, 7);
            }
          }
        }

        // Reload & Heat
        if (reloading) {
          reloadTimer += dt;
          if (reloadTimer >= RELOAD_DURATION * mods.reloadMult) {
            reloading = false;
            reloadTimer = 0;
            ammo = getMaxAmmo(dblActive);
          }
        }

        if (mods.thermalPurge && overheated && rng() < p.usesThermalPurge * dt * 2.0) {
          heat = Math.max(0, heat - 0.6);
          if (heat < 0.35) overheated = false;
        }

        // Target selection
        const activeTargets = enemies.filter((e) => !e.dead && (!e.isSnowmanSite || rng() < p.shootsSnowmen));
        if (switchCooldown > 0) switchCooldown -= dt;
        let currentTarget = lockedId !== null ? enemies.find((e) => e.id === lockedId && !e.dead) ?? null : null;

        if (!currentTarget && switchCooldown <= 0 && activeTargets.length > 0) {
          const sorted = [...activeTargets].sort((a, b) => {
            if (archetype === 'optimizer') {
              // Threat score: closest / fastest breachers, plus snowmen before morning
              const score = (e: SimEnemy) =>
                e.isSnowmanSite
                  ? -8 + e.snowmanSegs * 4
                  : e.z + e.baseSpeed * 2.4 + (e.kind === 'boss_tree' ? 5 : 0);
              return score(b) - score(a);
            }
            if (archetype === 'casual') {
              return b.z - a.z + (rng() - 0.5) * 6;
            }
            return rng() - 0.5;
          });
          currentTarget = sorted[0];
          if (rng() < p.lockChance) {
            lockedId = currentTarget.id;
          }
        }

        // Heat feathering
        if (heat >= p.heatPauseThreshold) coolingPause = true;
        if (coolingPause && heat <= p.heatResumeThreshold) coolingPause = false;

        // Proactive reload during lull
        if (
          !reloading &&
          !dblActive &&
          p.proactiveReloadBelow > 0 &&
          ammo / getMaxAmmo(false) <= p.proactiveReloadBelow &&
          !enemies.some((e) => !e.dead && !e.isSnowmanSite && e.z > -11)
        ) {
          reloading = true;
          reloadTimer = 0;
        }

        const wantToFire = Boolean(currentTarget) && !coolingPause;
        const coolRate = overheated
          ? OVERHEAT_LOCKOUT_COOL_RATE * mods.coolRateMult
          : OVERHEAT_COOL_RATE * mods.coolRateMult;

        if (!wantToFire || reloading || overheated) {
          heat = Math.max(0, heat - coolRate * dt);
          if (overheated && heat <= 0.14) overheated = false;
        } else {
          heat = Math.max(0, heat - coolRate * 0.08 * dt);
        }

        // Firing
        if (fireCooldown > 0) fireCooldown -= dt;
        if (wantToFire && fireCooldown <= 0 && !reloading && !overheated && currentTarget) {
          const pellets = dblActive ? 2 : 1;
          const spent = Math.min(ammo, pellets);
          ammo -= spent;
          heat = Math.min(1, heat + (spent * mods.heatRateMult) / OVERHEAT_BULLETS);
          if (heat >= 1) {
            overheated = true;
            overheats++;
          }

          const isLocked = lockedId === currentTarget.id;
          const acc = isLocked ? p.accuracyLocked : p.accuracyUnlocked;
          if (rng() < acc) {
            let dmg = spent * mods.damageMult;
            if (isLocked) dmg *= mods.lockDamageMult;
            if (currentTarget.variant === 'large' || currentTarget.kind === 'boss_tree') dmg *= mods.largeDamageBonus;
            if (currentTarget.variant === 'fast') dmg *= mods.fastDamageBonus;
            if (mods.flamerNozzle) {
              currentTarget.burn = 3.5;
              if (currentTarget.kind === 'spruce' || currentTarget.kind === 'snowman' || currentTarget.kind === 'boss_tree') {
                dmg *= 1.3;
              }
            }
            damage(currentTarget, dmg);
            if (mods.splashRadius > 0) {
              for (const o of enemies) {
                if (!o.dead && o.id !== currentTarget.id && Math.abs(o.z - currentTarget.z) <= mods.splashRadius) {
                  damage(o, dmg * mods.splashDamageRatio);
                }
              }
            }
          }

          if (ammo <= 0) {
            reloading = true;
            reloadTimer = 0;
            dblActive = false;
          }
          fireCooldown = 1 / (BASE_FIRE_RATE * mods.fireRateMult);
        }

        // Advance enemies
        const jamSlow = jammerTimer > 0 ? JAMMER_SLOW_FACTOR : 1.0;
        let breached = false;
        for (const e of enemies) {
          if (e.dead || e.isSnowmanSite) continue;
          if (e.burn > 0) {
            e.burn -= dt;
            e.burnTick += dt;
            if (e.burnTick >= 0.4) {
              e.burnTick = 0;
              damage(e, e.kind === 'spruce' ? 5 : 3);
              if (e.dead) continue;
            }
          }
          if (e.stun > 0) {
            e.stun -= dt;
            continue;
          }

          let spd = e.baseSpeed * jamSlow;
          if (mods.snowfall && !e.flying) spd *= SNOWFALL_SPEED_FACTOR;
          if (mods.fenceSlow && !e.flying && e.z > -15.5 && e.z < -13.0) spd *= 0.45;
          else if (mods.fenceSlow) spd *= 0.88;
          if (mods.floodlight && isNight) spd *= 0.82;
          if (mods.blackIce && e.variant === 'fast') spd *= 1.12;
          if (mods.animalBait && (e.kind === 'fox' || e.kind === 'hedgehog' || e.kind === 'bear') && e.z > -13.5 && e.z < -11.4) {
            spd *= 0.25;
          }

          // Breakable fence check for ground mobs
          let blocked = false;
          if (!e.flying && e.z <= YARD_Z_FENCE - 0.35 && e.z + spd * dt >= YARD_Z_FENCE - 0.65) {
            if (fenceHp[e.lane] > 0) {
              e.z = YARD_Z_FENCE - 0.65;
              blocked = true;
              const dps = e.kind === 'boss_tree' ? 200 : e.isHeavy ? 26 : 12;
              fenceHp[e.lane] = Math.max(0, fenceHp[e.lane] - dps * dt);
            }
          }
          if (!blocked) {
            e.z += spd * dt;
          }

          // Bear traps
          if (!e.flying && !e.trapChecked && traps > 0 && e.z > -12.8 && rng() < 0.35) {
            traps--;
            e.trapChecked = true;
            e.stun = 2.6;
            damage(e, e.kind === 'boss_tree' ? 50 : 38);
            if (e.dead) continue;
          }

          // Tripwires
          if (!e.flying && tripwires > 0 && e.z >= -4.8) {
            tripwires--;
            for (const o of enemies) {
              if (!o.dead && Math.abs(o.z - e.z) < 3.8) {
                damage(o, o.kind === 'boss_tree' ? 70 : 90);
              }
            }
            if (e.dead) continue;
          }

          const breachZ = e.kind === 'boss_tree' ? YARD_Z_BREACH - 1.6 : YARD_Z_BREACH;
          if (e.z >= breachZ) {
            breached = true;
          }
        }

        if (breached) {
          hp--;
          hpLost++;
          const kb = KNOCKBACK_DISTANCE * mods.knockbackMult;
          for (const e of enemies) {
            if (e.dead || e.isSnowmanSite) continue;
            e.z = Math.max(YARD_Z_FAR + 1.5, e.z - kb);
            e.stun = Math.max(e.stun, mods.flarePods ? 3.5 : 1.0);
          }
          spawnPause =
            POST_HIT_SPAWN_PAUSE_MIN +
            rng() * (POST_HIT_SPAWN_PAUSE_MAX - POST_HIT_SPAWN_PAUSE_MIN) +
            mods.postHitPauseBonus;

          if (hp <= 0) {
            return {
              won: false,
              deathDay: day + 1,
              coinsEarned,
              coinsRemaining: coins,
              upgradesBought,
              sTierBought,
              reachedShop,
              reachedBoss,
              overheats,
              hpLost,
            };
          }
        }

        // Cleanup dead
        enemies = enemies.filter((e) => !e.dead);

        // Victory check on Boss Night
        if (isBossNight && !enemies.some((e) => e.kind === 'boss_tree')) {
          return {
            won: true,
            deathDay: 0,
            coinsEarned,
            coinsRemaining: coins,
            upgradesBought,
            sTierBought,
            reachedShop,
            reachedBoss,
            overheats,
            hpLost,
          };
        }

        // Shift clear
        if (!isBossNight && waveTimer <= 0) {
          const left = enemies.filter((e) => !e.isSnowmanSite).length;
          if (left === 0 || waveTimer < -12) break;
        }
      }

      // Between-night shop (days 0..5)
      if (isNight && day < TOTAL_DAYS - 1) {
        reachedShop = true;
        const choices = pickRandomUpgrades(owned, 3);
        const pick = chooseShopAction(archetype, coins, hp, maxHp, choices, rng);
        if (pick === 'skip') {
          if (hp < maxHp) hp++;
        } else {
          const def = choices.find((c) => c.id === pick)!;
          coins -= def.price;
          owned.add(def.id);
          applyUpgradeEffect(def.id, mods);
          upgradesBought++;
          if (def.tier === 'S') sTierBought++;
          if (def.id === 'welded_armor') hp = Math.min(maxHp, hp + 1);
        }
      }
    }
  }

  return {
    won: false,
    deathDay: 7,
    coinsEarned,
    coinsRemaining: coins,
    upgradesBought,
    sTierBought,
    reachedShop,
    reachedBoss,
    overheats,
    hpLost,
  };
}

function runSuite(archetype: Archetype, runs = 500): SimStats {
  const stats: SimStats = {
    runs,
    wins: 0,
    deathsByDay: new Array(TOTAL_DAYS).fill(0),
    totalCoinsEarned: 0,
    totalCoinsRemaining: 0,
    totalUpgradesBought: 0,
    sTierBought: 0,
    reachedShopCount: 0,
    reachedBossCount: 0,
    totalOverheats: 0,
    totalHpLost: 0,
  };
  const baseSeed = archetype === 'optimizer' ? 10000 : archetype === 'casual' ? 20000 : 30000;
  for (let i = 0; i < runs; i++) {
    const r = simulateCampaign(archetype, baseSeed + i * 37);
    if (r.won) stats.wins++;
    else stats.deathsByDay[Math.max(0, Math.min(TOTAL_DAYS - 1, r.deathDay - 1))]++;
    stats.totalCoinsEarned += r.coinsEarned;
    stats.totalCoinsRemaining += r.coinsRemaining;
    stats.totalUpgradesBought += r.upgradesBought;
    stats.sTierBought += r.sTierBought;
    if (r.reachedShop) stats.reachedShopCount++;
    if (r.reachedBoss) stats.reachedBossCount++;
    stats.totalOverheats += r.overheats;
    stats.totalHpLost += r.hpLost;
  }
  return stats;
}

const RUNS = 500;
console.log(`=== MERRY LAST CHRISTMAS — BALANCE SIM (${RUNS} runs/archetype) ===\n`);

const results: Record<Archetype, SimStats> = {
  optimizer: runSuite('optimizer', RUNS),
  casual: runSuite('casual', RUNS),
  random: runSuite('random', RUNS),
};

for (const arch of ['optimizer', 'casual', 'random'] as Archetype[]) {
  const s = results[arch];
  const wr = ((s.wins / s.runs) * 100).toFixed(1);
  console.log(`[${arch.toUpperCase()}]`);
  console.log(`  Win Rate:          ${wr}% (${s.wins}/${s.runs})`);
  console.log(`  Reached Shop 1:    ${((s.reachedShopCount / s.runs) * 100).toFixed(1)}%`);
  console.log(`  Reached Boss:      ${((s.reachedBossCount / s.runs) * 100).toFixed(1)}%`);
  console.log(`  Avg Coins Earned:  ${(s.totalCoinsEarned / s.runs).toFixed(0)} ¤`);
  console.log(`  Avg Coins Left:    ${(s.totalCoinsRemaining / s.runs).toFixed(0)} ¤`);
  console.log(`  Avg Upgrades:      ${(s.totalUpgradesBought / s.runs).toFixed(2)} (S-tier: ${(s.sTierBought / s.runs).toFixed(2)})`);
  console.log(`  Avg Overheats:     ${(s.totalOverheats / s.runs).toFixed(1)}`);
  console.log(`  Deaths by Day 1-7: [${s.deathsByDay.join(', ')}]\n`);
}

const optWr = (results.optimizer.wins / RUNS) * 100;
const casWr = (results.casual.wins / RUNS) * 100;
const rndWr = (results.random.wins / RUNS) * 100;

const okOpt = optWr >= 70 && optWr <= 80;
const okCas = casWr >= 45 && casWr <= 55;
const okRnd = rndWr <= 20;

console.log(`TARGETS: Optimizer 70-80% (${okOpt ? 'PASS' : 'TUNE'}) | Casual 45-55% (${okCas ? 'PASS' : 'TUNE'}) | Random <=20% (${okRnd ? 'PASS' : 'TUNE'})`);
if (!okOpt || !okCas || !okRnd) {
  process.exitCode = 1;
}
