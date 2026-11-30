/**
 * VIEW — raycasting in stile Wolfenstein/Doom su <canvas>, sprite, arma in prima persona e HUD.
 * Legge il Model, non lo modifica mai.
 */
import { Enemy, GameModel, LOSE_BELOW, MAX_CONDOTTA } from './model';
import { FaceSource, SPRITE_H, SPRITE_W, makeImpactSprite, makePieSprite, makeProfessorSprite } from './sprites';

type RGB = [number, number, number];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rgb = (c: RGB, f: number) => `rgb(${(c[0] * f) | 0},${(c[1] * f) | 0},${(c[2] * f) | 0})`;

const NOTE_COLORS: RGB[] = [
  [250, 250, 240],
  [255, 232, 120],
  [170, 220, 255],
  [255, 180, 190],
];

interface Drawable {
  kind: 'enemy' | 'pie' | 'impact';
  x: number;
  y: number;
  d2: number;
  enemy?: Enemy;
  age?: number;
  z?: number;
}

export class Renderer {
  readonly W = 480;
  readonly H = 300;
  showMap = true;

  private ctx: CanvasRenderingContext2D;
  private zbuf: Float32Array;
  private faces: (FaceSource | null)[] = [];
  private cache = new Map<number, { canvas: HTMLCanvasElement; key: string }>();
  private pieSprite = makePieSprite();
  private impactSprite = makeImpactSprite();
  private ceil: CanvasGradient;
  private floor: CanvasGradient;
  private readonly planeLen = Math.tan((66 * Math.PI) / 360);

  constructor(private canvas: HTMLCanvasElement) {
    canvas.width = this.W;
    canvas.height = this.H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D non disponibile');
    this.ctx = ctx;
    this.zbuf = new Float32Array(this.W);
    this.ceil = ctx.createLinearGradient(0, 0, 0, this.H / 2);
    this.ceil.addColorStop(0, '#0d1126');
    this.ceil.addColorStop(1, '#2c3566');
    this.floor = ctx.createLinearGradient(0, this.H / 2, 0, this.H);
    this.floor.addColorStop(0, '#25202b');
    this.floor.addColorStop(1, '#8c7556');
  }

  /** Foto dei professori, nello stesso ordine dei nomi passati al Model. */
  setFaces(faces: (FaceSource | null)[]): void {
    this.faces = faces;
    this.cache.clear();
  }

  render(m: GameModel): void {
    const { ctx, W, H } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = this.ceil;
    ctx.fillRect(0, 0, W, H / 2);
    ctx.fillStyle = this.floor;
    ctx.fillRect(0, H / 2, W, H / 2);

    this.drawWalls(m);
    const target = this.drawSprites(m);
    this.drawWeapon(m);
    this.drawHud(m, target);
  }

  // ───────────────────────── muri ─────────────────────────

  private drawWalls(m: GameModel): void {
    const { ctx, W, H } = this;
    const p = m.player;
    const dirX = Math.cos(p.angle);
    const dirY = Math.sin(p.angle);
    const planeX = -dirY * this.planeLen;
    const planeY = dirX * this.planeLen;

    for (let x = 0; x < W; x++) {
      const cam = (2 * x) / W - 1;
      const rdx = dirX + planeX * cam;
      const rdy = dirY + planeY * cam;
      let mapX = Math.floor(p.x);
      let mapY = Math.floor(p.y);
      const ddx = rdx === 0 ? 1e30 : Math.abs(1 / rdx);
      const ddy = rdy === 0 ? 1e30 : Math.abs(1 / rdy);
      let stepX: number;
      let stepY: number;
      let sideX: number;
      let sideY: number;
      if (rdx < 0) {
        stepX = -1;
        sideX = (p.x - mapX) * ddx;
      } else {
        stepX = 1;
        sideX = (mapX + 1 - p.x) * ddx;
      }
      if (rdy < 0) {
        stepY = -1;
        sideY = (p.y - mapY) * ddy;
      } else {
        stepY = 1;
        sideY = (mapY + 1 - p.y) * ddy;
      }
      let side = 0;
      let cell = 0;
      let guard = 0;
      while (cell === 0 && guard++ < 64) {
        if (sideX < sideY) {
          sideX += ddx;
          mapX += stepX;
          side = 0;
        } else {
          sideY += ddy;
          mapY += stepY;
          side = 1;
        }
        cell = m.cellAt(mapX, mapY);
      }
      const dist = Math.max(0.05, side === 0 ? sideX - ddx : sideY - ddy);
      this.zbuf[x] = dist;

      let u = side === 0 ? p.y + dist * rdy : p.x + dist * rdx;
      u -= Math.floor(u);
      if ((side === 0 && rdx > 0) || (side === 1 && rdy < 0)) u = 1 - u;

      const h = H / dist;
      const y0 = H / 2 - h / 2;
      const f = clamp(1.15 - dist / 14, 0.18, 1) * (side === 1 ? 0.78 : 1);
      this.drawSlice(ctx, cell, x, y0, h, u, f);
    }
  }

  private drawSlice(ctx: CanvasRenderingContext2D, type: number, x: number, y0: number, h: number, u: number, f: number): void {
    if (type === 1) {
      // armadietti
      ctx.fillStyle = rgb([52, 92, 150], f);
      ctx.fillRect(x, y0, 1, h);
      const seg = (u * 3) % 1;
      if (seg < 0.05 || seg > 0.95) {
        ctx.fillStyle = rgb([18, 32, 58], f);
        ctx.fillRect(x, y0, 1, h);
      } else {
        ctx.fillStyle = rgb([28, 52, 92], f);
        ctx.fillRect(x, y0 + h * 0.1, 1, h * 0.09);
        ctx.fillRect(x, y0 + h * 0.23, 1, h * 0.04);
        if (seg > 0.72 && seg < 0.82) {
          ctx.fillStyle = rgb([205, 205, 215], f);
          ctx.fillRect(x, y0 + h * 0.5, 1, h * 0.12);
        }
      }
    } else if (type === 3) {
      // bacheca di sughero con foglietti
      const edge = u < 0.06 || u > 0.94;
      ctx.fillStyle = rgb(edge ? [96, 62, 36] : [176, 124, 72], f);
      ctx.fillRect(x, y0, 1, h);
      ctx.fillStyle = rgb([96, 62, 36], f);
      ctx.fillRect(x, y0, 1, h * 0.07);
      ctx.fillRect(x, y0 + h * 0.93, 1, h * 0.07);
      const idx = Math.floor(u * 4);
      const seg = (u * 4) % 1;
      if (!edge && seg > 0.12 && seg < 0.88) {
        ctx.fillStyle = rgb(NOTE_COLORS[idx % NOTE_COLORS.length], f);
        ctx.fillRect(x, y0 + h * (0.24 + 0.12 * (idx % 2)), 1, h * 0.3);
        ctx.fillStyle = rgb([200, 40, 40], f);
        if (seg > 0.46 && seg < 0.54) ctx.fillRect(x, y0 + h * (0.24 + 0.12 * (idx % 2)), 1, h * 0.04);
      }
    } else {
      // parete d'aula con fascia blu e zoccolino
      ctx.fillStyle = rgb([226, 214, 185], f);
      ctx.fillRect(x, y0, 1, h);
      ctx.fillStyle = rgb([58, 108, 168], f);
      ctx.fillRect(x, y0 + h * 0.55, 1, h * 0.12);
      ctx.fillStyle = rgb([88, 68, 48], f);
      ctx.fillRect(x, y0 + h * 0.92, 1, h * 0.08);
      if (u < 0.02 || u > 0.98) {
        ctx.fillStyle = rgb([170, 156, 128], f);
        ctx.fillRect(x, y0, 1, h);
      }
    }
  }

  // ───────────────────────── sprite ─────────────────────────

  /** Disegna professori, torte e schizzi; ritorna il professore sotto il mirino. */
  private drawSprites(m: GameModel): Enemy | null {
    const { ctx, W, H } = this;
    const p = m.player;
    const dirX = Math.cos(p.angle);
    const dirY = Math.sin(p.angle);
    const planeX = -dirY * this.planeLen;
    const planeY = dirX * this.planeLen;
    const invDet = 1 / (planeX * dirY - dirX * planeY);

    const list: Drawable[] = [];
    for (const e of m.enemies) list.push({ kind: 'enemy', x: e.x, y: e.y, d2: (e.x - p.x) ** 2 + (e.y - p.y) ** 2, enemy: e });
    for (const q of m.pies) list.push({ kind: 'pie', x: q.x, y: q.y, d2: (q.x - p.x) ** 2 + (q.y - p.y) ** 2 });
    for (const im of m.impacts) list.push({ kind: 'impact', x: im.x, y: im.y, d2: (im.x - p.x) ** 2 + (im.y - p.y) ** 2, age: im.age, z: im.z });
    list.sort((a, b) => b.d2 - a.d2);

    let target: Enemy | null = null;
    for (const d of list) {
      const sx = d.x - p.x;
      const sy = d.y - p.y;
      const tx = invDet * (dirY * sx - dirX * sy);
      const ty = invDet * (-planeY * sx + planeX * sy);
      if (ty < 0.12) continue;
      const screenX = Math.floor((W / 2) * (1 + tx / ty));
      const unit = H / ty; // altezza di un muro a questa distanza
      const floorY = H / 2 + unit / 2;

      let sprite: HTMLCanvasElement;
      let sw: number;
      let sh: number;
      let drawH: number;
      let drawW: number;
      let drawY: number;
      let alpha = 1;

      if (d.kind === 'enemy' && d.enemy) {
        const e = d.enemy;
        sprite = this.enemySprite(e);
        sw = SPRITE_W;
        sh = SPRITE_H;
        drawH = unit * 0.9;
        drawW = drawH * (SPRITE_W / SPRITE_H);
        const bob = e.defeated ? 0 : e.alerted ? Math.abs(Math.sin(e.wobble * 7)) * 0.035 : Math.sin(e.wobble * 2) * 0.01;
        const shake = e.hurtTimer > 0 ? Math.sin(e.wobble * 60) * 0.03 * unit : 0;
        drawY = floorY - drawH - bob * unit;
        const startX = Math.floor(screenX - drawW / 2 + shake);
        this.blitStripes(sprite, sw, sh, startX, drawW, drawY, drawH, ty, 1);
        if (!e.defeated && W / 2 >= startX && W / 2 < startX + drawW && ty < this.zbuf[Math.floor(W / 2)]) target = e;
        continue;
      }
      if (d.kind === 'pie') {
        sprite = this.pieSprite;
        sw = 40;
        sh = 40;
        drawH = unit * 0.22;
        drawW = drawH;
        drawY = H / 2 + (0.5 - 0.4) * unit - drawH / 2;
      } else {
        const t = (d.age ?? 0) / 0.55;
        sprite = this.impactSprite;
        sw = 64;
        sh = 64;
        drawH = unit * (0.25 + 0.3 * t);
        drawW = drawH;
        drawY = H / 2 + (0.5 - (d.z ?? 0.45)) * unit - drawH / 2;
        alpha = 1 - t * t;
      }
      this.blitStripes(sprite, sw, sh, Math.floor(screenX - drawW / 2), drawW, drawY, drawH, ty, alpha);
    }
    ctx.globalAlpha = 1;
    return target;
  }

  private blitStripes(img: HTMLCanvasElement, sw: number, sh: number, startX: number, w: number, y: number, h: number, depth: number, alpha: number): void {
    const { ctx, W } = this;
    ctx.globalAlpha = alpha;
    const from = Math.max(0, startX);
    const to = Math.min(W, Math.ceil(startX + w));
    for (let x = from; x < to; x++) {
      if (depth >= this.zbuf[x]) continue;
      const tx = Math.min(sw - 1, Math.floor(((x - startX) * sw) / w));
      ctx.drawImage(img, tx, 0, 1, sh, x, y, 1, h);
    }
    ctx.globalAlpha = 1;
  }

  private enemySprite(e: Enemy): HTMLCanvasElement {
    const key = `${e.splats.length}-${e.defeated}`;
    const cached = this.cache.get(e.faceIndex);
    if (cached && cached.key === key) return cached.canvas;
    const canvas = makeProfessorSprite({
      face: this.faces[e.faceIndex] ?? null,
      seed: e.faceIndex + 1,
      splats: e.splats,
      defeated: e.defeated,
    });
    this.cache.set(e.faceIndex, { canvas, key });
    return canvas;
  }

  // ───────────────────────── arma in prima persona ─────────────────────────

  private drawWeapon(m: GameModel): void {
    const { ctx, W, H } = this;
    const t = m.throwAnim; // 1 → 0
    const bobX = Math.sin(m.time * 7) * 2;
    let lift = 0;
    let scale = 1;
    let visible = true;
    if (t > 0.35) {
      const k = (1 - t) / 0.65;
      lift = k * 80;
      scale = 1 - k * 0.55;
    } else if (t > 0) {
      const k = 1 - t / 0.35;
      lift = -(1 - k) * 50;
    }
    if (m.status === 'ready') visible = true;
    const cx = W / 2 + 96 + bobX;
    const baseY = H - 40;

    // manica e mano
    ctx.fillStyle = '#2f4f6f';
    ctx.beginPath();
    ctx.moveTo(cx - 40, H);
    ctx.lineTo(cx - 18 + (t > 0.35 ? 0 : 0), baseY - lift * 0.4 + 14);
    ctx.lineTo(cx + 36, baseY - lift * 0.4 + 14);
    ctx.lineTo(cx + 62, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e8bd96';
    ctx.beginPath();
    ctx.ellipse(cx + 10, baseY - lift * 0.5 + 12, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!visible) return;
    const py = baseY - lift;
    ctx.save();
    ctx.translate(cx + 10, py);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#7d828c';
    ctx.beginPath();
    ctx.ellipse(0, 6, 44, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9ced8';
    ctx.beginPath();
    ctx.ellipse(0, 1, 44, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff4dc';
    ctx.beginPath();
    ctx.ellipse(0, -8, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e6cf9e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 20, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d2222d';
    ctx.beginPath();
    ctx.arc(0, -24, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ───────────────────────── HUD ─────────────────────────

  private text(s: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left', size = 11): void {
    const { ctx } = this;
    ctx.font = `bold ${size}px "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000';
    ctx.fillText(s, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }

  private drawHud(m: GameModel, target: Enemy | null): void {
    const { ctx, W, H } = this;
    const p = m.player;

    if (m.hurtFlash > 0) {
      ctx.fillStyle = `rgba(220,0,0,${m.hurtFlash * 0.38})`;
      ctx.fillRect(0, 0, W, H);
    }

    // condotta
    this.text(`VOTO IN CONDOTTA: ${p.condotta}`, 8, 14, '#ffffff');
    for (let i = 0; i < MAX_CONDOTTA; i++) {
      const filled = i < p.condotta;
      ctx.fillStyle = !filled ? 'rgba(255,255,255,0.18)' : p.condotta >= 8 ? '#4cd964' : p.condotta > LOSE_BELOW - 1 ? '#ffcc00' : '#ff3b30';
      ctx.fillRect(8 + i * 11, 19, 9, 7);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(8 + (LOSE_BELOW - 1) * 11 - 1, 17, 1, 11);

    this.text(`PUNTI ${m.score}`, W / 2, 14, '#ffd34d', 'center', 12);

    // elenco professori
    let y = 14;
    for (const e of m.enemies) {
      const name = e.name.length > 17 ? `${e.name.slice(0, 16)}…` : e.name;
      if (e.defeated) this.text(`${name} KO`, W - 8, y, '#7cfc9a', 'right', 10);
      else this.text(`${name} ${'●'.repeat(e.hp)}${'○'.repeat(e.maxHp - e.hp)}`, W - 8, y, '#ffffff', 'right', 10);
      y += 11;
    }

    // mirino
    ctx.strokeStyle = target ? '#ff5a4f' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 8, H / 2);
    ctx.lineTo(W / 2 - 3, H / 2);
    ctx.moveTo(W / 2 + 3, H / 2);
    ctx.lineTo(W / 2 + 8, H / 2);
    ctx.moveTo(W / 2, H / 2 - 8);
    ctx.lineTo(W / 2, H / 2 - 3);
    ctx.moveTo(W / 2, H / 2 + 3);
    ctx.lineTo(W / 2, H / 2 + 8);
    ctx.stroke();
    if (target) this.text(target.name, W / 2, H / 2 + 26, '#ffffff', 'center', 10);

    if (m.toast) this.text(m.toast.text, W / 2, 44, '#ffd34d', 'center', 14);

    if (this.showMap) this.drawMinimap(m);

    if (m.status === 'ready') {
      this.overlay('TORTA IN FACCIA!', [
        `Infarina tutti i ${m.enemies.length} professori prima che ti becchino`,
        'WASD/frecce: muovi · mouse o ←→: gira · SPAZIO/click: lancia',
        'Clicca o premi INVIO per iniziare',
      ]);
    } else if (m.status === 'won') {
      this.overlay('BUON NATALE!', [
        'Tutti i professori sono ricoperti di crema!',
        `Punti ${m.score} · Precisione ${m.accuracy}% · Tempo ${Math.round(m.time)}s`,
        'Premi INVIO o clicca per rigiocare',
      ]);
    } else if (m.status === 'lost') {
      this.overlay('5 IN CONDOTTA!', ['I professori ti hanno preso.', `Ne hai infarinati ${m.enemies.length - m.aliveCount} su ${m.enemies.length}`, 'Premi INVIO o clicca per riprovare']);
    }
  }

  private overlay(title: string, lines: string[]): void {
    const { ctx, W, H } = this;
    ctx.fillStyle = 'rgba(6,10,28,0.72)';
    ctx.fillRect(0, H / 2 - 62, W, 124);
    this.text(title, W / 2, H / 2 - 22, '#ffd34d', 'center', 28);
    lines.forEach((l, i) => this.text(l, W / 2, H / 2 + 4 + i * 16, i === lines.length - 1 ? '#ffffff' : '#c9d3ff', 'center', 11));
  }

  private drawMinimap(m: GameModel): void {
    const { ctx, H } = this;
    const s = 3;
    const L = m.level;
    const ox = 8;
    const oy = H - L.height * s - 8;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(ox - 2, oy - 2, L.width * s + 4, L.height * s + 4);
    for (let y = 0; y < L.height; y++) {
      for (let x = 0; x < L.width; x++) {
        if (L.grid[y][x] > 0) {
          ctx.fillStyle = 'rgba(150,170,220,0.75)';
          ctx.fillRect(ox + x * s, oy + y * s, s, s);
        }
      }
    }
    for (const e of m.enemies) {
      ctx.fillStyle = e.defeated ? '#7cfc9a' : '#ff5a4f';
      ctx.fillRect(ox + e.x * s - 1, oy + e.y * s - 1, 3, 3);
    }
    const p = m.player;
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(ox + p.x * s - 1, oy + p.y * s - 1, 3, 3);
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox + p.x * s, oy + p.y * s);
    ctx.lineTo(ox + p.x * s + Math.cos(p.angle) * 6, oy + p.y * s + Math.sin(p.angle) * 6);
    ctx.stroke();
  }
}
