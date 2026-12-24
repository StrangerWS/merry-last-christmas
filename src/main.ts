import './style.css';
import { GameEngine } from './game/GameEngine';
import { IS_RU_LOCALE } from './game/config';
import { UPGRADE_ICONS } from './ui/upgradeIcons';
import { UPGRADES } from './game/upgrades';
import type { GamePhase, HudSnapshot, UpgradeDef, UpgradeId } from './game/types';

declare global {
  interface Window {
    __MLC_DEBUG__?: ReturnType<GameEngine['getDebugHandle']>;
  }
}

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const connectScreen = document.getElementById('connect-screen')!;
const btnConnect = document.getElementById('btn-connect') as HTMLButtonElement;
const shopScreen = document.getElementById('shop-screen')!;
const shopTitle = document.getElementById('shop-title')!;
const shopCoins = document.getElementById('shop-coins')!;
const shopCards = document.getElementById('shop-cards')!;
const btnShopSkip = document.getElementById('btn-shop-skip') as HTMLButtonElement;
const gameOverScreen = document.getElementById('gameover-screen')!;
const btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
const victoryScreen = document.getElementById('victory-screen')!;
const btnReplay = document.getElementById('btn-replay') as HTMLButtonElement;

const hudDate = document.getElementById('hud-date')!;
const hpSegs = Array.from(document.querySelectorAll<HTMLElement>('.hp-seg'));
const hudBottomLeft = document.getElementById('hud-bottom-left')!;
const hudBottomRight = document.getElementById('hud-bottom-right')!;
const overheatWrap = document.getElementById('overheat-wrap')!;
const overheatFill = document.getElementById('overheat-fill')!;
const reloadFill = document.getElementById('reload-fill')!;
const hudCoins = document.getElementById('hud-coins')!;
const hudUpgrades = document.getElementById('hud-upgrades')!;
const touchActions = document.getElementById('touch-actions')!;
const btnTouchHeavy = document.getElementById('btn-touch-heavy') as HTMLButtonElement;
const touchHeavyCount = document.getElementById('touch-heavy-count')!;
const btnTouchJammer = document.getElementById('btn-touch-jammer') as HTMLButtonElement;
const btnTouchReload = document.getElementById('btn-touch-reload') as HTMLButtonElement;

const targetBox = document.getElementById('target-box')!;
const aimCrosshair = document.getElementById('aim-crosshair')!;
const damageFlash = document.getElementById('damage-flash')!;

const upgradeNameMap = new Map<UpgradeId, string>();
for (const u of UPGRADES) {
  upgradeNameMap.set(u.id, IS_RU_LOCALE ? u.nameRu : u.nameEn);
}

// Localize minimal buttons on non-RU locales
if (!IS_RU_LOCALE) {
  btnConnect.textContent = 'CONNECT TO CAMERA';
  shopTitle.textContent = 'SUPPLY TERMINAL';
  btnShopSkip.textContent = 'SKIP (+1)';
  btnRetry.textContent = 'RECONNECT';
  btnReplay.textContent = 'NEW RECORDING';
}

let flashTimeout = 0;
let lastCoins = -1;
let coinPulseTimeout = 0;
let lastUpgKey = '';

function triggerScreenFlash(kind: 'damage' | 'emp' | 'heavy'): void {
  damageFlash.classList.remove('active', 'emp', 'heavy');
  void damageFlash.offsetWidth;
  if (kind === 'damage') damageFlash.classList.add('active');
  else if (kind === 'emp') damageFlash.classList.add('emp');
  else damageFlash.classList.add('heavy');
  window.clearTimeout(flashTimeout);
  flashTimeout = window.setTimeout(() => {
    damageFlash.classList.remove('active', 'emp', 'heavy');
  }, kind === 'emp' ? 240 : 120);
}

function flashHpSegment(segIndex: number): void {
  const el = hpSegs[segIndex];
  if (!el) return;
  el.classList.remove('flashing');
  void el.offsetWidth;
  el.classList.add('flashing');
  window.setTimeout(() => {
    el.classList.remove('flashing');
  }, 680);
}

function renderShop(coins: number, choices: UpgradeDef[]): void {
  shopCoins.textContent = String(coins);
  shopCards.innerHTML = '';

  for (const u of choices) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const tierClass = u.tier === 'S' ? 'tier-s' : u.tier === 'TRADEOFF' ? 'tier-tradeoff' : `tier-${u.tier.toLowerCase()}`;
    btn.className = `shop-card ${tierClass}`;
    btn.disabled = coins < u.price;

    const top = document.createElement('div');
    top.className = 'shop-card-top';
    const name = document.createElement('span');
    name.className = 'shop-card-name';
    name.textContent = IS_RU_LOCALE ? u.nameRu : u.nameEn;
    const price = document.createElement('span');
    price.className = 'shop-card-price';
    price.textContent = String(u.price);
    top.append(name, price);

    const badge = document.createElement('span');
    badge.className = `shop-card-tier ${tierClass}`;
    badge.textContent = u.tier === 'TRADEOFF' ? (IS_RU_LOCALE ? 'КОМПРОМИСС' : 'TRADE-OFF') : `TIER ${u.tier}`;

    const desc = document.createElement('div');
    desc.className = 'shop-card-desc';
    desc.textContent = IS_RU_LOCALE ? u.descRu : u.descEn;

    btn.append(top, badge, desc);
    btn.addEventListener('click', () => {
      engine.buyUpgrade(u.id);
    });
    shopCards.appendChild(btn);
  }
}

function renderUpgradeRack(snap: HudSnapshot): void {
  const key = `${snap.ownedUpgrades.join(',')}|${snap.heavyAmmo}|${snap.doubleBarrelActive ? 1 : 0}|${snap.jammerReady ? 1 : 0}|${snap.activeTripwires}`;
  if (key === lastUpgKey) return;
  lastUpgKey = key;

  hudUpgrades.innerHTML = '';
  for (const id of snap.ownedUpgrades) {
    const meta = UPGRADE_ICONS[id];
    const tile = document.createElement('div');
    tile.className = 'upg-icon';
    tile.style.color = meta.color;
    tile.title = upgradeNameMap.get(id) ?? id;
    tile.setAttribute('data-upg', id);
    tile.innerHTML = meta.svg;

    let badgeText = '';
    if (id === 'heavy_rifle') {
      badgeText = String(snap.heavyAmmo);
      tile.classList.toggle('dim', snap.heavyAmmo <= 0);
      tile.classList.toggle('ready', snap.heavyAmmo > 0);
    } else if (id === 'double_barrel') {
      badgeText = snap.doubleBarrelActive ? '×2' : '';
      tile.classList.toggle('dim', !snap.doubleBarrelActive);
      tile.classList.toggle('ready', snap.doubleBarrelActive);
    } else if (id === 'jammer') {
      badgeText = snap.jammerReady ? 'E' : '';
      tile.classList.toggle('dim', !snap.jammerReady);
      tile.classList.toggle('ready', snap.jammerReady);
    } else if (id === 'tripwires') {
      badgeText = String(snap.activeTripwires);
      tile.classList.toggle('dim', snap.activeTripwires <= 0);
    }

    if (badgeText) {
      const badge = document.createElement('span');
      badge.className = 'upg-badge';
      badge.textContent = badgeText;
      tile.appendChild(badge);
    }
    hudUpgrades.appendChild(tile);
  }
}

function updatePhaseOverlays(phase: GamePhase): void {
  connectScreen.classList.toggle('hidden', phase !== 'connect');
  shopScreen.classList.toggle('hidden', phase !== 'shop');
  gameOverScreen.classList.toggle('hidden', phase !== 'gameover');
  victoryScreen.classList.toggle('hidden', phase !== 'victory');

  const inCombat = phase === 'day' || phase === 'night';
  hudBottomLeft.classList.toggle('hidden', !inCombat);
  hudBottomRight.classList.toggle('hidden', !inCombat);
  if (!inCombat) {
    targetBox.classList.add('hidden');
    aimCrosshair.classList.add('hidden');
    touchActions.classList.add('hidden');
  }
}

function updateHud(snap: HudSnapshot): void {
  hudDate.textContent = snap.dateText;

  // 3 white HP segments in one horizontal row
  for (let i = 0; i < hpSegs.length; i++) {
    const el = hpSegs[i];
    if (i < snap.hp) {
      el.classList.remove('lost');
    } else if (!el.classList.contains('flashing')) {
      el.classList.add('lost');
    }
  }

  // Bottom-right: Coins + Owned upgrade pictograms
  if (snap.coins !== lastCoins) {
    const gained = lastCoins >= 0 && snap.coins > lastCoins;
    lastCoins = snap.coins;
    hudCoins.textContent = `¤ ${snap.coins}`;
    if (gained) {
      hudCoins.classList.add('pulse');
      window.clearTimeout(coinPulseTimeout);
      coinPulseTimeout = window.setTimeout(() => hudCoins.classList.remove('pulse'), 140);
    }
  }
  renderUpgradeRack(snap);

  // Touch-only active ability triggers
  const inCombat = snap.phase === 'day' || snap.phase === 'night';
  if (inCombat && snap.isTouchDevice) {
    touchActions.classList.remove('hidden');
    const hasHeavy = snap.ownedUpgrades.includes('heavy_rifle');
    btnTouchHeavy.classList.toggle('hidden', !hasHeavy);
    btnTouchHeavy.disabled = snap.heavyAmmo <= 0;
    touchHeavyCount.textContent = String(snap.heavyAmmo);

    const hasJammer = snap.ownedUpgrades.includes('jammer');
    btnTouchJammer.classList.toggle('hidden', !hasJammer);
    btnTouchJammer.disabled = !snap.jammerReady;
  } else {
    touchActions.classList.add('hidden');
  }

  // Bottom-left reload progress bar (NO bullet count)
  if (snap.reloading) {
    reloadFill.classList.remove('ready');
    reloadFill.classList.add('reloading');
    reloadFill.style.width = `${Math.round(snap.reloadProgress * 100)}%`;
  } else {
    reloadFill.classList.remove('reloading');
    reloadFill.classList.add('ready');
    reloadFill.style.width = '100%';
  }

  // Overheat bar DIRECTLY ABOVE reload bar, shown ONLY when heat >= 70% (hysteresis to 56%)
  if (snap.showOverheat) {
    overheatWrap.classList.remove('hidden');
    overheatWrap.classList.toggle('locked', snap.overheated);
    overheatFill.style.width = `${Math.round(snap.heatRatio * 100)}%`;
  } else {
    overheatWrap.classList.add('hidden');
  }

  // Red target bounding rectangle ONLY when target is locked
  if (inCombat && snap.lockedRect) {
    targetBox.classList.remove('hidden');
    targetBox.style.left = `${snap.lockedRect.x}px`;
    targetBox.style.top = `${snap.lockedRect.y}px`;
    targetBox.style.width = `${snap.lockedRect.w}px`;
    targetBox.style.height = `${snap.lockedRect.h}px`;
    aimCrosshair.classList.add('hidden');
  } else if (inCombat && !snap.isTouchDevice) {
    targetBox.classList.add('hidden');
    const pt = engine.getPointerPx();
    aimCrosshair.classList.remove('hidden');
    aimCrosshair.style.left = `${pt.x}px`;
    aimCrosshair.style.top = `${pt.y}px`;
  } else {
    targetBox.classList.add('hidden');
    aimCrosshair.classList.add('hidden');
  }
}

const engine = new GameEngine(canvas, {
  onHudUpdate: updateHud,
  onHpLossFlash: flashHpSegment,
  onScreenFlash: triggerScreenFlash,
  onShopOpen: renderShop,
  onPhaseChange: updatePhaseOverlays,
});

window.__MLC_DEBUG__ = engine.getDebugHandle();

btnConnect.addEventListener('click', () => engine.connectCamera());
btnShopSkip.addEventListener('click', () => engine.skipShop());
btnRetry.addEventListener('click', () => engine.restartRun());
btnReplay.addEventListener('click', () => engine.restartRun());

btnTouchHeavy.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerHeavyRifle();
});
btnTouchJammer.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerJammerAction();
});
btnTouchReload.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  engine.triggerReloadOrPurge();
});

updatePhaseOverlays('connect');
