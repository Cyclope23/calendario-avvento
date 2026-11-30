/**
 * CONTROLLER — traduce tastiera, mouse e tocco in comandi per il Model,
 * fa girare il ciclo di gioco e chiede alla View di ridisegnare.
 */
import { GameModel, Input } from './model';
import { Renderer } from './renderer';
import { Sfx } from './sfx';

const GAME_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'enter']);

export class GameController {
  /** Comandi virtuali, usati dai pulsanti a schermo sui telefoni. */
  virtual: Input = { forward: 0, strafe: 0, turn: 0, fire: false };
  readonly sfx = new Sfx();

  private keys = new Set<string>();
  private mouseFire = false;
  private raf = 0;
  private last = 0;
  private running = false;

  constructor(
    readonly model: GameModel,
    private view: Renderer,
    private canvas: HTMLCanvasElement,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.preventDefault);
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.preventDefault);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  /** Inizia la partita, oppure ricomincia se è finita. */
  startOrRestart(): void {
    this.sfx.resume();
    const m = this.model;
    if (m.status === 'won' || m.status === 'lost') m.reset();
    m.start();
  }

  toggleMute(): boolean {
    this.sfx.muted = !this.sfx.muted;
    return this.sfx.muted;
  }

  private readInput(): Input {
    const k = this.keys;
    const v = this.virtual;
    const axis = (pos: string[], neg: string[]) => (pos.some((x) => k.has(x)) ? 1 : 0) - (neg.some((x) => k.has(x)) ? 1 : 0);
    return {
      forward: clamp1(axis(['w', 'arrowup'], ['s', 'arrowdown']) + v.forward),
      strafe: clamp1(axis(['d'], ['a']) + v.strafe),
      turn: clamp1(axis(['arrowright', 'e'], ['arrowleft', 'q']) + v.turn),
      fire: k.has(' ') || this.mouseFire || v.fire,
    };
  }

  private loop = (t: number): void => {
    if (!this.running) return;
    const dt = this.last ? (t - this.last) / 1000 : 0;
    this.last = t;
    this.model.tick(dt, this.readInput());
    for (const ev of this.model.events.splice(0)) this.sfx.play(ev.type);
    this.view.render(this.model);
    this.raf = requestAnimationFrame(this.loop);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTyping(e.target)) return;
    const key = e.key.toLowerCase();
    if (key === 'm') {
      this.view.showMap = !this.view.showMap;
      return;
    }
    if (!GAME_KEYS.has(key)) return;
    if (key === 'enter' || (key === ' ' && this.model.status !== 'playing')) {
      e.preventDefault();
      if (!e.repeat) this.startOrRestart();
      return;
    }
    if (this.model.status === 'playing') e.preventDefault();
    this.sfx.resume();
    this.keys.add(key);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseFire = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button !== 0) return;
    const wasPlaying = this.model.status === 'playing';
    this.sfx.resume();
    if (!wasPlaying) this.startOrRestart();
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      r?.catch?.(() => undefined);
    } catch {
      /* il puntatore bloccato è opzionale: restano tastiera e frecce */
    }
    if (wasPlaying) this.mouseFire = true;
  };

  private onMouseUp = (): void => {
    this.mouseFire = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (document.pointerLockElement === this.canvas) this.model.turn(e.movementX * 0.0028);
  };

  private preventDefault = (e: Event): void => e.preventDefault();
}

function clamp1(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}
