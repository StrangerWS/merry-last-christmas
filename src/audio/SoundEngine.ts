export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private humGain: GainNode | null = null;
  private muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx, 1.5);
      this.startAmbientHum();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private startAmbientHum(): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 110;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.018;
    osc.connect(filter);
    filter.connect(this.humGain);
    this.humGain.connect(this.ctx.destination);
    osc.start();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.humGain) this.humGain.gain.value = m ? 0 : 0.018;
  }

  public playShot(doubleBarrel = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(doubleBarrel ? 620 : 950, t);
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(doubleBarrel ? 0.14 : 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (doubleBarrel ? 0.11 : 0.075));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.12);

    const thump = this.ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(doubleBarrel ? 120 : 165, t);
    thump.frequency.exponentialRampToValueAtTime(42, t + 0.06);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(doubleBarrel ? 0.12 : 0.07, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    thump.connect(tg);
    tg.connect(this.ctx.destination);
    thump.start(t);
    thump.stop(t + 0.07);
  }

  public playHeavyShot(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + 0.42);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.46);

    const boom = this.ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(135, t);
    boom.frequency.exponentialRampToValueAtTime(28, t + 0.34);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.28, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    boom.connect(bg);
    bg.connect(this.ctx.destination);
    boom.start(t);
    boom.stop(t + 0.38);
  }

  public playLockBeep(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.setValueAtTime(1520, t + 0.04);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playReloadStart(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.setValueAtTime(210, t + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playReloadDone(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.setValueAtTime(840, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playOverheat(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.setValueAtTime(2200, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.7);
  }

  public playDamage(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    src.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.48);

    const alarm = this.ctx.createOscillator();
    alarm.type = 'sawtooth';
    alarm.frequency.setValueAtTime(420, t);
    alarm.frequency.linearRampToValueAtTime(160, t + 0.35);
    const ag = this.ctx.createGain();
    ag.gain.setValueAtTime(0.11, t);
    ag.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    alarm.connect(ag);
    ag.connect(this.ctx.destination);
    alarm.start(t);
    alarm.stop(t + 0.4);
  }

  public playExplosion(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(90, t + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.6);
  }

  public playEmp(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.72);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.76);
  }

  public playKill(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(960, t + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playFireworkPop(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1200 + Math.random() * 1400, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.38);
  }

  public playAaFlak(): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(480, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.15);
  }

  public playIrClick(): void {
    if (this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Mechanical dual-click simulating a CCTV IR-cut filter engaging
    for (const delay of [0, 0.085]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(delay === 0 ? 190 : 320, t + delay);
      osc.frequency.exponentialRampToValueAtTime(90, t + delay + 0.035);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.04);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.045);
    }
    // Brief subtle IR capacitor whine
    const whine = this.ctx.createOscillator();
    whine.type = 'sine';
    whine.frequency.setValueAtTime(1400, t + 0.09);
    whine.frequency.exponentialRampToValueAtTime(2200, t + 0.52);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.015, t + 0.09);
    wg.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
    whine.connect(wg);
    wg.connect(this.ctx.destination);
    whine.start(t + 0.09);
    whine.stop(t + 0.58);
  }

  public playFenceCrack(shatter = false): void {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(shatter ? 360 : 520, t);
    f.Q.value = shatter ? 0.6 : 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(shatter ? 0.22 : 0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (shatter ? 0.34 : 0.11));
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + (shatter ? 0.36 : 0.12));
  }
}
