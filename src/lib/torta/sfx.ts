/** VIEW — effetti sonori sintetizzati con WebAudio (nessun file audio da caricare). */
import type { GameEventType } from './model';

export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;

  /** Va chiamato dentro un gesto dell'utente (click, tasto) per sbloccare l'audio. */
  resume(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext ?? w.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    void this.ctx?.resume?.();
  }

  play(type: GameEventType): void {
    if (this.muted || !this.ctx) return;
    switch (type) {
      case 'throw':
        this.tone(420, 160, 0.14, 'triangle', 0.12);
        break;
      case 'hit':
        this.noise(0.14, 0.22, 1400);
        this.tone(200, 110, 0.12, 'sine', 0.12);
        break;
      case 'wall':
        this.noise(0.1, 0.12, 900);
        break;
      case 'defeat':
        this.noise(0.2, 0.25, 1800);
        this.tone(330, 660, 0.22, 'square', 0.08);
        break;
      case 'hurt':
        this.tone(120, 70, 0.25, 'sawtooth', 0.14);
        break;
      case 'alert':
        this.tone(260, 330, 0.08, 'square', 0.05);
        break;
      case 'start':
        this.tone(330, 440, 0.15, 'triangle', 0.1);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.2, 'triangle', 0.12, i * 0.14));
        break;
      case 'lose':
        [330, 262, 196].forEach((f, i) => this.tone(f, f * 0.9, 0.3, 'sawtooth', 0.1, i * 0.2));
        break;
    }
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, cutoff: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }
}
