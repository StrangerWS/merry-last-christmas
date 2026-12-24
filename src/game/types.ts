import type * as THREE from 'three';

export type EnemyKind =
  | 'zombie'
  | 'fox'
  | 'hedgehog'
  | 'bird'
  | 'quadcopter'
  | 'snowman'
  | 'bear'
  | 'spruce'
  | 'boss_tree';

export type EnemyVariant = 'normal' | 'fast' | 'large';

export type GamePhase =
  | 'connect'
  | 'day'
  | 'night'
  | 'shop'
  | 'gameover'
  | 'victory';

export type UpgradeTier = 'S' | 'A' | 'B' | 'C' | 'TRADEOFF';

export type UpgradeId =
  | 'heavy_rifle'
  | 'double_barrel'
  | 'tripwires'
  | 'aa_turret'
  | 'jammer'
  | 'snowfall'
  | 'cryo_cooling'
  | 'fast_bolt'
  | 'ap_rounds'
  | 'explosive_ammo'
  | 'floodlight'
  | 'bear_traps'
  | 'black_ice'
  | 'cheap_surplus'
  | 'ir_amplifier'
  | 'steel_fence'
  | 'flamer_nozzle'
  | 'drum_mag'
  | 'coin_magnet'
  | 'servo_overdrive'
  | 'shock_mesh'
  | 'flare_pods'
  | 'animal_bait'
  | 'laser_sight'
  | 'thermal_purge'
  | 'welded_armor'
  | 'rusty_mag'
  | 'deicer'
  | 'shrapnel_turret'
  | 'tesla_garland';

export interface UpgradeDef {
  id: UpgradeId;
  nameRu: string;
  nameEn: string;
  descRu: string;
  descEn: string;
  price: number;
  tier: UpgradeTier;
  repeatable?: boolean;
}

export interface EnemyRig {
  root: THREE.Group;
  hitMeshes: THREE.Object3D[];
  body?: THREE.Object3D;
  head?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  rearLeftLeg?: THREE.Object3D;
  rearRightLeg?: THREE.Object3D;
  tail?: THREE.Object3D;
  leftWing?: THREE.Object3D;
  rightWing?: THREE.Object3D;
  rotors?: THREE.Object3D[];
  snowmanSegments?: THREE.Object3D[];
  snowmanExtras?: THREE.Object3D[];
  bossOrnaments?: THREE.Mesh[];
  bossCore?: THREE.Mesh;
  bossStar?: THREE.Object3D;
  flashMaterials: THREE.MeshLambertMaterial[];
  baseColors: number[];
  height: number;
  width: number;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  variant: EnemyVariant;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  speed: number;
  reward: number;
  flying: boolean;
  isSnowmanSite?: boolean;
  snowmanSegments: number;
  snowmanActive: boolean;
  laneIndex: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  animTime: number;
  hitFlash: number;
  stunTimer: number;
  burnTimer: number;
  burnTick: number;
  footprintAccum: number;
  footprintSide: number;
  swaySeed: number;
  dead: boolean;
  deathTimer: number;
  trapChecked?: boolean;
  aaTargeted?: boolean;
  rig: EnemyRig;
}

export interface TripwireProp {
  active: boolean;
  z: number;
  xMin: number;
  xMax: number;
  mesh: THREE.Group;
}

export interface BearTrapProp {
  active: boolean;
  x: number;
  z: number;
  mesh: THREE.Group;
}

export interface HudSnapshot {
  phase: GamePhase;
  dayIndex: number;
  dateText: string;
  hp: number;
  maxHp: number;
  coins: number;
  reloading: boolean;
  reloadProgress: number;
  heatRatio: number;
  overheated: boolean;
  showOverheat: boolean;
  ownedUpgrades: UpgradeId[];
  heavyAmmo: number;
  doubleBarrelActive: boolean;
  jammerReady: boolean;
  activeTripwires: number;
  isTouchDevice: boolean;
  lockedRect: { x: number; y: number; w: number; h: number } | null;
}

export interface UpgradeModifiers {
  heavyRifle: boolean;
  doubleBarrel: boolean;
  tripwires: boolean;
  aaTurret: boolean;
  jammer: boolean;
  snowfall: boolean;
  heatRateMult: number;
  coolRateMult: number;
  reloadMult: number;
  fireRateMult: number;
  damageMult: number;
  splashRadius: number;
  splashDamageRatio: number;
  floodlight: boolean;
  bearTraps: number;
  blackIce: boolean;
  irAmplifier: boolean;
  fenceSlow: boolean;
  flamerNozzle: boolean;
  magBonus: number;
  magMult: number;
  coinMult: number;
  lockDamageMult: number;
  shockMesh: boolean;
  flarePods: boolean;
  animalBait: boolean;
  laserSight: boolean;
  thermalPurge: boolean;
  maxHpBonus: number;
  shrapnelTurret: boolean;
  teslaGarland: boolean;
  nightSnowmanBoost: number;
  fastDamageBonus: number;
  largeDamageBonus: number;
  knockbackMult: number;
  postHitPauseBonus: number;
  deicerBonus: boolean;
}
