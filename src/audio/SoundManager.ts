/**
 * Procedural Web Audio API sound engine for Gilli Danda.
 * Zero external audio files required — works 100% offline in PWA.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private windNode: AudioBufferSourceNode | null = null;
  private birdTimer: number | null = null;
  private masterVolume = 0.75;
  private ambientEnabled = true;
  private unlocked = false;
  private lastImpactTime = 0;

  public init(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = this.ambientEnabled ? 0.25 : 0;
    this.ambientGain.connect(this.masterGain);

    this.unlocked = true;
    this.startAmbientLoop();
  }

  public setVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setAmbientEnabled(enabled: boolean): void {
    this.ambientEnabled = enabled;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.25 : 0, this.ctx.currentTime, 0.2);
    }
  }

  public playFlick(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;

    // Crisp light wood tap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDandaHit(power = 0.8): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.25, Math.min(1.2, power));

    // 1. Sharp wooden crack transient (filtered noise burst)
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400 + p * 700, now);
    filter.Q.value = 1.6;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.85 * p, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.06);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(now);

    // 2. Resonant hardwood body thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360 + p * 140, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.11);

    oscGain.gain.setValueAtTime(0.65 * p, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSwingWhoosh(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;

    const duration = 0.22;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.11);
    filter.frequency.exponentialRampToValueAtTime(220, now + duration);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playGilliFlyWhir(speed: number): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    if (speed < 8) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const baseFreq = Math.min(820, 280 + speed * 14);
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.24);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playGroundImpact(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    if (now - this.lastImpactTime < 0.06) return;
    this.lastImpactTime = now;

    const vol = Math.max(0.08, Math.min(0.65, intensity));

    // Earthy dirt thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 + vol * 60, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.1);

    gain.gain.setValueAtTime(vol * 0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playFootstep(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.045);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playCatchOut(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const freqs = [440, 349.23, 261.63];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playCrowdCheer(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;

    // Warm celebratory applause burst + upbeat village chime
    const duration = 0.65;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * (Math.random() > 0.35 ? 0.55 : 0.15);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playDholakBeat(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const beats = [
      { t: 0, f: 135, v: 0.35 },
      { t: 0.11, f: 190, v: 0.28 },
      { t: 0.22, f: 145, v: 0.38 },
    ];
    for (const b of beats) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(b.f, now + b.t);
      osc.frequency.exponentialRampToValueAtTime(58, now + b.t + 0.09);
      gain.gain.setValueAtTime(b.v, now + b.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + b.t + 0.11);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + b.t);
      osc.stop(now + b.t + 0.12);
    }
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    // Cheerful Indian pentatonic-inspired fanfare (Sa Re Ga Pa Dha Sa)
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.09;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playDefeat(): void {
    if (!this.ctx || !this.masterGain || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 293.66, 261.63, 220.0];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.14;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.33);
    });
  }

  private startAmbientLoop(): void {
    if (!this.ctx || !this.ambientGain) return;

    // Gentle rural breeze (looped filtered pink-ish noise)
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.04;
    }

    const wind = this.ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    wind.connect(filter);
    filter.connect(this.ambientGain);
    wind.start();
    this.windNode = wind;

    // Periodic village bird chirps
    const scheduleBird = () => {
      if (!this.ctx || !this.ambientGain) return;
      if (this.ambientEnabled && this.ctx.state === 'running') {
        this.playBirdChirp();
      }
      this.birdTimer = window.setTimeout(scheduleBird, 2400 + Math.random() * 4800);
    };
    this.birdTimer = window.setTimeout(scheduleBird, 1500);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const chirps = 1 + Math.floor(Math.random() * 3);
    const baseFreq = 2100 + Math.random() * 1400;

    for (let i = 0; i < chirps; i++) {
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.35, t + 0.04);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, t + 0.08);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.08, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public dispose(): void {
    if (this.birdTimer !== null) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.windNode) {
      try {
        this.windNode.stop();
      } catch {
        // ignore if already stopped
      }
      this.windNode = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
