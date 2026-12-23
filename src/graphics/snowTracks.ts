import * as THREE from 'three';

export const SNOW_WORLD_WIDTH = 28;
export const SNOW_WORLD_DEPTH = 38;
export const SNOW_WORLD_CENTER_Z = -18;

export type TrackStyle = 'boot' | 'paw' | 'tiny' | 'heavy' | 'drag' | 'blast';

export class SnowTrackCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private dirty = false;

  constructor(private size = 512) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.NearestFilter;
    this.texture.minFilter = THREE.NearestFilter;
    this.texture.generateMipmaps = false;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.reset(false);
  }

  public reset(heavySnow = false): void {
    const { ctx, size } = this;
    ctx.fillStyle = heavySnow ? '#e4eef8' : '#d5e2ee';
    ctx.fillRect(0, 0, size, size);

    // Subtle procedural snow grain and soft blue shadows
    let s = heavySnow ? 9991 : 4441;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const v = Math.floor(204 + rand() * 44);
      ctx.fillStyle = `rgb(${v - 8},${v},${Math.min(255, v + 9)})`;
      ctx.fillRect(x, y, 3, 3);
    }

    // Soft trodden path from house door toward yard
    ctx.fillStyle = 'rgba(130, 152, 178, 0.14)';
    ctx.fillRect(size * 0.44, size * 0.85, size * 0.12, size * 0.15);

    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  public gentlyFillSnow(amount = 0.015): void {
    this.ctx.fillStyle = `rgba(222, 234, 246, ${amount})`;
    this.ctx.fillRect(0, 0, this.size, this.size);
    this.dirty = true;
  }

  public stampFootprint(
    worldX: number,
    worldZ: number,
    style: TrackStyle,
    side = 0
  ): void {
    const u = (worldX + SNOW_WORLD_WIDTH * 0.5) / SNOW_WORLD_WIDTH;
    const v =
      (worldZ - (SNOW_WORLD_CENTER_Z - SNOW_WORLD_DEPTH * 0.5)) / SNOW_WORLD_DEPTH;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;

    const px = u * this.size;
    const py = v * this.size;
    const { ctx } = this;

    switch (style) {
      case 'boot': {
        const ox = side * 4;
        ctx.fillStyle = 'rgba(84, 108, 138, 0.62)';
        ctx.fillRect(px + ox - 3, py - 4, 6, 9);
        ctx.fillStyle = 'rgba(54, 72, 100, 0.48)';
        ctx.fillRect(px + ox - 2, py - 2, 4, 5);
        break;
      }
      case 'paw': {
        const ox = side * 3;
        ctx.fillStyle = 'rgba(88, 112, 142, 0.58)';
        ctx.fillRect(px + ox - 2, py - 2, 4, 4);
        ctx.fillRect(px + ox - 3, py - 4, 2, 2);
        ctx.fillRect(px + ox + 1, py - 4, 2, 2);
        break;
      }
      case 'tiny': {
        const ox = side * 2;
        ctx.fillStyle = 'rgba(92, 116, 144, 0.52)';
        ctx.fillRect(px + ox - 1, py - 1, 3, 3);
        break;
      }
      case 'heavy': {
        const ox = side * 7;
        ctx.fillStyle = 'rgba(64, 86, 116, 0.72)';
        ctx.fillRect(px + ox - 5, py - 6, 10, 12);
        ctx.fillStyle = 'rgba(42, 58, 84, 0.58)';
        ctx.fillRect(px + ox - 3, py - 4, 6, 8);
        break;
      }
      case 'drag': {
        ctx.fillStyle = 'rgba(72, 95, 125, 0.5)';
        ctx.fillRect(px - 6, py - 4, 12, 8);
        break;
      }
      case 'blast': {
        ctx.fillStyle = 'rgba(32, 34, 38, 0.78)';
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(64, 54, 44, 0.45)';
        ctx.beginPath();
        ctx.arc(px, py, 19, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    this.dirty = true;
  }

  public flush(): void {
    if (this.dirty) {
      this.texture.needsUpdate = true;
      this.dirty = false;
    }
  }
}
