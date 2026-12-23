import type { UpgradeDef, UpgradeId, UpgradeModifiers } from './types';

export const UPGRADES: UpgradeDef[] = [
  // ---- 6 Core User-Requested Upgrades ----
  {
    id: 'heavy_rifle',
    nameRu: 'Крупнокалиберка',
    nameEn: 'Heavy Rifle',
    descRu: 'ПРОБЕЛ: 10 бронебойных выстрелов за смену суток. Сносит 3 обычных или 2 крупных цели.',
    descEn: 'SPACE: 10 piercing rounds per shift. Kills 3 normal or 2 large targets.',
    price: 380,
    tier: 'S',
  },
  {
    id: 'double_barrel',
    nameRu: 'Двойной ствол',
    nameEn: 'Double Barrel',
    descRu: 'Второй ствол и ёмкость ×2 до перезарядки или смены суток.',
    descEn: 'Twin shot and ×2 capacity until reload or shift change.',
    price: 420,
    tier: 'S',
  },
  {
    id: 'tripwires',
    nameRu: 'Растяжки',
    nameEn: 'Tripwires',
    descRu: 'Каждое утро у дома ставятся 3 взрывные растяжки.',
    descEn: 'Places 3 explosive tripwires across the porch every morning.',
    price: 220,
    tier: 'A',
  },
  {
    id: 'aa_turret',
    nameRu: 'ПВО',
    nameEn: 'AA Flak Gun',
    descRu: 'Зенитка на участке сбивает 2/3 воздушных целей (птиц и дронов).',
    descEn: 'Yard flak turret intercepts 2/3 of flying targets (birds & drones).',
    price: 440,
    tier: 'S',
  },
  {
    id: 'jammer',
    nameRu: 'Глушилка',
    nameEn: 'EMP Jammer',
    descRu: 'E: сбивает дроны и замедляет всех мобов до 0.25× на 10 сек (раз в смену).',
    descEn: 'E: downs drones and slows all mobs to 0.25× for 10s (once per shift).',
    price: 330,
    tier: 'A',
  },
  {
    id: 'snowfall',
    nameRu: 'Снегопад',
    nameEn: 'Heavy Snowfall',
    descRu: 'Сугробы замедляют мобов до 0.5×, но снеговики лепят по 2 сегмента за ночь.',
    descEn: 'Deep snow slows ground mobs to 0.5×, but snowmen build 2 segments/night.',
    price: 190,
    tier: 'TRADEOFF',
  },

  // ---- 24 Additional Upgrades (S-tier, solid, budget, and trade-offs) ----
  {
    id: 'cryo_cooling',
    nameRu: 'Криоохлаждение',
    nameEn: 'Cryo Cooling',
    descRu: 'Ствол греется на 35% медленнее и остывает на 55% быстрее.',
    descEn: 'Barrel heats 35% slower and cools 55% faster.',
    price: 290,
    tier: 'S',
  },
  {
    id: 'fast_bolt',
    nameRu: 'Ускоренный затвор',
    nameEn: 'Fast Bolt',
    descRu: 'Перезарядка короче на 40% (1.5 сек вместо 2.5 сек).',
    descEn: 'Reload time cut by 40% (1.5s instead of 2.5s).',
    price: 250,
    tier: 'A',
  },
  {
    id: 'ap_rounds',
    nameRu: 'Бронебойные пули',
    nameEn: 'AP Rounds',
    descRu: '+40% урона по крупным целям и финальному боссу.',
    descEn: '+40% damage against large targets and the final boss.',
    price: 340,
    tier: 'S',
  },
  {
    id: 'explosive_ammo',
    nameRu: 'Разрывной боекомплект',
    nameEn: 'Explosive Ammo',
    descRu: 'Попадания наносят 30% урона соседям рядом, но нагрев +20%.',
    descEn: 'Hits splash 30% damage nearby, but barrel heat rises 20% faster.',
    price: 310,
    tier: 'TRADEOFF',
  },
  {
    id: 'floodlight',
    nameRu: 'Прожектор на крыше',
    nameEn: 'Roof Floodlight',
    descRu: 'Ночью освещает весь двор и снижает скорость ночных хищников на 18%.',
    descEn: 'Floods the night yard with light and slows night predators by 18%.',
    price: 210,
    tier: 'A',
  },
  {
    id: 'bear_traps',
    nameRu: 'Капканы в снегу',
    nameEn: 'Snow Bear Traps',
    descRu: '4 скрытых капкана на дворе: оглушают и сильно ранят первых зверей.',
    descEn: '4 buried yard traps stun and deal heavy damage to ground mobs.',
    price: 180,
    tier: 'B',
  },
  {
    id: 'black_ice',
    nameRu: 'Обледенение двора',
    nameEn: 'Black Ice',
    descRu: 'Откидывание при уроне дальше на 50%, но быстрые бегут на 12% быстрее.',
    descEn: 'Damage knockback is 50% stronger, but fast mobs run 12% faster.',
    price: 140,
    tier: 'TRADEOFF',
  },
  {
    id: 'cheap_surplus',
    nameRu: 'Дешёвые патроны',
    nameEn: 'Cheap Surplus',
    descRu: 'Магазин +100% патронов, но каждый выстрел слабее на 15%.',
    descEn: 'Magazine +100% capacity, but each bullet deals 15% less damage.',
    price: 120,
    tier: 'TRADEOFF',
  },
  {
    id: 'ir_amplifier',
    nameRu: 'Инфракрасный усилитель',
    nameEn: 'IR Amplifier',
    descRu: 'Усиливает контраст ночного зрения и даёт +25% урона по захваченной цели.',
    descEn: 'Brightens night vision and adds +25% damage vs locked target.',
    price: 270,
    tier: 'A',
  },
  {
    id: 'steel_fence',
    nameRu: 'Стальной забор',
    nameEn: 'Steel Fence',
    descRu: 'Задерживает мобов на подходе: пауза спавна после урона +2 сек и скорость -12%.',
    descEn: 'Slows incoming mobs by 12% and extends post-hit spawn pause by 2s.',
    price: 200,
    tier: 'B',
  },
  {
    id: 'flamer_nozzle',
    nameRu: 'Огнемётная насадка',
    nameEn: 'Incendiary Nozzle',
    descRu: 'Пули поджигают мобов (особенно елей и снеговиков), но нагрев +15%.',
    descEn: 'Bullets ignite targets (bonus vs spruces/snowmen), +15% heat.',
    price: 360,
    tier: 'A',
  },
  {
    id: 'drum_mag',
    nameRu: 'Увеличенный барабан',
    nameEn: 'Drum Magazine',
    descRu: '+65% к ёмкости магазина без штрафов к урону.',
    descEn: '+65% magazine capacity with no damage penalty.',
    price: 230,
    tier: 'A',
  },
  {
    id: 'coin_magnet',
    nameRu: 'Магнитный сборщик',
    nameEn: 'Scrap Magnet',
    descRu: '+35% монет за каждое уничтожение цели.',
    descEn: '+35% coins earned from every destroyed target.',
    price: 240,
    tier: 'S',
  },
  {
    id: 'servo_overdrive',
    nameRu: 'Разгон привода',
    nameEn: 'Servo Overdrive',
    descRu: 'Скорострельность +35%, но ствол греется на 22% быстрее.',
    descEn: 'Fire rate +35%, but barrel heats up 22% faster.',
    price: 260,
    tier: 'TRADEOFF',
  },
  {
    id: 'shock_mesh',
    nameRu: 'Электрошоковая сетка',
    nameEn: 'Shock Perimeter',
    descRu: 'Близкие к дому мобы получают периодический урон током.',
    descEn: 'Mobs approaching the porch take periodic electric shock damage.',
    price: 320,
    tier: 'A',
  },
  {
    id: 'flare_pods',
    nameRu: 'Ослепляющие ракеты',
    nameEn: 'Blind Flares',
    descRu: 'При потере полоски ХП двор вспыхивает и оглушает всех врагов на 3.5 сек.',
    descEn: 'Losing HP launches a flare that stuns all active mobs for 3.5s.',
    price: 165,
    tier: 'B',
  },
  {
    id: 'animal_bait',
    nameRu: 'Приманка для зверей',
    nameEn: 'Predator Bait',
    descRu: 'Лисы, ежи и медведи тормозят у середины двора на 2 сек.',
    descEn: 'Foxes, hedgehogs, and bears pause mid-yard near the bait.',
    price: 135,
    tier: 'C',
  },
  {
    id: 'laser_sight',
    nameRu: 'Лазерный целеуказатель',
    nameEn: 'Laser Sight',
    descRu: 'Красный луч от турели и +30% урона по захваченной ПКМ цели.',
    descEn: 'Red turret laser beam and +30% damage to right-click locked target.',
    price: 280,
    tier: 'A',
  },
  {
    id: 'thermal_purge',
    nameRu: 'Сброс тепла',
    nameEn: 'Thermal Purge',
    descRu: 'R при перегреве или нажатии сбрасывает 60% нагрева ствола.',
    descEn: 'Press R to vent 60% of barrel heat instantly.',
    price: 195,
    tier: 'B',
  },
  {
    id: 'welded_armor',
    nameRu: 'Сварная броня камеры',
    nameEn: 'Welded Armor',
    descRu: 'Мгновенно восстанавливает +1 полоску ХП и продлевает защиту при пробое.',
    descEn: 'Restores +1 HP bar immediately and toughens recovery.',
    price: 300,
    tier: 'A',
    repeatable: true,
  },
  {
    id: 'rusty_mag',
    nameRu: 'Ржавый магазин',
    nameEn: 'Rusty Mag',
    descRu: 'Дешево: +25% ёмкости, но перезарядка на 20% дольше.',
    descEn: 'Cheap: +25% capacity, but reload takes 20% longer.',
    price: 90,
    tier: 'C',
  },
  {
    id: 'deicer',
    nameRu: 'Антиобледенитель',
    nameEn: 'De-Icer Spray',
    descRu: 'Обычный урон +15%, а по быстрым целям ещё +35%.',
    descEn: '+15% base damage and +35% bonus damage vs fast targets.',
    price: 220,
    tier: 'B',
  },
  {
    id: 'shrapnel_turret',
    nameRu: 'Осколочная турель',
    nameEn: 'Shrapnel Turret',
    descRu: 'При убийстве моба разлетаются осколки, ранящие соседей в радиусе 2.8м.',
    descEn: 'Kills burst shrapnel that damages nearby enemies within 2.8m.',
    price: 350,
    tier: 'S',
  },
  {
    id: 'tesla_garland',
    nameRu: 'Гирлянда-шокер',
    nameEn: 'Tesla Garland',
    descRu: 'Каждые 2.5 сек молния бьёт ближайшего врага в радиусе двора.',
    descEn: 'Every 2.5s a holiday arc zaps the closest enemy in the yard.',
    price: 490,
    tier: 'S',
  },
];

export function createDefaultModifiers(): UpgradeModifiers {
  return {
    heavyRifle: false,
    doubleBarrel: false,
    tripwires: false,
    aaTurret: false,
    jammer: false,
    snowfall: false,
    heatRateMult: 1,
    coolRateMult: 1,
    reloadMult: 1,
    fireRateMult: 1,
    damageMult: 1,
    splashRadius: 0,
    splashDamageRatio: 0,
    floodlight: false,
    bearTraps: 0,
    blackIce: false,
    irAmplifier: false,
    fenceSlow: false,
    flamerNozzle: false,
    magBonus: 0,
    magMult: 1,
    coinMult: 1,
    lockDamageMult: 1,
    shockMesh: false,
    flarePods: false,
    animalBait: false,
    laserSight: false,
    thermalPurge: false,
    maxHpBonus: 0,
    shrapnelTurret: false,
    teslaGarland: false,
    nightSnowmanBoost: 1,
    fastDamageBonus: 1,
    largeDamageBonus: 1,
    knockbackMult: 1,
    postHitPauseBonus: 0,
    deicerBonus: false,
  };
}

export function applyUpgradeEffect(id: UpgradeId, m: UpgradeModifiers): void {
  switch (id) {
    case 'heavy_rifle':
      m.heavyRifle = true;
      break;
    case 'double_barrel':
      m.doubleBarrel = true;
      break;
    case 'tripwires':
      m.tripwires = true;
      break;
    case 'aa_turret':
      m.aaTurret = true;
      break;
    case 'jammer':
      m.jammer = true;
      break;
    case 'snowfall':
      m.snowfall = true;
      m.nightSnowmanBoost = 2;
      break;
    case 'cryo_cooling':
      m.heatRateMult *= 0.65;
      m.coolRateMult *= 1.55;
      break;
    case 'fast_bolt':
      m.reloadMult *= 0.6;
      break;
    case 'ap_rounds':
      m.largeDamageBonus *= 1.4;
      break;
    case 'explosive_ammo':
      m.splashRadius = Math.max(m.splashRadius, 2.4);
      m.splashDamageRatio = Math.max(m.splashDamageRatio, 0.3);
      m.heatRateMult *= 1.2;
      break;
    case 'floodlight':
      m.floodlight = true;
      break;
    case 'bear_traps':
      m.bearTraps = 4;
      break;
    case 'black_ice':
      m.blackIce = true;
      m.knockbackMult *= 1.5;
      break;
    case 'cheap_surplus':
      m.magMult *= 2.0;
      m.damageMult *= 0.85;
      break;
    case 'ir_amplifier':
      m.irAmplifier = true;
      m.lockDamageMult *= 1.25;
      break;
    case 'steel_fence':
      m.fenceSlow = true;
      m.postHitPauseBonus += 2.0;
      break;
    case 'flamer_nozzle':
      m.flamerNozzle = true;
      m.heatRateMult *= 1.15;
      break;
    case 'drum_mag':
      m.magMult *= 1.65;
      break;
    case 'coin_magnet':
      m.coinMult *= 1.35;
      break;
    case 'servo_overdrive':
      m.fireRateMult *= 1.35;
      m.heatRateMult *= 1.22;
      break;
    case 'shock_mesh':
      m.shockMesh = true;
      break;
    case 'flare_pods':
      m.flarePods = true;
      break;
    case 'animal_bait':
      m.animalBait = true;
      break;
    case 'laser_sight':
      m.laserSight = true;
      m.lockDamageMult *= 1.3;
      break;
    case 'thermal_purge':
      m.thermalPurge = true;
      break;
    case 'welded_armor':
      m.postHitPauseBonus += 1.0;
      break;
    case 'rusty_mag':
      m.magMult *= 1.25;
      m.reloadMult *= 1.2;
      break;
    case 'deicer':
      m.deicerBonus = true;
      m.damageMult *= 1.15;
      m.fastDamageBonus *= 1.35;
      break;
    case 'shrapnel_turret':
      m.shrapnelTurret = true;
      break;
    case 'tesla_garland':
      m.teslaGarland = true;
      break;
  }
}

export function pickRandomUpgrades(owned: Set<UpgradeId>, count = 3): UpgradeDef[] {
  const pool = UPGRADES.filter((u) => u.repeatable || !owned.has(u.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
