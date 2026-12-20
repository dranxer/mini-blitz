import { WeaponId } from '@shared/types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  public muted = false;

  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.32;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.32, this.ctx.currentTime, 0.04);
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType = 'triangle', vol = 0.2, delay = 0): void {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, vol = 0.24, hp = 300, lp = 3800): void {
    if (!this.ctx || !this.master || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'highpass';
    f1.frequency.value = hp;
    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'lowpass';
    f2.frequency.value = lp;
    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f1);
    f1.connect(f2);
    f2.connect(g);
    g.connect(this.master);
    src.start(now);
  }

  playShot(weapon: WeaponId): void {
    if (weapon === 'pistol') {
      this.tone(420, 120, 0.08, 'square', 0.16);
      this.noise(0.06, 0.2, 600, 3500);
    } else if (weapon === 'uzi') {
      this.tone(540 + Math.random() * 60, 180, 0.045, 'sawtooth', 0.12);
      this.noise(0.04, 0.14, 900, 4200);
    } else if (weapon === 'rifle') {
      this.tone(360, 95, 0.08, 'sawtooth', 0.18);
      this.noise(0.075, 0.22, 500, 3800);
    } else if (weapon === 'shotgun') {
      this.tone(180, 42, 0.18, 'sawtooth', 0.3);
      this.noise(0.18, 0.34, 150, 2400);
    } else if (weapon === 'sniper') {
      this.tone(720, 68, 0.24, 'sawtooth', 0.32);
      this.noise(0.2, 0.32, 800, 6000);
    } else if (weapon === 'rpg') {
      this.tone(240, 80, 0.28, 'sawtooth', 0.25);
      this.noise(0.26, 0.22, 200, 1600);
    } else {
      this.noise(0.08, 0.14, 300, 1400);
    }
  }

  playExplosion(big = true): void {
    this.tone(big ? 130 : 180, 28, big ? 0.44 : 0.28, 'sawtooth', big ? 0.38 : 0.26);
    this.noise(big ? 0.46 : 0.26, big ? 0.36 : 0.24, 50, 1500);
  }

  playHit(): void {
    this.tone(680, 340, 0.055, 'triangle', 0.18);
  }

  playReload(): void {
    this.tone(420, 560, 0.06, 'square', 0.12);
    this.tone(680, 840, 0.07, 'square', 0.12, 0.09);
  }

  playPickup(): void {
    this.tone(540, 810, 0.09, 'triangle', 0.2);
    this.tone(810, 1180, 0.14, 'sine', 0.22, 0.07);
  }

  playGrenadeBounce(): void {
    this.tone(420, 280, 0.04, 'triangle', 0.1);
  }

  playKO(isLocalKill: boolean): void {
    if (isLocalKill) {
      this.tone(523, 523, 0.09, 'triangle', 0.24);
      this.tone(659, 659, 0.09, 'triangle', 0.24, 0.08);
      this.tone(784, 1046, 0.24, 'sine', 0.28, 0.16);
    } else {
      this.tone(290, 75, 0.36, 'sawtooth', 0.24);
    }
  }
}
