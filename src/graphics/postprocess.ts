import * as THREE from 'three';
import { PS1_RENDER_HEIGHT } from '../game/config';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime;
  uniform float uNight;
  uniform float uIrBoost;
  uniform float uIrPulse;
  uniform float uGlitch;
  uniform float uStatic;
  uniform float uGrain;
  uniform float uEmp;
  uniform vec2 uResolution;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float bayer4(vec2 p) {
    vec2 m = mod(floor(p), 4.0);
    float idx = m.x + m.y * 4.0;
    if (idx < 0.5) return 0.0;
    if (idx < 1.5) return 8.0/16.0;
    if (idx < 2.5) return 2.0/16.0;
    if (idx < 3.5) return 10.0/16.0;
    if (idx < 4.5) return 12.0/16.0;
    if (idx < 5.5) return 4.0/16.0;
    if (idx < 6.5) return 14.0/16.0;
    if (idx < 7.5) return 6.0/16.0;
    if (idx < 8.5) return 3.0/16.0;
    if (idx < 9.5) return 11.0/16.0;
    if (idx < 10.5) return 1.0/16.0;
    if (idx < 11.5) return 9.0/16.0;
    if (idx < 12.5) return 15.0/16.0;
    if (idx < 13.5) return 7.0/16.0;
    if (idx < 14.5) return 13.0/16.0;
    return 5.0/16.0;
  }

  void main() {
    // Subtle CCTV barrel distortion
    vec2 centered = vUv * 2.0 - 1.0;
    float r2 = dot(centered, centered);
    vec2 uv = vUv + centered * (r2 * 0.022);

    // Clamp outside curved bezel
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // Horizontal glitch tearing on damage / periodic signal drop / game over
    float lineId = floor(uv.y * 140.0);
    float tearRand = hash12(vec2(lineId, floor(uTime * 18.0)));
    float periodicBand = smoothstep(0.96, 1.0, sin(uv.y * 7.0 - uTime * 2.1));
    float glitchAmt = uGlitch + periodicBand * 0.0022 + uEmp * 0.025;
    float shift = (tearRand - 0.5) * glitchAmt * (step(0.45, tearRand) + uGlitch * 2.0);
    uv.x = clamp(uv.x + shift, 0.0, 1.0);

    // Chromatic aberration
    float chroma = 0.0014 + uGlitch * 0.012 + uEmp * 0.009;
    float cr = texture2D(tDiffuse, vec2(clamp(uv.x + chroma, 0.0, 1.0), uv.y)).r;
    float cg = texture2D(tDiffuse, uv).g;
    float cb = texture2D(tDiffuse, vec2(clamp(uv.x - chroma, 0.0, 1.0), uv.y)).b;
    vec3 color = vec3(cr, cg, cb);

    // Night vision / expressive emerald CCTV IR grade with crisp enemy readability
    if (uNight > 0.01) {
      vec3 lifted = pow(max(color, vec3(0.0)), vec3(0.80)) * 1.24;
      float lum = dot(lifted, vec3(0.299, 0.587, 0.114));
      float contrastLum = clamp((lum - 0.10) * 1.18 + 0.10, 0.0, 1.0);
      vec3 irMono = vec3(contrastLum * 0.54, contrastLum * 1.08, contrastLum * 0.74);
      vec3 irTint = lifted * vec3(0.68, 1.12, 0.82);
      vec3 irColor = mix(irMono, irTint, 0.34);
      irColor *= mix(1.0, 1.20, uIrBoost);
      color = mix(color, irColor, uNight * 0.82);
    }

    // Brief auto-exposure dip/flare when mechanical IR-cut filter engages
    if (uIrPulse > 0.001) {
      float flash = sin(clamp(uIrPulse, 0.0, 1.0) * 3.14159);
      color = mix(color, color * 0.45 + vec3(0.18, 0.36, 0.24), flash * 0.75);
    }

    if (uEmp > 0.01) {
      color = mix(color, vec3(0.45, 0.78, 1.0) * (dot(color, vec3(0.3, 0.5, 0.2)) + 0.12), uEmp * 0.55);
    }

    // PS1 ordered Bayer dithering + 32-step color quantization
    vec2 pix = floor(uv * uResolution);
    float dither = (bayer4(pix) - 0.5) * (1.0 / 34.0);
    color = floor((color + dither) * 32.0 + 0.5) / 32.0;

    // Scanlines
    float scan = 0.94 + 0.06 * sin(uv.y * uResolution.y * 3.14159);
    color *= scan;

    // Rolling faint CCTV hum bar
    float humBar = smoothstep(0.0, 0.06, abs(fract(uv.y - uTime * 0.13) - 0.5));
    color *= mix(1.08, 1.0, humBar);

    // Animated grain (lighter so 3D facets stay crisp)
    float grainVal = hash12(floor(uv * uResolution * 1.5) + fract(uTime * 17.3) * 100.0) - 0.5;
    float grainStrength = uGrain + uNight * 0.024;
    color += grainVal * grainStrength;

    // Occasional horizontal white static speck band
    float speckBand = step(0.992, hash12(vec2(floor(uv.y * 90.0), floor(uTime * 24.0))));
    float speckNoise = hash12(vec2(floor(uv.x * 220.0), floor(uTime * 35.0)));
    color = mix(color, vec3(speckNoise * 0.85), speckBand * (0.28 + uGlitch * 0.65));

    // Vignette (slightly tighter corner darkening in IR mode)
    float vig = smoothstep(mix(1.38, 1.22, uNight), 0.34, r2 * 1.15);
    color *= mix(0.24, 1.0, vig);

    // Game Over full-screen TV static interference
    if (uStatic > 0.001) {
      vec2 sUv = floor(vUv * vec2(260.0, 160.0));
      float n = hash12(sUv + vec2(uTime * 91.7, uTime * 47.3));
      float bar = step(0.86, sin(vUv.y * 22.0 + uTime * 16.0));
      float gray = mix(n * 0.92, 0.15 + n * 0.85, bar);
      // Slight coarse scanline darkening
      gray *= (0.82 + 0.18 * sin(vUv.y * 220.0));
      vec3 staticCol = vec3(gray * 0.97, gray, gray * 0.98);
      color = mix(color, staticCol, clamp(uStatic, 0.0, 1.0));
    }

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

export class PS1PostProcessor {
  private target: THREE.WebGLRenderTarget;
  private quadScene: THREE.Scene;
  private quadCam: THREE.OrthographicCamera;
  public material: THREE.ShaderMaterial;
  private width = 480;
  private height = PS1_RENDER_HEIGHT;

  constructor(private renderer: THREE.WebGLRenderer) {
    this.target = new THREE.WebGLRenderTarget(this.width, this.height, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.quadScene = new THREE.Scene();
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uTime: { value: 0 },
        uNight: { value: 0 },
        uIrBoost: { value: 0 },
        uIrPulse: { value: 0 },
        uGlitch: { value: 0 },
        uStatic: { value: 0 },
        uGrain: { value: 0.052 },
        uEmp: { value: 0 },
        uResolution: { value: new THREE.Vector2(this.width, this.height) },
      },
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quadScene.add(quad);
  }

  public resize(viewportW: number, viewportH: number): void {
    const aspect = Math.max(0.5, viewportW / Math.max(1, viewportH));
    this.height = PS1_RENDER_HEIGHT;
    this.width = Math.max(240, Math.round(this.height * aspect));
    this.target.setSize(this.width, this.height);
    this.material.uniforms.uResolution.value.set(this.width, this.height);
    this.renderer.setSize(viewportW, viewportH, false);
  }

  public render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  public dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
