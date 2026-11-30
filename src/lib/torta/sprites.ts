/**
 * VIEW — generazione procedurale degli sprite (professore, torta, macchia di crema).
 * Il volto del professore è la foto caricata, ritagliata a ellisse sopra un corpo disegnato.
 */
import { mulberry32 } from './rng';

export const SPRITE_W = 128;
export const SPRITE_H = 192;
const TAU = Math.PI * 2;

export interface FaceSource {
  image: CanvasImageSource;
  width: number;
  height: number;
}

export interface SplatLike {
  x: number;
  y: number;
  r: number;
  seed: number;
}

const JACKETS = ['#2f4f6f', '#6b3b3b', '#3d5a3a', '#5b4a7a', '#7a6a3a', '#4a4a55', '#2a5a66', '#6a4a2a'];
const TIES = ['#b3261e', '#e0a31a', '#2d7d46', '#7a3d9a', '#1d6fb8'];
const SKINS = ['#f1c9a5', '#e0ac82', '#c68e64', '#f5d7b8', '#a56d47'];
const HAIRS = ['#2b1d12', '#6b4a2b', '#9a9a9a', '#111111', '#a8561f', '#d9c27a'];
const CREAM = '#fff4dc';
const CREAM_EDGE = '#e6cf9e';

function newCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas 2D non disponibile');
  return [c, g];
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function circle(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

function drawSplat(g: CanvasRenderingContext2D, s: SplatLike): void {
  const rnd = mulberry32(s.seed);
  g.fillStyle = CREAM;
  g.strokeStyle = CREAM_EDGE;
  g.lineWidth = 2;
  const blobs: [number, number, number][] = [[s.x, s.y, s.r]];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * TAU;
    const d = s.r * (0.6 + rnd() * 0.5);
    blobs.push([s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, s.r * (0.35 + rnd() * 0.3)]);
  }
  for (const [x, y, r] of blobs) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
  }
  for (const [x, y, r] of blobs) circle(g, x, y, r);
  // colature
  for (let i = 0; i < 3; i++) {
    const dx = s.x + (rnd() - 0.5) * s.r * 1.4;
    const len = s.r * (0.6 + rnd() * 0.9);
    g.fillStyle = CREAM;
    rr(g, dx - 2.5, s.y, 5, len, 2.5);
    g.fill();
    circle(g, dx, s.y + len, 3.2);
  }
}

function drawCartoonFace(g: CanvasRenderingContext2D, seed: number, skin: string): void {
  g.fillStyle = skin;
  g.fillRect(20, 0, 90, 100);
  const hair = HAIRS[seed % HAIRS.length];
  g.fillStyle = hair;
  if (seed % 4 === 0) {
    circle(g, 31, 40, 8);
    circle(g, 97, 40, 8);
  } else {
    g.beginPath();
    g.ellipse(64, 20, 38, 22, 0, 0, TAU);
    g.fill();
  }
  // occhi
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(51, 48, 7, 8, 0, 0, TAU);
  g.ellipse(77, 48, 7, 8, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#1a1a22';
  circle(g, 52, 49, 3.5);
  circle(g, 76, 49, 3.5);
  // sopracciglia severe
  g.strokeStyle = hair;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(42, 36);
  g.lineTo(58, 41);
  g.moveTo(86, 36);
  g.lineTo(70, 41);
  g.stroke();
  // naso e bocca
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.beginPath();
  g.ellipse(64, 60, 5, 7, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#7a2a2a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(64, 82, 11, Math.PI * 1.15, Math.PI * 1.85);
  g.stroke();
  if (seed % 3 === 0) {
    g.fillStyle = hair;
    rr(g, 50, 70, 28, 6, 3);
    g.fill();
  }
  if (seed % 2 === 0) {
    g.strokeStyle = '#222';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(51, 48, 11, 0, TAU);
    g.moveTo(88, 48);
    g.arc(77, 48, 11, 0, TAU);
    g.moveTo(62, 47);
    g.lineTo(66, 47);
    g.stroke();
  }
}

function drawHead(g: CanvasRenderingContext2D, face: FaceSource | null, seed: number, skin: string): void {
  g.save();
  g.beginPath();
  g.ellipse(64, 46, 34, 40, 0, 0, TAU);
  g.clip();
  if (face) {
    const scale = Math.max(68 / face.width, 80 / face.height);
    const dw = face.width * scale;
    const dh = face.height * scale;
    const dx = 64 - dw / 2;
    // nelle foto a mezzo busto il volto sta nella parte alta
    const dy = Math.min(6, Math.max(86 - dh, 46 - dh * 0.42));
    g.drawImage(face.image, dx, dy, dw, dh);
  } else {
    drawCartoonFace(g, seed, skin);
  }
  g.restore();
  g.lineWidth = 3;
  g.strokeStyle = '#14141a';
  g.beginPath();
  g.ellipse(64, 46, 34, 40, 0, 0, TAU);
  g.stroke();
}

function drawStar(g: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
}

export function makeProfessorSprite(o: {
  face: FaceSource | null;
  seed: number;
  splats: SplatLike[];
  defeated: boolean;
}): HTMLCanvasElement {
  const [c, g] = newCanvas(SPRITE_W, SPRITE_H);
  const jacket = JACKETS[o.seed % JACKETS.length];
  const skin = SKINS[(o.seed * 3) % SKINS.length];
  const outline = '#0c0c12';

  // ombra
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  g.ellipse(64, 187, 40, 6, 0, 0, TAU);
  g.fill();

  // gambe e scarpe
  g.fillStyle = '#23232b';
  rr(g, 40, 134, 19, 50, 5);
  g.fill();
  rr(g, 69, 134, 19, 50, 5);
  g.fill();
  g.fillStyle = '#0d0d10';
  rr(g, 35, 176, 27, 11, 4);
  g.fill();
  rr(g, 66, 176, 27, 11, 4);
  g.fill();

  // braccia
  g.fillStyle = jacket;
  g.strokeStyle = outline;
  g.lineWidth = 2;
  rr(g, 15, 86, 20, 58, 9);
  g.fill();
  g.stroke();
  rr(g, 93, 86, 20, 58, 9);
  g.fill();
  g.stroke();
  g.fillStyle = skin;
  circle(g, 25, 147, 9);
  circle(g, 103, 147, 9);

  // registro di classe in mano
  g.fillStyle = '#b3261e';
  rr(g, 100, 126, 24, 30, 3);
  g.fill();
  g.fillStyle = '#f5e9c8';
  g.fillRect(104, 132, 16, 4);
  g.fillRect(104, 140, 16, 3);
  g.fillStyle = skin;
  circle(g, 103, 148, 8);

  // collo e busto
  g.fillStyle = skin;
  rr(g, 54, 70, 20, 18, 4);
  g.fill();
  g.fillStyle = jacket;
  g.strokeStyle = outline;
  rr(g, 30, 80, 68, 68, 14);
  g.fill();
  g.stroke();
  g.fillStyle = '#f3f3f3';
  g.beginPath();
  g.moveTo(52, 82);
  g.lineTo(76, 82);
  g.lineTo(64, 120);
  g.closePath();
  g.fill();
  g.fillStyle = TIES[o.seed % TIES.length];
  g.beginPath();
  g.moveTo(61, 84);
  g.lineTo(67, 84);
  g.lineTo(70, 108);
  g.lineTo(64, 120);
  g.lineTo(58, 108);
  g.closePath();
  g.fill();

  drawHead(g, o.face, o.seed, skin);

  for (const s of o.splats) drawSplat(g, s);

  if (o.defeated) {
    // volto sommerso dalla crema + macchie sul busto
    drawSplat(g, { x: 64, y: 56, r: 30, seed: o.seed + 7 });
    drawSplat(g, { x: 50, y: 108, r: 14, seed: o.seed + 11 });
    drawSplat(g, { x: 82, y: 98, r: 10, seed: o.seed + 13 });
    g.fillStyle = CREAM;
    g.beginPath();
    g.ellipse(64, 14, 18, 8, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#d2222d';
    circle(g, 64, 8, 5);
    g.fillStyle = '#ffd34d';
    drawStar(g, 24, 18, 9);
    drawStar(g, 106, 24, 8);
    drawStar(g, 100, 6, 6);
  }
  return c;
}

export function makePieSprite(): HTMLCanvasElement {
  const [c, g] = newCanvas(40, 40);
  g.fillStyle = '#7d828c';
  g.beginPath();
  g.ellipse(20, 29, 18, 7, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#c9ced8';
  g.beginPath();
  g.ellipse(20, 26, 18, 7, 0, 0, TAU);
  g.fill();
  g.fillStyle = CREAM;
  g.beginPath();
  g.ellipse(20, 21, 14, 9, 0, 0, TAU);
  g.fill();
  g.strokeStyle = CREAM_EDGE;
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(20, 21, 8, Math.PI, TAU);
  g.stroke();
  g.fillStyle = '#d2222d';
  circle(g, 20, 11, 4);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  circle(g, 19, 10, 1.2);
  return c;
}

export function makeImpactSprite(): HTMLCanvasElement {
  const [c, g] = newCanvas(64, 64);
  const rnd = mulberry32(99);
  g.fillStyle = CREAM;
  g.strokeStyle = CREAM_EDGE;
  g.lineWidth = 2;
  const blobs: [number, number, number][] = [[32, 32, 13]];
  for (let i = 0; i < 12; i++) {
    const a = rnd() * TAU;
    const d = 10 + rnd() * 16;
    blobs.push([32 + Math.cos(a) * d, 32 + Math.sin(a) * d, 3 + rnd() * 6]);
  }
  for (const [x, y, r] of blobs) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.stroke();
  }
  for (const [x, y, r] of blobs) circle(g, x, y, r);
  return c;
}
