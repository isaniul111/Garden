// Procedural Web Audio API romantic garden ambience & bloom sound effects (zero external MP3 dependencies)

class GardenAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isMuted = true;
  private isInitialized = false;
  private chordTimer: number | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startAmbience(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    if (!this.isInitialized) {
      this.isInitialized = true;
      this.startGentleBreeze(ctx, this.masterGain);
      this.startWarmChordPad(ctx, this.masterGain);
    }

    this.setMuted(false);
  }

  public toggleMute(): boolean {
    if (!this.isInitialized && this.isMuted) {
      this.startAmbience();
      return false;
    }
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    if (!muted && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const target = muted ? 0 : 0.22;
    this.masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.35);
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  private startGentleBreeze(ctx: AudioContext, dest: AudioNode): void {
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.025;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.28;

    noise.connect(filter);
    filter.connect(breezeGain);
    breezeGain.connect(dest);
    noise.start();
  }

  private startWarmChordPad(ctx: AudioContext, dest: AudioNode): void {
    // Romantic Fmaj9 -> Dm9 -> Bbmaj7 -> C6 progression
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 329.63],
      [116.54, 174.61, 220.0, 293.66],
      [130.81, 196.0, 220.0, 261.63],
    ];
    let idx = 0;

    const playChord = () => {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const notes = chords[idx % chords.length];
      idx += 1;

      notes.forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 1.8);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.6);

        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + 5.8);
      });
    };

    playChord();
    this.chordTimer = window.setInterval(playChord, 5200);
  }

  public playBloomChime(): void {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      g.gain.setValueAtTime(0.0001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.06, now + i * 0.08 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 1.1);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 1.2);
    });
  }

  public playCloseChime(): void {
    if (this.isMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [783.99, 659.25, 523.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.0001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.045, now + i * 0.07 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.85);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.9);
    });
  }

  public dispose(): void {
    if (this.chordTimer !== null) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const gardenAudio = new GardenAudioSynth();
