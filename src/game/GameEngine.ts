import * as THREE from 'three';
import {
  BASE_FENCE_SECTION_HP,
  BASE_FIRE_RATE,
  BASE_MAGAZINE_SIZE,
  BASE_MAX_HP,
  CAMERA_FOV,
  CAMERA_LOOK_AT,
  CAMERA_POS,
  ENEMY_STATS,
  formatGameDate,
  HEAVY_RIFLE_BOSS_DAMAGE,
  HEAVY_RIFLE_SHOTS_PER_SHIFT,
  JAMMER_SLOW_DURATION,
  JAMMER_SLOW_FACTOR,
  KNOCKBACK_DISTANCE,
  NIGHT_TRANSITION_DURATION,
  OVERHEAT_BULLETS,
  OVERHEAT_COOL_RATE,
  OVERHEAT_LOCKOUT_COOL_RATE,
  OVERHEAT_SHOW_THRESHOLD,
  POST_HIT_SPAWN_PAUSE_MAX,
  POST_HIT_SPAWN_PAUSE_MIN,
  RELOAD_DURATION,
  SNOWFALL_SPEED_FACTOR,
  TOTAL_DAYS,
  YARD_X_MAX,
  YARD_X_MIN,
  YARD_Z_BREACH,
  YARD_Z_FAR,
  YARD_Z_FENCE,
} from './config';
import {
  clampGroundPosition,
  computeEnemyStats,
  getLaneX,
  getWaveProfile,
  LANE_COUNT,
  pickLeastCrowdedLane,
  pickWaveSpawnSpec,
} from './waves';
import type {
  EnemyEntity,
  EnemyKind,
  EnemyVariant,
  GamePhase,
  HudSnapshot,
  UpgradeDef,
  UpgradeId,
  UpgradeModifiers,
} from './types';
import {
  applyUpgradeEffect,
  createDefaultModifiers,
  pickRandomUpgrades,
} from './upgrades';
import { createPS1Textures, type PS1Textures } from '../graphics/textures';
import { PS1PostProcessor } from '../graphics/postprocess';
import { SnowTrackCanvas } from '../graphics/snowTracks';
import { buildYard, type YardObjects } from '../models/YardBuilder';
import { animateEnemy, buildEnemyRig } from '../models/EnemyModels';
import { SoundEngine } from '../audio/SoundEngine';

interface Tracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  isFirework?: boolean;
}

interface FireworkRocket {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  fuse: number;
  color: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onHpLossFlash: (segIndex: number) => void;
  onScreenFlash: (kind: 'damage' | 'emp' | 'heavy') => void;
  onShopOpen: (coins: number, choices: UpgradeDef[]) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

export class GameEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private post: PS1PostProcessor;
  private textures: PS1Textures;
  private tracks: SnowTrackCanvas;
  private yard: YardObjects;
  private sound = new SoundEngine();

  private rafId = 0;
  private lastTs = 0;
  private clockTime = 0;
  private running = false;

  // Game State
  private phase: GamePhase = 'connect';
  private dayIndex = 0; // 0..6 (Day 5 is idx 4, Day 7 is idx 6)
  private hp = BASE_MAX_HP;
  private maxHp = BASE_MAX_HP;
  private coins = 0;
  private waveTimer = 0;
  private spawnTimer = 0;
  private spawnPauseTimer = 0; // 5-7s hidden pause after taking damage

  // Weapon state
  private ammo = BASE_MAGAZINE_SIZE;
  private reloading = false;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private heat = 0; // 0..1
  private overheated = false;
  private overheatBarVisible = false;
  private heavyAmmo = 0;
  private doubleBarrelActive = false;
  private jammerReady = false;
  private jammerTimer = 0;
  private muzzleTimer = 0;
  private turretRecoil = 0;
  private teslaTimer = 0;
  private shockTickTimer = 0;
  private aaCounter = 0;
  private aaCooldown = 0;
  private aaFlashTimer = 0;
  private teslaFlashTimer = 0;

  // Entities
  private nextEnemyId = 1;
  private enemies: EnemyEntity[] = [];
  private lockedEnemyId: number | null = null;
  private tracers: Tracer[] = [];
  private particles: Particle[] = [];
  private rockets: FireworkRocket[] = [];
  private fireworkTimer = 0;
  private victoryDelay = 0;
  private bossSpawned = false;

  // Upgrades
  private ownedUpgrades = new Set<UpgradeId>();
  private mods: UpgradeModifiers = createDefaultModifiers();
  private shopChoices: UpgradeDef[] = [];

  // Visual effects
  private glitchStrength = 0;
  private staticIntensity = 0;
  private empVisual = 0;
  private shakeIntensity = 0;
  private snowRefillTimer = 0;
  private nightBlend = 0;
  private duskBlend = 0;
  private irBlend = 0;
  private nightTransitionElapsed = 0;
  private nightTransitionActive = false;
  private irClickedForNight = false;
  private irPulse = 0;
  private flyingSpawnedThisShift = 0;
  private shiftSpawnCount = 0;
  private fenceCrackCooldown = 0;

  // Input (strict mouse vs touch separation)
  private pointerNdc = new THREE.Vector2(0, 0);
  private pointerPx = { x: 0, y: 0 };
  private isFiring = false;
  private isTouchDevice =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(pointer: coarse)').matches === true;
  private activeTouchId: number | null = null;
  private lastTouchTapTime = 0;
  private lastTouchTapPos = { x: 0, y: 0 };
  private raycaster = new THREE.Raycaster();
  private aimGroundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmpVec3 = new THREE.Vector3();
  private tmpBox = new THREE.Box3();
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

  constructor(
    private canvas: HTMLCanvasElement,
    private callbacks: EngineCallbacks
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true, // allows clean screenshot captures
    });
    this.renderer.setPixelRatio(1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.2, 85);
    this.camera.position.set(CAMERA_POS.x, CAMERA_POS.y, CAMERA_POS.z);
    this.camera.lookAt(CAMERA_LOOK_AT.x, CAMERA_LOOK_AT.y, CAMERA_LOOK_AT.z);

    this.textures = createPS1Textures();
    this.tracks = new SnowTrackCanvas(512);
    this.yard = buildYard(this.scene, this.textures, this.tracks);
    this.post = new PS1PostProcessor(this.renderer);

    this.resize();
    this.bindEvents();
    this.updateDecorationsAndProps();
    this.emitHud();
    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);
    window.visualViewport?.addEventListener('resize', this.resize);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
  }

  public dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.visualViewport?.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    this.post.dispose();
    this.renderer.dispose();
  }

  private resize = (): void => {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.resize(w, h);
  };

  /**
   * Projects a 3D world point onto DOM viewport pixels accounting for BOTH
   * the actual canvas bounding box (mobile safe areas / toolbars) AND the
   * barrel distortion inside the CCTV post-processing shader!
   */
  private projectWorldToScreen(worldPos: THREE.Vector3): { x: number; y: number; inFront: boolean } {
    const v = this.tmpVec3.copy(worldPos).project(this.camera);
    const inFront = v.z >= -1 && v.z <= 1;
    // Rendered UV inside the low-res target (bottom-up 0..1)
    const uvX = v.x * 0.5 + 0.5;
    const uvY = v.y * 0.5 + 0.5;
    // Inverse approximation of shader: uv = vUv + (vUv*2-1)*(r2*0.022)
    const cx = uvX * 2 - 1;
    const cy = uvY * 2 - 1;
    const r2 = cx * cx + cy * cy;
    const screenUvX = uvX - cx * (r2 * 0.022);
    const screenUvY = uvY - cy * (r2 * 0.022);

    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + screenUvX * rect.width,
      y: rect.top + (1 - screenUvY) * rect.height,
      inFront,
    };
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private updatePointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerPx.x = clientX;
    this.pointerPx.y = clientY;
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.activeTouchId !== null && e.pointerId !== this.activeTouchId) return;
      this.updatePointer(e.clientX, e.clientY);
      return;
    }
    this.updatePointer(e.clientX, e.clientY);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.phase !== 'day' && this.phase !== 'night') return;

    if (e.pointerType === 'touch') {
      e.preventDefault();
      this.isTouchDevice = true;
      this.updatePointer(e.clientX, e.clientY);
      this.activeTouchId = e.pointerId;

      // Double-tap ONLY on touch devices -> lock/unlock target (never conflicts with mouse!)
      const now = performance.now();
      const dtTap = now - this.lastTouchTapTime;
      const distTap = Math.hypot(
        e.clientX - this.lastTouchTapPos.x,
        e.clientY - this.lastTouchTapPos.y
      );
      if (dtTap <= 320 && distTap <= 54) {
        this.tryLockTargetAtPointer(86);
        this.lastTouchTapTime = 0; // reset so triple-tap doesn't double-toggle
      } else {
        this.lastTouchTapTime = now;
        this.lastTouchTapPos.x = e.clientX;
        this.lastTouchTapPos.y = e.clientY;
      }

      this.isFiring = true;
      return;
    }

    // Desktop mouse: right-click locks target, left-click/hold fires
    this.updatePointer(e.clientX, e.clientY);
    if (e.button === 2) {
      e.preventDefault();
      this.tryLockTargetAtPointer(64);
    } else if (e.button === 0) {
      this.isFiring = true;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.activeTouchId === null || e.pointerId === this.activeTouchId) {
        this.activeTouchId = null;
        this.isFiring = false;
      }
      return;
    }
    if (e.button === 0) {
      this.isFiring = false;
    }
  };

  public triggerHeavyRifle(): void {
    if (this.phase !== 'day' && this.phase !== 'night') return;
    this.fireHeavyRifle();
  }

  public triggerJammerAction(): void {
    if (this.phase !== 'day' && this.phase !== 'night') return;
    this.triggerJammer();
  }

  public triggerReloadOrPurge(): void {
    if (this.phase !== 'day' && this.phase !== 'night') return;
    if (this.mods.thermalPurge && this.heat > 0.25) {
      this.heat = Math.max(0, this.heat - 0.6);
      if (this.overheated && this.heat < 0.35) this.overheated = false;
      this.sound.playOverheat();
    } else if (!this.reloading && this.ammo < this.getMaxAmmo()) {
      this.startReload();
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'day' && this.phase !== 'night') return;
    if (e.code === 'Space') {
      e.preventDefault();
      this.fireHeavyRifle();
    } else if (e.code === 'KeyE') {
      this.triggerJammer();
    } else if (e.code === 'KeyR') {
      if (this.mods.thermalPurge && this.heat > 0.25) {
        this.heat = Math.max(0, this.heat - 0.6);
        if (this.overheated && this.heat < 0.35) this.overheated = false;
        this.sound.playOverheat();
      } else if (!this.reloading && this.ammo < this.getMaxAmmo()) {
        this.startReload();
      }
    }
  };

  // ---- Public API ----
  public connectCamera(): void {
    this.sound.unlock();
    this.resetRun();
    this.beginShift(0, 'day');
  }

  public restartRun(): void {
    this.sound.unlock();
    this.resetRun();
    this.beginShift(0, 'day');
  }

  public getPointerPx(): { x: number; y: number } {
    return this.pointerPx;
  }

  public buyUpgrade(id: UpgradeId): void {
    if (this.phase !== 'shop') return;
    const def = this.shopChoices.find((u) => u.id === id);
    if (!def || this.coins < def.price) return;

    this.coins -= def.price;
    this.ownedUpgrades.add(id);
    applyUpgradeEffect(id, this.mods);

    if (id === 'welded_armor') {
      this.hp = Math.min(this.maxHp, this.hp + 1);
    }

    this.updateDecorationsAndProps();
    this.beginShift(this.dayIndex + 1, 'day');
  }

  public skipShop(): void {
    if (this.phase !== 'shop') return;
    if (this.hp < this.maxHp) {
      this.hp += 1;
    }
    this.beginShift(this.dayIndex + 1, 'day');
  }

  private resetRun(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
    }
    this.enemies = [];
    this.lockedEnemyId = null;
    this.clearEffects();

    this.ownedUpgrades.clear();
    this.mods = createDefaultModifiers();
    this.dayIndex = 0;
    this.hp = BASE_MAX_HP;
    this.maxHp = BASE_MAX_HP;
    this.coins = 0;
    this.heat = 0;
    this.overheated = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.staticIntensity = 0;
    this.glitchStrength = 0;
    this.empVisual = 0;
    this.bossSpawned = false;
    this.victoryDelay = 0;
    this.isFiring = false;
    this.tracks.reset(false);
    this.updateDecorationsAndProps();
  }

  private clearEffects(): void {
    for (const tr of this.tracers) this.scene.remove(tr.line);
    this.tracers = [];
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.rockets = [];
  }

  private getMaxAmmo(): number {
    const dbl = this.doubleBarrelActive ? 2 : 1;
    return Math.round((BASE_MAGAZINE_SIZE + this.mods.magBonus) * this.mods.magMult * dbl);
  }

  private updateDecorationsAndProps(): void {
    this.yard.decorationsGroup.visible = this.dayIndex >= 4;
    this.yard.heavyDriftsGroup.visible = this.mods.snowfall;
    this.yard.steelFenceGroup.visible = this.mods.fenceSlow;
    this.yard.shockMeshGroup.visible = this.mods.shockMesh;
    this.yard.baitGroup.visible = this.mods.animalBait;
    this.yard.aaTurretGroup.visible = this.mods.aaTurret;
    this.yard.turretBarrelSecond.visible = this.doubleBarrelActive;
    this.yard.turretBarrelHeavy.visible = this.mods.heavyRifle;
    this.yard.laserLine.visible = this.mods.laserSight && (this.phase === 'day' || this.phase === 'night');
    this.yard.setTimeOfDay(this.duskBlend, this.irBlend, this.mods.floodlight, this.mods.irAmplifier);
  }

  private beginShift(dayIndex: number, phase: 'day' | 'night', instantNight = false): void {
    this.dayIndex = Math.max(0, Math.min(TOTAL_DAYS - 1, dayIndex));
    this.phase = phase;
    const wave = getWaveProfile(this.dayIndex, phase === 'night');
    this.waveTimer = wave.duration;
    this.spawnTimer = phase === 'day' ? 0.55 : 0.45;
    this.spawnPauseTimer = 0;
    this.flyingSpawnedThisShift = 0;
    this.shiftSpawnCount = 0;

    // Refresh shift-based upgrades
    this.doubleBarrelActive = this.mods.doubleBarrel;
    this.heavyAmmo = this.mods.heavyRifle ? HEAVY_RIFLE_SHOTS_PER_SHIFT : 0;
    this.jammerReady = this.mods.jammer;
    this.jammerTimer = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.heat = 0;
    this.overheated = false;
    this.ammo = this.getMaxAmmo();
    this.bossSpawned = false;

    if (phase === 'day') {
      this.nightTransitionActive = false;
      this.nightTransitionElapsed = 0;
      this.irClickedForNight = false;
      this.duskBlend = 0;
      this.irBlend = 0;
      this.nightBlend = 0;
      this.irPulse = 0;

      // Restore all 5 breakable back fence panels every morning!
      const fenceHp = BASE_FENCE_SECTION_HP * (this.mods.fenceSlow ? 2.0 : 1.0);
      this.yard.resetFence(fenceHp);

      // Fresh morning snowfall overlay
      if (this.mods.snowfall) {
        this.tracks.gentlyFillSnow(0.32);
      } else {
        this.tracks.gentlyFillSnow(0.14);
      }
      // Morning tripwires
      for (const tw of this.yard.tripwires) {
        tw.active = this.mods.tripwires;
        tw.mesh.visible = tw.active;
      }
      // Morning bear traps
      for (let i = 0; i < this.yard.bearTraps.length; i++) {
        const bt = this.yard.bearTraps[i];
        bt.active = i < this.mods.bearTraps;
        bt.mesh.visible = bt.active;
      }
      // Any snowman that reached 3 segments activates and attacks this morning!
      for (const e of this.enemies) {
        if (e.kind === 'snowman' && !e.dead && e.snowmanSegments >= 3 && !e.snowmanActive) {
          e.snowmanActive = true;
          e.isSnowmanSite = false;
          e.hp = ENEMY_STATS.snowman.hp;
          e.maxHp = ENEMY_STATS.snowman.hp;
          e.speed = e.baseSpeed;
        }
      }
    } else {
      if (instantNight) {
        this.nightTransitionActive = false;
        this.nightTransitionElapsed = NIGHT_TRANSITION_DURATION;
        this.irClickedForNight = true;
        this.duskBlend = 1;
        this.irBlend = 1;
        this.nightBlend = 1;
        this.irPulse = 0;
      } else {
        // Smooth 5-second CCTV dusk -> IR-cut filter click-in transition!
        this.nightTransitionActive = true;
        this.nightTransitionElapsed = 0;
        this.irClickedForNight = false;
        this.duskBlend = 0;
        this.irBlend = 0;
        this.nightBlend = 0;
        this.irPulse = 0;
        this.spawnPauseTimer = 3.5; // brief breathing room while dusk fades in
      }
      // Night starts: spawn snowman sites & grow existing ones
      this.growOrSpawnNightSnowmen();
      // Day 7 Night: Final Boss Christmas Tree!
      if (this.dayIndex === TOTAL_DAYS - 1) {
        this.spawnBossTree();
      }
    }

    this.updateDecorationsAndProps();
    this.callbacks.onPhaseChange(this.phase);
    this.emitHud();
  }

  private growOrSpawnNightSnowmen(): void {
    const segGain = this.mods.nightSnowmanBoost; // 1 normal, 2 with Snowfall
    // Advance existing incomplete snowmen
    for (const e of this.enemies) {
      if (e.kind === 'snowman' && !e.dead && !e.snowmanActive) {
        e.snowmanSegments = Math.min(3, e.snowmanSegments + segGain);
        e.hp = 15 * e.snowmanSegments;
        e.maxHp = Math.max(e.maxHp, e.hp);
      }
    }
    // Spawn 1–2 new snowman building sites strictly in clear yard space
    const newSites = this.dayIndex >= 3 ? 2 : 1;
    const activeSites = this.enemies.filter((e) => e.kind === 'snowman' && !e.dead && !e.snowmanActive).length;
    for (let i = 0; i < newSites && activeSites + i < 4; i++) {
      const sz = -14.2 - Math.random() * 9.5;
      const sx = clampGroundPosition((Math.random() - 0.5) * 7.6, sz, 0.7);
      this.spawnEnemy('snowman', 'normal', sx, sz, segGain);
    }
  }

  private spawnBossTree(): void {
    if (this.bossSpawned) return;
    this.bossSpawned = true;
    const boss = this.spawnEnemy('boss_tree', 'large', 0, -20.5);
    boss.pos.y = 0;
    this.shakeIntensity = 0.25;
    this.glitchStrength = 0.05;
    this.sound.playExplosion();
  }

  private resolveEnemyIdFromObject(obj: THREE.Object3D | null): number | null {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (typeof cur.userData.enemyId === 'number') {
        return cur.userData.enemyId;
      }
      cur = cur.parent;
    }
    return null;
  }

  private tryLockTargetAtPointer(assistPx = 64): void {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const living = this.enemies.filter((e) => !e.dead);
    const targets: THREE.Object3D[] = [];
    for (const e of living) targets.push(e.rig.root);

    const hits = this.raycaster.intersectObjects(targets, true);
    // Prefer smaller / closer front enemies when overlapping a giant bear/tree hitbox!
    const uniqueHits: { entity: EnemyEntity; dist: number }[] = [];
    const seen = new Set<number>();
    for (const h of hits) {
      const id = this.resolveEnemyIdFromObject(h.object);
      if (id !== null && !seen.has(id)) {
        const ent = living.find((e) => e.id === id);
        if (ent) {
          seen.add(id);
          uniqueHits.push({ entity: ent, dist: h.distance });
        }
      }
    }
    uniqueHits.sort((a, b) => {
      const aSmall = a.entity.rig.width < 1.15 ? 0 : 1;
      const bSmall = b.entity.rig.width < 1.15 ? 0 : 1;
      if (Math.abs(a.dist - b.dist) < 2.5 && aSmall !== bSmall) return aSmall - bSmall;
      return a.dist - b.dist;
    });

    let foundId: number | null = uniqueHits[0]?.entity.id ?? null;

    // Generous screen-space assist using exact distorted CCTV projection
    if (foundId === null) {
      let bestDist = assistPx;
      for (const e of living) {
        const center = new THREE.Vector3(
          e.pos.x,
          e.flying ? e.pos.y : e.pos.y + e.rig.height * 0.5,
          e.pos.z
        );
        const pt = this.projectWorldToScreen(center);
        if (!pt.inFront) continue;
        const d = Math.hypot(pt.x - this.pointerPx.x, pt.y - this.pointerPx.y);
        if (d < bestDist) {
          bestDist = d;
          foundId = e.id;
        }
      }
    }

    if (foundId !== null) {
      this.lockedEnemyId = foundId;
      this.sound.playLockBeep();
    } else {
      this.lockedEnemyId = null;
    }
  }

  private getLockedEnemy(): EnemyEntity | null {
    if (this.lockedEnemyId === null) return null;
    const e = this.enemies.find((en) => en.id === this.lockedEnemyId && !en.dead);
    if (!e) {
      this.lockedEnemyId = null;
      return null;
    }
    return e;
  }

  private getAimPoint(): { point: THREE.Vector3; enemy: EnemyEntity | null } {
    const locked = this.getLockedEnemy();
    if (locked) {
      const p = locked.pos.clone();
      p.y += locked.flying ? 0 : locked.rig.height * 0.55;
      return { point: p, enemy: locked };
    }

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const living = this.enemies.filter((e) => !e.dead);
    const roots = living.map((e) => e.rig.root);
    const hits = this.raycaster.intersectObjects(roots, true);
    for (const h of hits) {
      const id = this.resolveEnemyIdFromObject(h.object);
      if (id !== null) {
        const e = living.find((en) => en.id === id);
        if (e) {
          return { point: h.point.clone(), enemy: e };
        }
      }
    }

    const hitGround = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.aimGroundPlane, hitGround)) {
      hitGround.z = Math.max(-34, Math.min(-2, hitGround.z));
      hitGround.x = Math.max(-14, Math.min(14, hitGround.x));
      hitGround.y = Math.max(0.2, hitGround.y);
      return { point: hitGround, enemy: null };
    }

    const fallback = this.raycaster.ray.origin.clone().addScaledVector(this.raycaster.ray.direction, 22);
    return { point: fallback, enemy: null };
  }

  private startReload(): void {
    if (this.reloading) return;
    this.reloading = true;
    this.reloadTimer = 0;
    this.doubleBarrelActive = false; // Double barrel ends upon reload!
    this.yard.turretBarrelSecond.visible = false;
    this.sound.playReloadStart();
  }

  private fireBullet(): void {
    if (this.reloading || this.overheated) return;
    if (this.ammo <= 0) {
      this.startReload();
      return;
    }

    const pellets = this.doubleBarrelActive ? 2 : 1;
    const spent = Math.min(this.ammo, pellets);
    this.ammo -= spent;

    // Heat buildup: 150 continuous shots => overheat
    this.heat = Math.min(1, this.heat + (spent * this.mods.heatRateMult) / OVERHEAT_BULLETS);
    if (this.heat >= 1) {
      this.overheated = true;
      this.sound.playOverheat();
    }

    const { point, enemy } = this.getAimPoint();
    this.aimTurretAt(point);
    const muzzleWorld = this.getMuzzleWorldPos();
    this.yard.muzzleFlash.visible = true;
    this.muzzleTimer = 0.045;
    this.turretRecoil = 0.14;

    this.sound.playShot(this.doubleBarrelActive);

    // Slight spread when firing unlocked
    const spread = enemy && this.lockedEnemyId === enemy.id ? 0.05 : 0.18;
    const hitPoint = point.clone();
    hitPoint.x += (Math.random() - 0.5) * spread;
    hitPoint.y += (Math.random() - 0.5) * spread;

    this.spawnTracer(muzzleWorld, hitPoint, this.doubleBarrelActive ? 0xffaa44 : 0xffe896, 0.07);

    if (enemy) {
      let dmg = spent * this.mods.damageMult;
      if (this.lockedEnemyId === enemy.id) dmg *= this.mods.lockDamageMult;
      if (enemy.variant === 'large' || enemy.kind === 'boss_tree') dmg *= this.mods.largeDamageBonus;
      if (enemy.variant === 'fast') dmg *= this.mods.fastDamageBonus;
      if (this.mods.flamerNozzle) {
        enemy.burnTimer = 3.5;
        if (enemy.kind === 'spruce' || enemy.kind === 'snowman' || enemy.kind === 'boss_tree') {
          dmg *= 1.3;
        }
      }
      this.damageEnemy(enemy, dmg, 'bullet');

      // Explosive splash
      if (this.mods.splashRadius > 0) {
        this.spawnBurst(hitPoint, 0xff8833, 5, 4.5);
        for (const other of this.enemies) {
          if (other.id !== enemy.id && !other.dead && other.pos.distanceTo(enemy.pos) <= this.mods.splashRadius) {
            this.damageEnemy(other, dmg * this.mods.splashDamageRatio, 'splash');
          }
        }
      }
    } else {
      this.spawnBurst(hitPoint, 0xdce8f4, 3, 2.5);
    }

    if (this.ammo <= 0) {
      this.startReload();
    }
  }

  private fireHeavyRifle(): void {
    if (!this.mods.heavyRifle || this.heavyAmmo <= 0) return;
    this.heavyAmmo -= 1;

    const { point, enemy } = this.getAimPoint();
    this.aimTurretAt(point);
    const muzzleWorld = this.getMuzzleWorldPos();
    this.turretRecoil = 0.28;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
    this.callbacks.onScreenFlash('heavy');
    this.sound.playHeavyShot();

    const dir = point.clone().sub(muzzleWorld).normalize();
    const farPoint = muzzleWorld.clone().addScaledVector(dir, 36);
    this.spawnTracer(muzzleWorld, farPoint, 0xfff088, 0.28);

    // Collect enemies near the line of fire (prefer locked enemy first)
    const ray = new THREE.Ray(muzzleWorld, dir);
    const candidates = this.enemies
      .filter((e) => !e.dead)
      .map((e) => {
        const c = e.pos.clone();
        c.y += e.flying ? 0 : e.rig.height * 0.5;
        const distToRay = ray.distanceToPoint(c);
        const distFromCam = c.distanceTo(muzzleWorld);
        return { e, distToRay, distFromCam, isLocked: e.id === enemy?.id };
      })
      .filter((item) => item.isLocked || item.distToRay < Math.max(1.35, item.e.rig.width * 0.9))
      .sort((a, b) => (a.isLocked ? -1 : b.isLocked ? 1 : a.distFromCam - b.distFromCam));

    // Kills 3 normal OR 2 large mobs in a line (95 dmg to Boss)
    let budget = 6; // normal = 2, large = 3 => 3 normal (6) or 2 large (6)
    for (const item of candidates) {
      if (budget <= 0) break;
      const e = item.e;
      if (e.kind === 'boss_tree') {
        this.damageEnemy(e, HEAVY_RIFLE_BOSS_DAMAGE, 'heavy');
        this.spawnBurst(e.pos.clone().add(new THREE.Vector3(0, 2.5, 0)), 0xffdd55, 14, 7.5);
        budget -= 3;
      } else if (e.variant === 'large' || e.kind === 'bear' || e.kind === 'spruce') {
        this.damageEnemy(e, Math.max(e.maxHp, 100), 'heavy');
        budget -= 3;
      } else {
        this.damageEnemy(e, Math.max(e.maxHp, 60), 'heavy');
        budget -= 2;
      }
    }
  }

  private triggerJammer(): void {
    if (!this.mods.jammer || !this.jammerReady) return;
    this.jammerReady = false;
    this.jammerTimer = JAMMER_SLOW_DURATION;
    this.empVisual = 1.0;
    this.glitchStrength = 0.09;
    this.callbacks.onScreenFlash('emp');
    this.sound.playEmp();

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.kind === 'quadcopter') {
        this.spawnBurst(e.pos.clone(), 0x66e0ff, 12, 6);
        this.damageEnemy(e, e.hp + 10, 'emp');
      } else {
        e.stunTimer = Math.max(e.stunTimer, 1.2);
      }
    }
  }

  private aimTurretAt(target: THREE.Vector3): void {
    this.yard.turretHead.lookAt(target.x, target.y, target.z);
    this.yard.turretHead.updateMatrixWorld(true);
  }

  private getMuzzleWorldPos(): THREE.Vector3 {
    this.yard.muzzleFlash.getWorldPosition(this.tmpVec3);
    return this.tmpVec3.clone();
  }

  private damageEnemy(e: EnemyEntity, amount: number, source: string): void {
    if (e.dead || amount <= 0) return;

    e.hp = Math.max(0, e.hp - amount);
    e.hitFlash = 1.0;

    // Snow/splinter feedback particles
    const hitPos = e.pos.clone();
    hitPos.y += e.flying ? 0 : e.rig.height * 0.55;
    const pColor =
      e.kind === 'boss_tree' || e.kind === 'spruce'
        ? (Math.random() > 0.35 ? 0x2f6a3b : 0xffd242)
        : e.kind === 'snowman'
          ? 0xf0f7ff
          : e.kind === 'quadcopter'
            ? 0xffbb44
            : 0x9c2828;
    if (source === 'bullet') {
      this.spawnBurst(hitPos, pColor, 2, 3.2);
    } else if (source === 'heavy' || source === 'explosion') {
      this.spawnBurst(hitPos, 0xffaa33, 12, 6.8);
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    if (e.dead) return;
    e.dead = true;
    e.deathTimer = 0;
    if (this.lockedEnemyId === e.id) {
      this.lockedEnemyId = null;
    }

    const coinGain = Math.round(e.reward * this.mods.coinMult);
    this.coins += coinGain;
    this.sound.playKill();

    const burstPos = e.pos.clone();
    burstPos.y += e.flying ? 0 : e.rig.height * 0.5;
    const color =
      e.kind === 'snowman'
        ? 0xf2f8ff
        : e.kind === 'quadcopter'
          ? 0xff9933
          : e.kind === 'boss_tree'
            ? 0xffd842
            : 0xb02e2e;
    this.spawnBurst(burstPos, color, e.kind === 'boss_tree' ? 42 : 11, e.kind === 'boss_tree' ? 11 : 5.2);

    // Shrapnel turret upgrade
    if (this.mods.shrapnelTurret && e.kind !== 'boss_tree') {
      for (const other of this.enemies) {
        if (!other.dead && other.id !== e.id && other.pos.distanceTo(e.pos) <= 2.8) {
          this.damageEnemy(other, 14, 'shrapnel');
        }
      }
    }

    // Final Boss Victory!
    if (e.kind === 'boss_tree') {
      this.onBossDefeated();
    }
  }

  private onBossDefeated(): void {
    this.phase = 'victory';
    this.isFiring = false;
    this.lockedEnemyId = null;
    this.fireworkTimer = 0.05;
    this.victoryDelay = 0;
    this.sound.playExplosion();

    // Clear surviving escorts
    for (const e of this.enemies) {
      if (!e.dead && e.kind !== 'boss_tree') {
        e.dead = true;
        e.deathTimer = 0;
      }
    }

    // Immediate celebratory salvo
    for (let i = 0; i < 4; i++) {
      this.launchFirework();
    }
    this.callbacks.onPhaseChange('victory');
    this.emitHud();
  }

  private takePlayerDamage(breacher: EnemyEntity): void {
    if (this.phase !== 'day' && this.phase !== 'night') return;

    const prevHp = this.hp;
    this.hp = Math.max(0, this.hp - 1);
    const lostSeg = Math.max(0, prevHp - 1);

    this.callbacks.onHpLossFlash(lostSeg);
    this.callbacks.onScreenFlash('damage');
    this.sound.playDamage();
    this.glitchStrength = 0.14;
    this.shakeIntensity = 0.35;

    // Knock ALL active enemies back down the yard!
    const kb = KNOCKBACK_DISTANCE * this.mods.knockbackMult;
    for (const e of this.enemies) {
      if (e.dead || e.isSnowmanSite) continue;
      e.pos.z = Math.max(YARD_Z_FAR + 1.5, e.pos.z - kb);
      e.stunTimer = Math.max(e.stunTimer, this.mods.flarePods ? 3.5 : 1.0);
      if (e.flying) {
        e.pos.z = Math.max(YARD_Z_FAR + 1.5, e.pos.z - kb * 0.6);
      } else {
        this.tracks.stampFootprint(e.pos.x, e.pos.z, 'drag', 0);
      }
    }
    // Keep breacher definitely pushed back
    if (!breacher.dead) {
      breacher.pos.z = Math.min(breacher.pos.z, -16.5);
    }

    // Hidden spawn pause 5-7 seconds (+ upgrade bonus)
    const minP = POST_HIT_SPAWN_PAUSE_MIN;
    const maxP = POST_HIT_SPAWN_PAUSE_MAX;
    this.spawnPauseTimer = minP + Math.random() * (maxP - minP) + this.mods.postHitPauseBonus;

    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.isFiring = false;
      this.lockedEnemyId = null;
      this.callbacks.onPhaseChange('gameover');
    }
    this.emitHud();
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, color: number, maxLife: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: maxLife, maxLife });
  }

  private spawnBurst(pos: THREE.Vector3, color: number, count: number, speed: number, isFirework = false): void {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      if (isFirework) mesh.scale.setScalar(1.35);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 - (isFirework ? 0.2 : 0),
        (Math.random() - 0.5) * 2
      )
        .normalize()
        .multiplyScalar(speed * (0.45 + Math.random() * 0.7));
      if (isFirework) vel.y += 2.0;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel,
        life: isFirework ? 1.1 + Math.random() * 0.6 : 0.35 + Math.random() * 0.3,
        maxLife: isFirework ? 1.5 : 0.6,
        gravity: isFirework ? 5.5 : 14.0,
        isFirework,
      });
    }
  }

  private launchFirework(): void {
    const colors = [0xff3344, 0x33ff77, 0xffdd33, 0x44ccff, 0xff55ee, 0xffffff];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const mesh = new THREE.Mesh(
      this.particleGeo,
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.scale.setScalar(1.8);
    mesh.position.set((Math.random() - 0.5) * 12, 1.2, -18 - Math.random() * 6);
    this.scene.add(mesh);
    this.rockets.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 7.2 + Math.random() * 2.5, (Math.random() - 0.5) * 1.0),
      fuse: 0.42 + Math.random() * 0.28,
      color,
    });
  }

  private getActiveLaneCounts(): number[] {
    const counts = new Array(LANE_COUNT).fill(0);
    for (const e of this.enemies) {
      if (!e.dead && !e.isSnowmanSite && e.kind !== 'boss_tree') {
        counts[e.laneIndex] = (counts[e.laneIndex] ?? 0) + 1;
      }
    }
    return counts;
  }

  private getActiveHeavyCount(): number {
    let n = 0;
    for (const e of this.enemies) {
      if (!e.dead && (e.variant === 'large' || e.kind === 'bear' || e.kind === 'boss_tree')) {
        n += 1;
      }
    }
    return n;
  }

  private spawnEnemy(
    kind: EnemyKind,
    variant: EnemyVariant = 'normal',
    overrideX?: number,
    overrideZ?: number,
    snowmanSegs = 1,
    overrideLane?: number
  ): EnemyEntity {
    const id = this.nextEnemyId++;
    const computed = computeEnemyStats(kind, variant, snowmanSegs);
    const isSite = kind === 'snowman' && snowmanSegs < 3;
    const laneIndex =
      overrideLane !== undefined
        ? overrideLane
        : kind === 'boss_tree'
          ? 2
          : pickLeastCrowdedLane(this.getActiveLaneCounts());

    const rig = buildEnemyRig(id, kind, variant, this.textures);
    const z = overrideZ !== undefined ? overrideZ : YARD_Z_FAR + Math.random() * 2.8;
    const x =
      overrideX !== undefined
        ? overrideX
        : Math.max(
            YARD_X_MIN + 0.6,
            Math.min(YARD_X_MAX - 0.6, getLaneX(laneIndex, z) + (Math.random() - 0.5) * 0.65)
          );
    const y = computed.flying ? 2.9 + Math.random() * 1.9 : 0;
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);

    const ent: EnemyEntity = {
      id,
      kind,
      variant,
      hp: computed.hp,
      maxHp: computed.hp,
      baseSpeed: computed.speed,
      speed: computed.speed,
      reward: computed.reward,
      flying: computed.flying,
      isSnowmanSite: isSite,
      snowmanSegments: kind === 'snowman' ? snowmanSegs : 0,
      snowmanActive: kind === 'snowman' && !isSite,
      laneIndex,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(),
      animTime: Math.random() * 10,
      hitFlash: 0,
      stunTimer: 0,
      burnTimer: 0,
      burnTick: 0,
      footprintAccum: 0,
      footprintSide: 1,
      swaySeed: Math.random() * Math.PI * 2,
      dead: false,
      deathTimer: 0,
      rig,
    };

    // Apply AA flak rule (shoots down 2/3 of flying targets!)
    if (ent.flying && this.mods.aaTurret) {
      this.aaCounter = (this.aaCounter + 1) % 3;
      ent.aaTargeted = this.aaCounter !== 0; // 2 out of 3!
    }

    this.enemies.push(ent);
    return ent;
  }

  private startLoop(): void {
    this.running = true;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.post.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.clockTime += dt;
    this.yard.updateDecorLights(this.clockTime);
    this.yard.updateSnow(dt, this.mods.snowfall);

    // Smooth 5-second CCTV dusk -> mechanical IR-cut click-in -> expressive night vision
    if (this.phase === 'night' && this.nightTransitionActive) {
      this.nightTransitionElapsed += dt;
      const dur = NIGHT_TRANSITION_DURATION;
      const duskPhaseEnd = dur * 0.68; // 0..3.4s dusk darkening
      if (this.nightTransitionElapsed <= duskPhaseEnd) {
        this.duskBlend = Math.min(1, this.nightTransitionElapsed / duskPhaseEnd);
        this.irBlend = 0;
        this.nightBlend = 0;
      } else {
        if (!this.irClickedForNight) {
          this.irClickedForNight = true;
          this.irPulse = 1.0;
          this.glitchStrength = Math.max(this.glitchStrength, 0.085);
          this.sound.playIrClick();
        }
        this.duskBlend = 1;
        const irK = Math.min(1, (this.nightTransitionElapsed - duskPhaseEnd) / (dur - duskPhaseEnd));
        this.irBlend = irK;
        this.nightBlend = irK;
        if (irK >= 1) {
          this.nightTransitionActive = false;
        }
      }
      this.yard.setTimeOfDay(this.duskBlend, this.irBlend, this.mods.floodlight, this.mods.irAmplifier);
    }

    this.irPulse = Math.max(0, this.irPulse - dt * 2.2);
    this.fenceCrackCooldown = Math.max(0, this.fenceCrackCooldown - dt);
    this.yard.updateFenceVisuals(dt);

    // Game Over static ramp
    if (this.phase === 'gameover') {
      this.staticIntensity = Math.min(1, this.staticIntensity + dt * 1.15);
    } else {
      this.staticIntensity = Math.max(0, this.staticIntensity - dt * 2.5);
    }

    this.glitchStrength = Math.max(0, this.glitchStrength - dt * 0.32);
    this.empVisual = Math.max(0, this.empVisual - dt * 0.8);

    // Camera micro-shake on damage / heavy shot
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.5);
      this.camera.position.set(
        CAMERA_POS.x + (Math.random() - 0.5) * this.shakeIntensity,
        CAMERA_POS.y + (Math.random() - 0.5) * this.shakeIntensity,
        CAMERA_POS.z
      );
    } else {
      this.camera.position.set(CAMERA_POS.x, CAMERA_POS.y, CAMERA_POS.z);
    }

    // Update shader uniforms
    const u = this.post.material.uniforms;
    u.uTime.value = this.clockTime;
    u.uNight.value = this.nightBlend;
    u.uIrBoost.value = this.mods.irAmplifier ? 1 : 0;
    u.uIrPulse.value = this.irPulse;
    u.uGlitch.value = this.glitchStrength;
    u.uStatic.value = this.staticIntensity;
    u.uEmp.value = this.empVisual;

    // Gentle heavy snow accumulation
    if (this.mods.snowfall && (this.phase === 'day' || this.phase === 'night')) {
      this.snowRefillTimer += dt;
      if (this.snowRefillTimer > 2.2) {
        this.snowRefillTimer = 0;
        this.tracks.gentlyFillSnow(0.015);
      }
    }

    // Victory fireworks
    if (this.phase === 'victory') {
      this.victoryDelay += dt;
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0) {
        this.launchFirework();
        this.fireworkTimer = 0.42 + Math.random() * 0.45;
      }
    }

    // Active combat simulation
    if (this.phase === 'day' || this.phase === 'night') {
      this.updateCombat(dt);
    }

    this.updateEffects(dt);
    this.updateEnemies(dt);
    this.tracks.flush();
    this.emitHud();
  }

  private updateCombat(dt: number): void {
    // Wave clock
    this.waveTimer -= dt;
    if (this.spawnPauseTimer > 0) {
      this.spawnPauseTimer = Math.max(0, this.spawnPauseTimer - dt);
    }

    // Spawn enemies in balanced multi-lane packs with progressive flying budget
    const isNight = this.phase === 'night';
    const isBossNight = this.dayIndex === TOTAL_DAYS - 1 && isNight;
    const wave = getWaveProfile(this.dayIndex, isNight);
    if (this.waveTimer > 0 && this.spawnPauseTimer <= 0) {
      this.spawnTimer -= dt;
      const activeAlive = this.enemies.filter((e) => !e.dead && !e.isSnowmanSite).length;
      if (this.spawnTimer <= 0 && activeAlive < wave.maxAlive) {
        const currentHeavy = this.getActiveHeavyCount();
        const flyingLeft = Math.max(0, wave.flyingBudget - this.flyingSpawnedThisShift);
        const preferFlying = !isNight && this.shiftSpawnCount < (this.dayIndex >= 3 ? 2 : 1);
        const spec = pickWaveSpawnSpec(this.dayIndex, isNight, currentHeavy, wave.maxHeavy, Math.random, flyingLeft, preferFlying);
        const laneCounts = this.getActiveLaneCounts();
        const lane = pickLeastCrowdedLane(laneCounts);
        const spawned = this.spawnEnemy(spec.kind, spec.variant, undefined, undefined, 1, lane);
        this.shiftSpawnCount++;
        if (spawned.flying) this.flyingSpawnedThisShift++;

        // Occasionally spawn a second enemy in a DIFFERENT lane to form readable multi-lane packs
        if (
          activeAlive + 1 < wave.maxAlive &&
          Math.random() < wave.packChance
        ) {
          const lane2 = pickLeastCrowdedLane(this.getActiveLaneCounts(), [lane]);
          const fLeft2 = Math.max(0, wave.flyingBudget - this.flyingSpawnedThisShift);
          const spec2 = pickWaveSpawnSpec(this.dayIndex, isNight, this.getActiveHeavyCount(), wave.maxHeavy, Math.random, fLeft2, false);
          const s2 = this.spawnEnemy(spec2.kind, spec2.variant, undefined, YARD_Z_FAR + 0.6, 1, lane2);
          this.shiftSpawnCount++;
          if (s2.flying) this.flyingSpawnedThisShift++;
        }

        this.spawnTimer = wave.spawnInterval * (0.84 + Math.random() * 0.36);
      }
    }

    // Shift end check
    if (!isBossNight && this.waveTimer <= 0) {
      const remainingActive = this.enemies.filter((e) => !e.dead && !e.isSnowmanSite).length;
      if (remainingActive === 0 || this.waveTimer < -12) {
        if (this.phase === 'day') {
          this.beginShift(this.dayIndex, 'night');
        } else {
          // Night ended -> Open Upgrade Shop!
          this.phase = 'shop';
          this.isFiring = false;
          this.lockedEnemyId = null;
          this.shopChoices = pickRandomUpgrades(this.ownedUpgrades, 3);
          this.callbacks.onPhaseChange('shop');
          this.callbacks.onShopOpen(this.coins, this.shopChoices);
          return;
        }
      }
    }

    // Reload timer
    if (this.reloading) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= RELOAD_DURATION * this.mods.reloadMult) {
        this.reloading = false;
        this.reloadTimer = 0;
        this.ammo = this.getMaxAmmo();
        this.sound.playReloadDone();
      }
    }

    // Barrel heat & cooling
    const coolRate = this.overheated
      ? OVERHEAT_LOCKOUT_COOL_RATE * this.mods.coolRateMult
      : OVERHEAT_COOL_RATE * this.mods.coolRateMult;
    if (!this.isFiring || this.reloading || this.overheated) {
      this.heat = Math.max(0, this.heat - coolRate * dt);
      if (this.overheated && this.heat <= 0.14) {
        this.overheated = false;
      }
    } else {
      // slight ambient cooling even while firing so controlled bursts feel great
      this.heat = Math.max(0, this.heat - coolRate * 0.08 * dt);
    }

    // Barrel thermal glow
    if (this.heat > 0.55) {
      const t = (this.heat - 0.55) / 0.45;
      this.yard.turretBarrelMat.emissive.setRGB(t * 0.9, t * 0.25, t * 0.05);
    } else {
      this.yard.turretBarrelMat.emissive.setRGB(0, 0, 0);
    }

    // Firing loop (left-click hold burst)
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.isFiring && this.fireCooldown <= 0 && !this.reloading && !this.overheated) {
      this.fireBullet();
      this.fireCooldown = 1 / (BASE_FIRE_RATE * this.mods.fireRateMult);
    }

    // Jammer timer
    if (this.jammerTimer > 0) {
      this.jammerTimer = Math.max(0, this.jammerTimer - dt);
    } else if (this.jammerReady) {
      // Auto-trigger jammer if a quadcopter gets dangerously close
      const dangerDrone = this.enemies.find(
        (e) => !e.dead && e.kind === 'quadcopter' && e.pos.z > -7.5
      );
      if (dangerDrone) this.triggerJammer();
    }

    // Turret muzzle, barrel-only recoil & laser sight from real barrel tip!
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.yard.muzzleFlash.visible = false;
    }
    this.turretRecoil = Math.max(0, this.turretRecoil - dt * 1.4);
    this.yard.turretBarrelMain.position.z = 0.72 - this.turretRecoil * 0.38;
    this.yard.turretBarrelSecond.position.z = 0.70 - this.turretRecoil * 0.38;

    const aim = this.getAimPoint();
    this.aimTurretAt(aim.point);
    if (this.mods.laserSight) {
      const mPos = this.getMuzzleWorldPos();
      this.yard.laserLine.visible = true;
      const arr = (this.yard.laserLine.geometry.attributes.position as THREE.BufferAttribute)
        .array as Float32Array;
      arr[0] = mPos.x; arr[1] = mPos.y; arr[2] = mPos.z;
      arr[3] = aim.point.x; arr[4] = aim.point.y; arr[5] = aim.point.z;
      this.yard.laserLine.geometry.attributes.position.needsUpdate = true;
    } else {
      this.yard.laserLine.visible = false;
    }

    // AA Flak Turret (destroys 2/3 of flying targets!)
    if (this.mods.aaTurret) {
      this.aaCooldown = Math.max(0, this.aaCooldown - dt);
      if (this.aaFlashTimer > 0) {
        this.aaFlashTimer -= dt;
        if (this.aaFlashTimer <= 0) this.yard.aaFlash.visible = false;
      }
      if (this.aaCooldown <= 0) {
        const target = this.enemies.find(
          (e) => !e.dead && e.flying && e.aaTargeted && e.pos.z > -26
        );
        if (target) {
          this.aaCooldown = 1.35;
          this.yard.aaHead.lookAt(target.pos.x, target.pos.y, target.pos.z);
          this.yard.aaFlash.visible = true;
          this.aaFlashTimer = 0.08;
          this.sound.playAaFlak();
          this.spawnTracer(new THREE.Vector3(3.4, 2.0, -12.6), target.pos.clone(), 0xffe066, 0.14);
          this.damageEnemy(target, target.hp + 10, 'aa');
        }
      }
    }

    // Tesla Garland upgrade
    if (this.mods.teslaGarland) {
      this.teslaTimer -= dt;
      if (this.teslaFlashTimer > 0) {
        this.teslaFlashTimer -= dt;
        if (this.teslaFlashTimer <= 0) this.yard.teslaArcLine.visible = false;
      }
      if (this.teslaTimer <= 0) {
        const closest = this.enemies
          .filter((e) => !e.dead && !e.isSnowmanSite)
          .sort((a, b) => b.pos.z - a.pos.z)[0];
        if (closest) {
          this.teslaTimer = 2.5;
          const tPos = closest.pos.clone();
          tPos.y += closest.flying ? 0 : closest.rig.height * 0.6;
          const arr = (this.yard.teslaArcLine.geometry.attributes.position as THREE.BufferAttribute)
            .array as Float32Array;
          arr[0] = 0; arr[1] = 2.8; arr[2] = -1.7;
          arr[3] = tPos.x * 0.5 + (Math.random() - 0.5) * 1.4;
          arr[4] = 2.1 + Math.random() * 0.8;
          arr[5] = (tPos.z - 1.7) * 0.5;
          arr[6] = tPos.x; arr[7] = tPos.y; arr[8] = tPos.z;
          this.yard.teslaArcLine.geometry.attributes.position.needsUpdate = true;
          this.yard.teslaArcLine.visible = true;
          this.teslaFlashTimer = 0.14;
          this.damageEnemy(closest, 26, 'tesla');
        }
      }
    }

    // Shock perimeter damage
    if (this.mods.shockMesh) {
      this.shockTickTimer += dt;
      if (this.shockTickTimer >= 0.45) {
        this.shockTickTimer = 0;
        for (const e of this.enemies) {
          if (!e.dead && !e.flying && !e.isSnowmanSite && e.pos.z > -4.3) {
            this.damageEnemy(e, 7, 'shock');
          }
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const isNight = this.phase === 'night';
    const jamSlow = this.jammerTimer > 0 ? JAMMER_SLOW_FACTOR : 1.0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        animateEnemy(e, dt, isNight);
        if (e.deathTimer > (e.kind === 'boss_tree' ? 2.4 : 0.85)) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Snowman building site stays stationary until 3 segments + morning
      if (e.isSnowmanSite) {
        animateEnemy(e, dt, isNight);
        continue;
      }

      // Burn DoT
      if (e.burnTimer > 0) {
        e.burnTimer -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.4) {
          e.burnTick = 0;
          this.damageEnemy(e, e.kind === 'spruce' ? 5 : 3, 'fire');
          if (e.dead) continue;
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        animateEnemy(e, dt, isNight);
        continue;
      }

      // Only advance during active combat phases
      if (this.phase !== 'day' && this.phase !== 'night') {
        animateEnemy(e, dt, isNight);
        continue;
      }

      // Speed calculation with upgrades
      let spd = e.baseSpeed * jamSlow;
      if (this.mods.snowfall && !e.flying) spd *= SNOWFALL_SPEED_FACTOR;
      if (this.mods.fenceSlow && !e.flying && e.pos.z > -15.5 && e.pos.z < -13.0) spd *= 0.45;
      else if (this.mods.fenceSlow) spd *= 0.88;
      if (this.mods.floodlight && isNight) spd *= 0.82;
      if (this.mods.blackIce && e.variant === 'fast') spd *= 1.12;

      // Animal bait slow mid-yard
      if (
        this.mods.animalBait &&
        (e.kind === 'fox' || e.kind === 'hedgehog' || e.kind === 'bear') &&
        e.pos.z > -13.5 &&
        e.pos.z < -11.4
      ) {
        spd *= 0.25;
      }

      // Breakable back fence check for grounded mobs (flying mobs soar right over it!)
      let blockedByFence = false;
      if (!e.flying && e.pos.z <= YARD_Z_FENCE - 0.35 && e.pos.z + spd * dt >= YARD_Z_FENCE - 0.65) {
        const sec = this.yard.fenceSections[e.laneIndex];
        if (sec && !sec.broken) {
          e.pos.z = YARD_Z_FENCE - 0.65;
          blockedByFence = true;
          const dps =
            e.kind === 'boss_tree' ? 200 : e.kind === 'bear' || e.kind === 'spruce' || e.variant === 'large' ? 26 : 12;
          sec.hp -= dps * dt;
          sec.shake = Math.min(1, sec.shake + dt * 4.5);
          if (sec.hp <= 0) {
            sec.hp = 0;
            sec.broken = true;
            this.sound.playFenceCrack(true);
            this.spawnBurst(new THREE.Vector3(sec.xCenter, 0.85, YARD_Z_FENCE), 0x7c583c, 16, 6.2);
          } else if (this.fenceCrackCooldown <= 0) {
            this.fenceCrackCooldown = 0.52;
            this.sound.playFenceCrack(false);
            this.spawnBurst(new THREE.Vector3(e.pos.x, 0.8, YARD_Z_FENCE), 0x8a6446, 3, 2.8);
          }
        }
      }

      if (!blockedByFence) {
        e.pos.z += spd * dt;
      }

      // Follow assigned 5-lane obstacle-free corridor
      const laneTargetX = e.kind === 'boss_tree' ? 0 : getLaneX(e.laneIndex, e.pos.z);
      const weave =
        e.kind === 'fox' || e.kind === 'bird' || e.kind === 'quadcopter'
          ? Math.sin(this.clockTime * 2.2 + e.swaySeed) * (e.flying ? 0.55 : 0.25)
          : 0;
      const desiredX = laneTargetX + weave;
      let nextX = e.pos.x + (desiredX - e.pos.x) * Math.min(1, dt * 2.4);

      // Soft lateral separation so small mobs never hide inside bears / large zombies
      if (!e.flying && e.kind !== 'boss_tree') {
        for (const other of this.enemies) {
          if (other.id === e.id || other.dead || other.flying || other.isSnowmanSite) continue;
          const dz = Math.abs(e.pos.z - other.pos.z);
          if (dz < 1.35) {
            const dx = e.pos.x - other.pos.x;
            const minSep = (e.rig.width + other.rig.width) * 0.56;
            if (Math.abs(dx) < minSep) {
              const pushDir = dx === 0 ? (e.id < other.id ? -1 : 1) : Math.sign(dx);
              nextX += pushDir * (minSep - Math.abs(dx)) * Math.min(1, dt * 4.5);
            }
          }
        }
        // Hard clearance clamp against house wall, house corner, awning posts & shed!
        e.pos.x = clampGroundPosition(nextX, e.pos.z, e.rig.width * 0.44);
      } else {
        e.pos.x = Math.max(YARD_X_MIN + 0.5, Math.min(YARD_X_MAX - 0.5, nextX));
      }

      // Keep flying units above ground
      if (e.flying) {
        e.pos.y = 2.6 + Math.sin(this.clockTime * 2.0 + e.swaySeed) * 0.45 + Math.max(0, (-e.pos.z - 8) * 0.08);
      }

      // Stamp persistent snow footprints for grounded mobs
      if (!e.flying) {
        e.footprintAccum += spd * dt;
        const stepDist = e.kind === 'hedgehog' ? 0.35 : e.kind === 'boss_tree' ? 1.0 : 0.65;
        if (e.footprintAccum >= stepDist) {
          e.footprintAccum = 0;
          e.footprintSide *= -1;
          const style =
            e.kind === 'boss_tree' || e.kind === 'bear' || e.variant === 'large'
              ? 'heavy'
              : e.kind === 'fox'
                ? 'paw'
                : e.kind === 'hedgehog'
                  ? 'tiny'
                  : 'boot';
          this.tracks.stampFootprint(e.pos.x, e.pos.z, style, e.footprintSide);
        }
      }

      // Check Bear Traps
      if (!e.flying && !e.trapChecked) {
        for (const bt of this.yard.bearTraps) {
          if (!bt.active) continue;
          if (Math.hypot(e.pos.x - bt.x, e.pos.z - bt.z) < 0.85) {
            bt.active = false;
            bt.mesh.visible = false;
            e.trapChecked = true;
            e.stunTimer = 2.6;
            this.damageEnemy(e, e.kind === 'boss_tree' ? 50 : 38, 'trap');
            this.sound.playExplosion();
            break;
          }
        }
        if (e.dead) continue;
      }

      // Check Tripwires
      if (!e.flying) {
        for (const tw of this.yard.tripwires) {
          if (!tw.active) continue;
          if (e.pos.z >= tw.z && e.pos.x >= tw.xMin - 0.5 && e.pos.x <= tw.xMax + 0.5) {
            tw.active = false;
            tw.mesh.visible = false;
            this.sound.playExplosion();
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.24);
            this.tracks.stampFootprint(e.pos.x, tw.z, 'blast', 0);
            this.spawnBurst(new THREE.Vector3(e.pos.x, 0.6, tw.z), 0xff8822, 16, 7.5);
            for (const other of this.enemies) {
              if (!other.dead && other.pos.distanceTo(e.pos) < 4.0) {
                this.damageEnemy(other, other.kind === 'boss_tree' ? 70 : 90, 'explosion');
              }
            }
            break;
          }
        }
        if (e.dead) continue;
      }

      // Breach check
      const breachZ = e.kind === 'boss_tree' ? YARD_Z_BREACH - 1.6 : YARD_Z_BREACH;
      if (e.pos.z >= breachZ) {
        this.takePlayerDamage(e);
      }

      animateEnemy(e, dt, isNight);
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      (tr.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, tr.life / tr.maxLife);
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (!p.isFirework && p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.y *= -0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      const s = Math.max(0.05, (p.life / p.maxLife) * (p.isFirework ? 1.4 : 1.0));
      p.mesh.scale.setScalar(s);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.fuse -= dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.fuse <= 0) {
        this.spawnBurst(r.mesh.position.clone(), r.color, 34, 8.2, true);
        this.sound.playFireworkPop();
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rockets.splice(i, 1);
      }
    }
  }

  private computeLockedScreenRect(): { x: number; y: number; w: number; h: number } | null {
    const locked = this.getLockedEnemy();
    if (!locked) return null;

    // Use ACTUAL visible world bounds (never Box3.setFromObject which includes hidden snowman tops & inflated hitboxes!)
    const hw = locked.rig.width * 0.5;
    let yMin = locked.pos.y;
    let yMax = locked.pos.y + locked.rig.height;
    if (locked.flying) {
      yMin = locked.pos.y - locked.rig.height * 0.52;
      yMax = locked.pos.y + locked.rig.height * 0.52;
    } else if (locked.kind === 'snowman') {
      const visH = locked.snowmanSegments <= 1 ? 1.08 : locked.snowmanSegments === 2 ? 1.65 : 2.28;
      yMax = locked.pos.y + visH;
    }
    const cx = locked.pos.x;
    const cz = locked.pos.z;
    const corners = [
      [cx - hw, yMin, cz - hw],
      [cx + hw, yMin, cz - hw],
      [cx - hw, yMax, cz - hw],
      [cx + hw, yMax, cz - hw],
      [cx - hw, yMin, cz + hw],
      [cx + hw, yMin, cz + hw],
      [cx - hw, yMax, cz + hw],
      [cx + hw, yMax, cz + hw],
    ];

    const rect = this.canvas.getBoundingClientRect();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let visibleAny = false;
    for (const [x, y, z] of corners) {
      const pt = this.projectWorldToScreen(new THREE.Vector3(x, y, z));
      if (pt.inFront) visibleAny = true;
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    if (!visibleAny) return null;
    const pad = 5;
    const x = Math.max(rect.left, minX - pad);
    const y = Math.max(rect.top, minY - pad);
    const w = Math.min(rect.right - x, Math.max(24, maxX - minX + pad * 2));
    const h = Math.min(rect.bottom - y, Math.max(24, maxY - minY + pad * 2));
    return { x, y, w, h };
  }

  private emitHud(): void {
    if (this.heat >= OVERHEAT_SHOW_THRESHOLD || this.overheated) {
      this.overheatBarVisible = true;
    } else if (this.heat < 0.56) {
      this.overheatBarVisible = false;
    }

    const activeTripwires = this.yard.tripwires.filter((t) => t.active).length;

    const snap: HudSnapshot = {
      phase: this.phase,
      dayIndex: this.dayIndex,
      dateText: formatGameDate(this.dayIndex),
      hp: this.hp,
      maxHp: this.maxHp,
      coins: this.coins,
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? Math.min(1, this.reloadTimer / (RELOAD_DURATION * this.mods.reloadMult))
        : 1,
      heatRatio: this.heat,
      overheated: this.overheated,
      showOverheat: this.overheatBarVisible,
      ownedUpgrades: [...this.ownedUpgrades],
      heavyAmmo: this.heavyAmmo,
      doubleBarrelActive: this.doubleBarrelActive,
      jammerReady: this.jammerReady,
      activeTripwires,
      isTouchDevice: this.isTouchDevice,
      lockedRect: this.computeLockedScreenRect(),
    };
    this.callbacks.onHudUpdate(snap);
  }

  // ---- Silent Debug / Verification Hook (zero UI impact) ----
  public getDebugHandle() {
    return {
      getState: () => {
        const boss = this.enemies.find((e) => e.kind === 'boss_tree' && !e.dead);
        return {
          phase: this.phase,
          dayIndex: this.dayIndex,
          date: formatGameDate(this.dayIndex),
          hp: this.hp,
          coins: this.coins,
          ammo: this.ammo,
          maxAmmo: this.getMaxAmmo(),
          reloading: this.reloading,
          heat: Number(this.heat.toFixed(3)),
          overheated: this.overheated,
          staticIntensity: Number(this.staticIntensity.toFixed(3)),
          spawnPauseTimer: Number(this.spawnPauseTimer.toFixed(2)),
          decorVisible: this.yard.decorationsGroup.visible,
          heavyAmmo: this.heavyAmmo,
          doubleBarrelActive: this.doubleBarrelActive,
          jammerReady: this.jammerReady,
          enemyCount: this.enemies.filter((e) => !e.dead).length,
          snowmanCount: this.enemies.filter((e) => e.kind === 'snowman' && !e.dead).length,
          lockedEnemyId: this.lockedEnemyId,
          bossHp: boss ? boss.hp : null,
          bossMaxHp: boss ? boss.maxHp : null,
          fireworkCount: this.rockets.length + this.particles.filter((p) => p.isFirework).length,
          ownedUpgrades: [...this.ownedUpgrades],
          shopChoices: this.shopChoices.map((u) => u.id),
        };
      },
      jumpToShift: (dayIndex: number, phase: 'day' | 'night', instantNight = false) => {
        this.beginShift(dayIndex, phase, instantNight);
      },
      openShop: (giveCoins = 900) => {
        this.coins = Math.max(this.coins, giveCoins);
        this.phase = 'shop';
        this.shopChoices = pickRandomUpgrades(this.ownedUpgrades, 3);
        this.callbacks.onPhaseChange('shop');
        this.callbacks.onShopOpen(this.coins, this.shopChoices);
      },
      spawn: (kind: EnemyKind, variant: EnemyVariant = 'normal', x = 0, z = -14) => {
        return this.spawnEnemy(kind, variant, x, z, kind === 'snowman' ? 1 : 0).id;
      },
      lockEnemy: (id: number) => {
        this.lockedEnemyId = id;
      },
      shootOnce: () => {
        this.fireBullet();
      },
      shootBurst: (n: number) => {
        for (let i = 0; i < n; i++) this.fireBullet();
      },
      damageBoss: (dmg: number) => {
        const b = this.enemies.find((e) => e.kind === 'boss_tree' && !e.dead);
        if (b) this.damageEnemy(b, dmg, 'bullet');
      },
      triggerDamage: () => {
        const dummy = this.enemies.find((e) => !e.dead) ?? this.spawnEnemy('zombie', 'normal', 0, -2.5);
        this.takePlayerDamage(dummy);
      },
      setHp: (hp: number) => {
        this.hp = Math.max(0, Math.min(this.maxHp, hp));
        this.emitHud();
      },
      grantUpgrade: (id: UpgradeId) => {
        this.ownedUpgrades.add(id);
        applyUpgradeEffect(id, this.mods);
        if (id === 'double_barrel') this.doubleBarrelActive = true;
        if (id === 'heavy_rifle') this.heavyAmmo = HEAVY_RIFLE_SHOTS_PER_SHIFT;
        if (id === 'jammer') this.jammerReady = true;
        this.updateDecorationsAndProps();
      },
      fireHeavy: () => this.fireHeavyRifle(),
      triggerJammer: () => this.triggerJammer(),
      getEnemyScreenPos: (id: number) => {
        const e = this.enemies.find((en) => en.id === id && !en.dead);
        if (!e) return null;
        const c = new THREE.Vector3(
          e.pos.x,
          e.flying ? e.pos.y : e.pos.y + e.rig.height * 0.5,
          e.pos.z
        );
        const pt = this.projectWorldToScreen(c);
        return { x: pt.x, y: pt.y };
      },
      getFenceState: () => this.yard.fenceSections.map((s) => ({ lane: s.lane, hp: Math.round(s.hp), broken: s.broken })),
      getNightState: () => ({
        duskBlend: Number(this.duskBlend.toFixed(2)),
        irBlend: Number(this.irBlend.toFixed(2)),
        nightBlend: Number(this.nightBlend.toFixed(2)),
        transitionActive: this.nightTransitionActive,
        flyingSpawned: this.flyingSpawnedThisShift,
      }),
      getEnemyPositions: () => this.enemies.filter((e) => !e.dead).map((e) => ({
        id: e.id, kind: e.kind, lane: e.laneIndex, x: Number(e.pos.x.toFixed(2)), z: Number(e.pos.z.toFixed(2)), flying: e.flying,
      })),
      clearEnemies: () => {
        for (const e of this.enemies) this.scene.remove(e.rig.root);
        this.enemies = [];
        this.lockedEnemyId = null;
      },
    };
  }
}
