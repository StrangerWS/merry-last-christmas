import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PS1Textures {
  woodSiding: THREE.CanvasTexture;
  darkTimber: THREE.CanvasTexture;
  corrugatedRoof: THREE.CanvasTexture;
  soffitWood: THREE.CanvasTexture;
  stoneFoundation: THREE.CanvasTexture;
  fenceWood: THREE.CanvasTexture;
  frostedWindow: THREE.CanvasTexture;
  snowPlain: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  pineNeedles: THREE.CanvasTexture;
  zombieCloth: THREE.CanvasTexture;
  metal: THREE.CanvasTexture;
  giftRed: THREE.CanvasTexture;
  giftBlue: THREE.CanvasTexture;
  giftGold: THREE.CanvasTexture;
  candyCane: THREE.CanvasTexture;
}

export function createPS1Textures(): PS1Textures {
  return {
    woodSiding: makeWoodSiding(),
    darkTimber: makeDarkTimber(),
    corrugatedRoof: makeCorrugatedRoof(),
    soffitWood: makeSoffitWood(),
    stoneFoundation: makeStoneFoundation(),
    fenceWood: makeFenceWood(),
    frostedWindow: makeFrostedWindow(),
    snowPlain: makeSnowPlain(),
    bark: makeBark(),
    pineNeedles: makePineNeedles(),
    zombieCloth: makeZombieCloth(),
    metal: makeMetal(),
    giftRed: makeGift('#b82424', '#ffd859'),
    giftBlue: makeGift('#2354a8', '#e6f2ff'),
    giftGold: makeGift('#c49623', '#a81e1e'),
    candyCane: makeCandyCane(),
  };
}

function makeWoodSiding(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(101);
  ctx.fillStyle = '#5a4636';
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 8; row++) {
    const y = row * 8;
    const tone = Math.floor(rand() * 14 - 7);
    ctx.fillStyle = `rgb(${96 + tone}, ${74 + tone}, ${56 + tone})`;
    ctx.fillRect(0, y, 64, 7);
    // wood grain speckles
    for (let i = 0; i < 24; i++) {
      const gx = Math.floor(rand() * 64);
      const gy = y + Math.floor(rand() * 6);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,230,200,0.08)';
      ctx.fillRect(gx, gy, Math.floor(2 + rand() * 5), 1);
    }
    // lap shadow
    ctx.fillStyle = '#2d2219';
    ctx.fillRect(0, y + 7, 64, 1);
    // vertical seam
    const seamX = Math.floor(((row * 29 + 11) % 60) + 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(seamX, y, 1, 7);
    // subtle frost near top
    if (rand() > 0.65) {
      ctx.fillStyle = 'rgba(210,225,240,0.18)';
      ctx.fillRect(Math.floor(rand() * 44), y, 10, 1);
    }
  }
  return finalizeTexture(c, 5, 2);
}

function makeDarkTimber(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  const rand = seededRand(202);
  ctx.fillStyle = '#3c2b1e';
  ctx.fillRect(0, 0, 32, 32);
  for (let x = 0; x < 32; x += 2) {
    const v = Math.floor(rand() * 16 - 8);
    ctx.fillStyle = `rgb(${60 + v},${43 + v},${30 + v})`;
    ctx.fillRect(x, 0, 2, 32);
  }
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(180,140,100,0.08)';
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 32), 1, 6);
  }
  return finalizeTexture(c, 1, 3);
}

function makeCorrugatedRoof(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(303);
  for (let x = 0; x < 64; x++) {
    const ridge = Math.sin((x / 64) * Math.PI * 16);
    const base = Math.floor(74 + ridge * 20);
    ctx.fillStyle = `rgb(${base - 6},${base},${base + 8})`;
    ctx.fillRect(x, 0, 1, 64);
  }
  // patches of snow & rust
  for (let i = 0; i < 70; i++) {
    const rx = Math.floor(rand() * 64);
    const ry = Math.floor(rand() * 64);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(215,228,240,0.26)' : 'rgba(120,62,38,0.22)';
    ctx.fillRect(rx, ry, 3, 2);
  }
  return finalizeTexture(c, 4, 3);
}

function makeSoffitWood(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(404);
  ctx.fillStyle = '#362d26';
  ctx.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 8) {
    const t = Math.floor(rand() * 10 - 5);
    ctx.fillStyle = `rgb(${54 + t},${46 + t},${39 + t})`;
    ctx.fillRect(x, 0, 7, 64);
    ctx.fillStyle = '#1b1612';
    ctx.fillRect(x + 7, 0, 1, 64);
  }
  return finalizeTexture(c, 8, 2);
}

function makeStoneFoundation(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(505);
  ctx.fillStyle = '#474b52';
  ctx.fillRect(0, 0, 64, 64);
  for (let row = 0; row < 4; row++) {
    const offset = (row % 2) * 8;
    for (let col = -1; col < 5; col++) {
      const bx = col * 16 + offset;
      const by = row * 16;
      const g = Math.floor(82 + rand() * 32);
      ctx.fillStyle = `rgb(${g},${g + 2},${g + 6})`;
      ctx.fillRect(bx + 1, by + 1, 14, 14);
      ctx.fillStyle = 'rgba(220,235,250,0.12)';
      ctx.fillRect(bx + 1, by + 1, 14, 2);
      ctx.fillStyle = '#2a2d32';
      ctx.fillRect(bx, by, 16, 1);
      ctx.fillRect(bx, by, 1, 16);
    }
  }
  return finalizeTexture(c, 6, 1);
}

function makeFenceWood(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(606);
  ctx.fillStyle = '#2b221a';
  ctx.fillRect(0, 0, 64, 64);
  for (let p = 0; p < 8; p++) {
    const x = p * 8;
    const tone = Math.floor(rand() * 22 - 10);
    ctx.fillStyle = `rgb(${84 + tone},${66 + tone},${49 + tone})`;
    ctx.fillRect(x, 0, 7, 64);
    ctx.fillStyle = '#1f1812';
    ctx.fillRect(x + 7, 0, 1, 64);
    // frost cap
    ctx.fillStyle = 'rgba(220,234,248,0.65)';
    ctx.fillRect(x, 0, 7, 3);
  }
  // horizontal rails
  ctx.fillStyle = '#473628';
  ctx.fillRect(0, 16, 64, 4);
  ctx.fillRect(0, 44, 64, 4);
  return finalizeTexture(c, 10, 1);
}

function makeFrostedWindow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, '#ffcb6b');
  grad.addColorStop(0.55, '#e08b36');
  grad.addColorStop(1, '#7a451c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  // frost edges
  const rand = seededRand(707);
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(rand() * 64);
    const y = Math.floor(rand() * 64);
    const edge = Math.min(x, 63 - x, y, 63 - y);
    if (edge < 11) {
      ctx.fillStyle = `rgba(220,238,255,${0.32 + rand() * 0.4})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  // wooden frame & muntins
  ctx.fillStyle = '#332418';
  ctx.fillRect(0, 0, 64, 5);
  ctx.fillRect(0, 59, 64, 5);
  ctx.fillRect(0, 0, 5, 64);
  ctx.fillRect(59, 0, 5, 64);
  ctx.fillRect(30, 0, 4, 64);
  ctx.fillRect(0, 30, 64, 4);
  return finalizeTexture(c, 1, 1);
}

function makeSnowPlain(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64);
  const rand = seededRand(808);
  ctx.fillStyle = '#dbe5f0';
  ctx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 180; i++) {
    const v = Math.floor(205 + rand() * 44);
    ctx.fillStyle = `rgb(${v - 6},${v},${Math.min(255, v + 8)})`;
    ctx.fillRect(Math.floor(rand() * 64), Math.floor(rand() * 64), 2, 2);
  }
  return finalizeTexture(c, 4, 4);
}

function makeBark(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  const rand = seededRand(909);
  ctx.fillStyle = '#78563f';
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = rand() > 0.5 ? '#593e2b' : '#967054';
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 32), 2, 5);
  }
  return finalizeTexture(c, 1, 2);
}

function makePineNeedles(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  const rand = seededRand(1010);
  ctx.fillStyle = '#3f734c';
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 80; i++) {
    const g = Math.floor(92 + rand() * 44);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.45)},${g},${Math.floor(g * 0.56)})`;
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 32), 2, 2);
  }
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = 'rgba(228,240,252,0.6)';
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 14), 3, 2);
  }
  return finalizeTexture(c, 1, 1);
}

function makeZombieCloth(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  const rand = seededRand(1111);
  ctx.fillStyle = '#9aa498';
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = rand() > 0.78 ? 'rgba(130,68,62,0.32)' : rand() > 0.45 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 32), 3, 2);
  }
  return finalizeTexture(c, 1, 1);
}

function makeMetal(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  const rand = seededRand(1212);
  ctx.fillStyle = '#555d61';
  ctx.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 40; i++) {
    const v = Math.floor(65 + rand() * 45);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 6})`;
    ctx.fillRect(Math.floor(rand() * 32), Math.floor(rand() * 32), 3, 1);
  }
  ctx.strokeStyle = '#2d3236';
  ctx.strokeRect(0.5, 0.5, 31, 31);
  return finalizeTexture(c, 1, 1);
}

function makeGift(box: string, ribbon: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  ctx.fillStyle = box;
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = ribbon;
  ctx.fillRect(13, 0, 6, 32);
  ctx.fillRect(0, 13, 32, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillRect(0, 30, 32, 2);
  return finalizeTexture(c, 1, 1);
}

function makeCandyCane(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32);
  ctx.fillStyle = '#f0eee8';
  ctx.fillRect(0, 0, 32, 32);
  ctx.fillStyle = '#cc1f26';
  for (let i = -32; i < 64; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 4, 0);
    ctx.lineTo(i + 20, 32);
    ctx.lineTo(i + 16, 32);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(c, 1, 3);
}
