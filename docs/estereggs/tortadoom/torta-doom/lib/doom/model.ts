/**
 * MODEL — stato e regole del gioco. Nessun riferimento a canvas, DOM o React:
 * si può testare e riusare ovunque.
 */
import { LEVEL_ROWS, Level, Point, parseLevel } from './level';
import { mulberry32 } from './rng';

export const MAX_CONDOTTA = 10;
/** Si perde quando il voto in condotta scende sotto il 6. */
export const LOSE_BELOW = 6;

const PLAYER_RADIUS = 0.22;
const ENEMY_RADIUS = 0.3;
const MOVE_SPEED = 3.2;
const TURN_SPEED = 2.4;
const PIE_SPEED = 12;
const PIE_LIFE = 1.6;
const COOLDOWN = 0.4;
const ATTACK_RANGE = 0.85;
const SEE_RANGE = 10;
const ENEMY_HP = 3;
const MAX_ENEMIES = 12;

export type Status = 'ready' | 'playing' | 'won' | 'lost';

export interface Input {
  forward: number; // -1..1
  strafe: number; // -1..1 (destra positivo)
  turn: number; // -1..1 (destra positivo)
  fire: boolean;
}

/** Macchia di crema sul volto (coordinate in pixel dello sprite 128x192). */
export interface Splat {
  x: number;
  y: number;
  r: number;
  seed: number;
}

export interface Player {
  x: number;
  y: number;
  angle: number;
  condotta: number;
}

export interface Enemy {
  id: number;
  name: string;
  /** Indice della foto nel roster: serve alla View per scegliere lo sprite. */
  faceIndex: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  alerted: boolean;
  defeated: boolean;
  hurtTimer: number;
  attackCd: number;
  wobble: number;
  splats: Splat[];
}

export interface Pie {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export interface Impact {
  x: number;
  y: number;
  z: number;
  age: number;
}

export type GameEventType = 'start' | 'throw' | 'hit' | 'defeat' | 'hurt' | 'alert' | 'wall' | 'win' | 'lose';
export interface GameEvent {
  type: GameEventType;
}

export interface Toast {
  text: string;
  ttl: number;
}

export class GameModel {
  readonly level: Level;
  player!: Player;
  enemies: Enemy[] = [];
  pies: Pie[] = [];
  impacts: Impact[] = [];
  events: GameEvent[] = [];
  status: Status = 'ready';
  score = 0;
  time = 0;
  thrown = 0;
  hits = 0;
  cooldown = 0;
  /** 1 → 0 durante l'animazione del lancio (usata dalla View). */
  throwAnim = 0;
  hurtFlash = 0;
  toast: Toast | null = null;

  private rng = mulberry32(1);
  private flow: number[][] = [];
  private flowKey = '';
  private nextId = 1;

  constructor(
    public readonly names: string[],
    private readonly seed = 2024,
  ) {
    this.level = parseLevel(LEVEL_ROWS);
    this.reset();
  }

  // ───────────────────────── ciclo di vita ─────────────────────────

  reset(): void {
    this.rng = mulberry32(this.seed);
    const L = this.level;
    this.player = { x: L.start.x, y: L.start.y, angle: 0.7, condotta: MAX_CONDOTTA };
    this.pies = [];
    this.impacts = [];
    this.events = [];
    this.score = 0;
    this.time = 0;
    this.thrown = 0;
    this.hits = 0;
    this.cooldown = 0;
    this.throwAnim = 0;
    this.hurtFlash = 0;
    this.toast = null;
    this.status = 'ready';

    const count = Math.max(1, Math.min(MAX_ENEMIES, this.names.length));
    const spots = this.pickSpots(count);
    this.enemies = spots.map((s, i) => ({
      id: this.nextId++,
      name: this.names[i] ?? `Prof. ${i + 1}`,
      faceIndex: i,
      x: s.x,
      y: s.y,
      hp: ENEMY_HP,
      maxHp: ENEMY_HP,
      speed: 1.0 + this.rng() * 0.7,
      alerted: false,
      defeated: false,
      hurtTimer: 0,
      attackCd: 0.6,
      wobble: this.rng() * 10,
      splats: [],
    }));
    this.flowKey = '';
    this.updateFlow();
  }

  start(): void {
    if (this.status === 'ready') {
      this.status = 'playing';
      this.emit('start');
    }
  }

  get aliveCount(): number {
    return this.enemies.filter((e) => !e.defeated).length;
  }

  get accuracy(): number {
    return this.thrown === 0 ? 0 : Math.round((this.hits / this.thrown) * 100);
  }

  // ───────────────────────── comandi ─────────────────────────

  /** Ruota il giocatore (usata anche dal mouse). */
  turn(delta: number): void {
    if (this.status !== 'playing') return;
    this.player.angle = wrapAngle(this.player.angle + delta);
  }

  throwPie(): void {
    if (this.status !== 'playing' || this.cooldown > 0) return;
    const p = this.player;
    const dx = Math.cos(p.angle);
    const dy = Math.sin(p.angle);
    this.pies.push({ x: p.x + dx * 0.35, y: p.y + dy * 0.35, vx: dx * PIE_SPEED, vy: dy * PIE_SPEED, age: 0 });
    this.cooldown = COOLDOWN;
    this.throwAnim = 1;
    this.thrown++;
    this.emit('throw');
  }

  // ───────────────────────── aggiornamento ─────────────────────────

  tick(rawDt: number, input: Input): void {
    const dt = Math.min(rawDt, 0.05);
    this.updateEffects(dt);
    if (this.status !== 'playing') return;

    this.time += dt;
    const p = this.player;

    p.angle = wrapAngle(p.angle + input.turn * TURN_SPEED * dt);
    this.movePlayer(input.forward, input.strafe, dt);
    this.updateFlow();

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (input.fire) this.throwPie();

    this.updatePies(dt);
    for (const e of this.enemies) this.updateEnemy(e, dt);

    if (this.status === 'playing' && this.aliveCount === 0) {
      this.status = 'won';
      this.score += Math.max(0, Math.round(1500 - this.time * 8));
      this.emit('win');
    }
  }

  private updateEffects(dt: number): void {
    this.throwAnim = Math.max(0, this.throwAnim - dt * 3);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    if (this.toast) {
      this.toast.ttl -= dt;
      if (this.toast.ttl <= 0) this.toast = null;
    }
    for (const im of this.impacts) im.age += dt;
    this.impacts = this.impacts.filter((im) => im.age < 0.55);
    for (const e of this.enemies) {
      e.wobble += dt;
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
    }
  }

  private movePlayer(forward: number, strafe: number, dt: number): void {
    const len = Math.hypot(forward, strafe);
    if (len === 0) return;
    const k = 1 / Math.max(1, len);
    const p = this.player;
    const fx = Math.cos(p.angle);
    const fy = Math.sin(p.angle);
    // vettore "destra" sullo schermo, con y verso il basso
    const rx = -fy;
    const ry = fx;
    const vx = (fx * forward + rx * strafe) * k * MOVE_SPEED * dt;
    const vy = (fy * forward + ry * strafe) * k * MOVE_SPEED * dt;

    if (this.isFree(p.x + vx, p.y, PLAYER_RADIUS) && !this.blockedByEnemy(p.x + vx, p.y)) p.x += vx;
    if (this.isFree(p.x, p.y + vy, PLAYER_RADIUS) && !this.blockedByEnemy(p.x, p.y + vy)) p.y += vy;
  }

  private blockedByEnemy(x: number, y: number): boolean {
    return this.enemies.some((e) => !e.defeated && Math.hypot(e.x - x, e.y - y) < 0.55);
  }

  private updatePies(dt: number): void {
    const survivors: Pie[] = [];
    for (const pie of this.pies) {
      pie.age += dt;
      const dist = Math.hypot(pie.vx, pie.vy) * dt;
      const steps = Math.max(1, Math.ceil(dist / 0.15));
      let alive = pie.age < PIE_LIFE;
      for (let s = 0; s < steps && alive; s++) {
        const nx = pie.x + (pie.vx * dt) / steps;
        const ny = pie.y + (pie.vy * dt) / steps;
        if (this.cellAt(Math.floor(nx), Math.floor(ny)) > 0) {
          this.impacts.push({ x: pie.x, y: pie.y, z: 0.45, age: 0 });
          this.emit('wall');
          alive = false;
          break;
        }
        pie.x = nx;
        pie.y = ny;
        const target = this.enemies.find((e) => !e.defeated && Math.hypot(e.x - nx, e.y - ny) < ENEMY_RADIUS + 0.12);
        if (target) {
          this.hitEnemy(target, nx, ny);
          alive = false;
        }
      }
      if (alive) survivors.push(pie);
    }
    this.pies = survivors;
  }

  private hitEnemy(e: Enemy, x: number, y: number): void {
    e.hp--;
    e.alerted = true;
    e.hurtTimer = 0.45;
    this.hits++;
    this.score += 100;
    e.splats.push({
      x: 64 + (this.rng() - 0.5) * 40,
      y: 46 + (this.rng() - 0.5) * 40,
      r: 13 + this.rng() * 9,
      seed: Math.floor(this.rng() * 1e6),
    });
    this.impacts.push({ x, y, z: 0.62, age: 0 });
    if (e.hp <= 0) {
      e.defeated = true;
      this.score += 300;
      this.toast = { text: `${e.name} infarinato!`, ttl: 2 };
      this.emit('defeat');
    } else {
      this.emit('hit');
    }
  }

  private updateEnemy(e: Enemy, dt: number): void {
    e.attackCd = Math.max(0, e.attackCd - dt);
    if (e.defeated) return;
    const p = this.player;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const sees = dist < SEE_RANGE && this.lineOfSight(e.x, e.y, p.x, p.y);

    if (!e.alerted && sees) {
      e.alerted = true;
      this.emit('alert');
    }
    if (!e.alerted || e.hurtTimer > 0) return;

    if (dist <= ATTACK_RANGE) {
      if (e.attackCd <= 0) {
        e.attackCd = 1.4;
        p.condotta -= 1;
        this.hurtFlash = 1;
        this.emit('hurt');
        if (p.condotta < LOSE_BELOW) {
          this.status = 'lost';
          this.emit('lose');
        }
      }
      return;
    }

    let tx = p.x;
    let ty = p.y;
    if (!sees) {
      const t = this.flowTarget(e);
      if (t) {
        tx = t.x;
        ty = t.y;
      }
    }
    const vx = tx - e.x;
    const vy = ty - e.y;
    const vl = Math.hypot(vx, vy) || 1;
    const step = Math.min(e.speed * dt, vl);
    this.moveEnemy(e, e.x + (vx / vl) * step, e.y + (vy / vl) * step);
  }

  private moveEnemy(e: Enemy, nx: number, ny: number): void {
    const p = this.player;
    if (this.isFree(nx, e.y, ENEMY_RADIUS) && Math.hypot(nx - p.x, e.y - p.y) > 0.5) e.x = nx;
    if (this.isFree(e.x, ny, ENEMY_RADIUS) && Math.hypot(e.x - p.x, ny - p.y) > 0.5) e.y = ny;
    // i professori non si sovrappongono
    for (const o of this.enemies) {
      if (o === e || o.defeated) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d > 0 && d < 0.55) {
        const push = (0.55 - d) / 2;
        const ux = (e.x - o.x) / d;
        const uy = (e.y - o.y) / d;
        if (this.isFree(e.x + ux * push, e.y, ENEMY_RADIUS)) e.x += ux * push;
        if (this.isFree(e.x, e.y + uy * push, ENEMY_RADIUS)) e.y += uy * push;
      }
    }
  }

  // ───────────────────────── mappa e percorsi ─────────────────────────

  cellAt(cx: number, cy: number): number {
    const L = this.level;
    if (cx < 0 || cy < 0 || cx >= L.width || cy >= L.height) return 1;
    return L.grid[cy][cx];
  }

  private isFree(x: number, y: number, r: number): boolean {
    return (
      this.cellAt(Math.floor(x - r), Math.floor(y - r)) === 0 &&
      this.cellAt(Math.floor(x + r), Math.floor(y - r)) === 0 &&
      this.cellAt(Math.floor(x - r), Math.floor(y + r)) === 0 &&
      this.cellAt(Math.floor(x + r), Math.floor(y + r)) === 0
    );
  }

  lineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
    const d = Math.hypot(bx - ax, by - ay);
    const steps = Math.ceil(d / 0.15);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.cellAt(Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t)) > 0) return false;
    }
    return true;
  }

  /** Distanze (in celle) dal giocatore: serve ai professori per aggirare i muri. */
  private updateFlow(): void {
    const { width, height } = this.level;
    const cx = Math.floor(this.player.x);
    const cy = Math.floor(this.player.y);
    const key = `${cx},${cy}`;
    if (key === this.flowKey) return;
    this.flowKey = key;

    const flow: number[][] = Array.from({ length: height }, () => new Array<number>(width).fill(Infinity));
    flow[cy][cx] = 0;
    const queue: Point[] = [{ x: cx, y: cy }];
    for (let qi = 0; qi < queue.length; qi++) {
      const c = queue[qi];
      for (const [ox, oy] of NEIGHBORS) {
        const nx = c.x + ox;
        const ny = c.y + oy;
        if (this.cellAt(nx, ny) !== 0 || flow[ny][nx] !== Infinity) continue;
        if (ox !== 0 && oy !== 0 && (this.cellAt(c.x + ox, c.y) !== 0 || this.cellAt(c.x, c.y + oy) !== 0)) continue;
        flow[ny][nx] = flow[c.y][c.x] + 1;
        queue.push({ x: nx, y: ny });
      }
    }
    this.flow = flow;
  }

  private flowTarget(e: Enemy): Point | null {
    const cx = Math.floor(e.x);
    const cy = Math.floor(e.y);
    let best = this.flow[cy]?.[cx] ?? Infinity;
    let target: Point | null = null;
    for (const [ox, oy] of NEIGHBORS) {
      const nx = cx + ox;
      const ny = cy + oy;
      if (this.cellAt(nx, ny) !== 0) continue;
      if (ox !== 0 && oy !== 0 && (this.cellAt(cx + ox, cy) !== 0 || this.cellAt(cx, cy + oy) !== 0)) continue;
      const v = this.flow[ny][nx];
      if (v < best) {
        best = v;
        target = { x: nx + 0.5, y: ny + 0.5 };
      }
    }
    return target;
  }

  private pickSpots(n: number): Point[] {
    const L = this.level;
    const spots = shuffle(L.spawns.slice(), this.rng).slice(0, n);
    if (spots.length < n) {
      const extra: Point[] = [];
      for (let y = 0; y < L.height; y++) {
        for (let x = 0; x < L.width; x++) {
          if (L.grid[y][x] !== 0) continue;
          const c = { x: x + 0.5, y: y + 0.5 };
          if (Math.hypot(c.x - L.start.x, c.y - L.start.y) < 7) continue;
          extra.push(c);
        }
      }
      for (const c of shuffle(extra, this.rng)) {
        if (spots.length >= n) break;
        if (spots.every((s) => Math.hypot(s.x - c.x, s.y - c.y) > 2)) spots.push(c);
      }
    }
    return spots;
  }

  private emit(type: GameEventType): void {
    this.events.push({ type });
    if (this.events.length > 64) this.events.shift();
  }
}

const NEIGHBORS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  return ((a % t) + t) % t;
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
