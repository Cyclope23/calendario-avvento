"use client";

import confetti from "canvas-confetti";
import { movimentoRidotto } from "./cliente";

/**
 * Effetti "di festa" (libreria canvas-confetti): coriandoli, fiocchi e stelle
 * all'apertura di una casella, cannoni laterali, fuochi d'artificio a Natale.
 * Con «Riduci movimento» attivo non partono, a meno che lo studente abbia scelto di accendere le animazioni.
 */

const COLORI = ["#f4c95d", "#ffffff", "#c41e3a", "#36a873", "#ffd9a0", "#7cc7ff"];
const BASE = { zIndex: 45 } as const;

let simboli: confetti.Shape[] | null = null;

/** Fiocchi di neve e stelline disegnati come particelle (creati una volta sola). */
function formeNatalizie(): confetti.Shape[] | undefined {
  if (simboli) return simboli;
  try {
    simboli = ["❄️", "⭐", "✨"].map((text) => confetti.shapeFromText({ text, scalar: 2 }));
    return simboli;
  } catch {
    return undefined; // browser senza OffscreenCanvas: si usano solo i coriandoli classici
  }
}

function origineDi(el: Element): { x: number; y: number } {
  const b = el.getBoundingClientRect();
  return {
    x: (b.left + b.width / 2) / window.innerWidth,
    y: (b.top + b.height / 2) / window.innerHeight,
  };
}

function spara(opzioni: confetti.Options): void {
  if (movimentoRidotto()) return;
  try {
    void confetti({ ...BASE, ...opzioni });
  } catch {
    /* effetto puramente decorativo: se fallisce, pazienza */
  }
}

/** Scoppio dal centro di un elemento (la casella appena aperta). */
export function scoppio(el: Element): void {
  const origin = origineDi(el);
  spara({ origin, particleCount: 48, spread: 80, startVelocity: 30, gravity: 0.95, ticks: 150, colors: COLORI, scalar: 0.85 });
  const forme = formeNatalizie();
  if (forme) {
    spara({ origin, particleCount: 16, spread: 120, startVelocity: 20, gravity: 0.45, ticks: 220, shapes: forme, scalar: 2, flat: true });
  }
}

/** Due cannoni dai lati dello schermo (mezzanotte, codice Konami, calendario completato). */
export function cannoni(): void {
  const comuni = { particleCount: 70, spread: 62, startVelocity: 52, ticks: 220, colors: COLORI };
  spara({ ...comuni, angle: 60, origin: { x: 0, y: 0.72 } });
  spara({ ...comuni, angle: 120, origin: { x: 1, y: 0.72 } });
  const forme = formeNatalizie();
  if (forme) {
    spara({ particleCount: 24, spread: 150, startVelocity: 34, gravity: 0.5, ticks: 260, origin: { x: 0.5, y: 0.35 }, shapes: forme, scalar: 2.2, flat: true });
  }
}

let fuochiAttivi: ReturnType<typeof setInterval> | null = null;

/** Fuochi d'artificio per qualche secondo (giorno di Natale). */
export function fuochi(durataMs = 6000): void {
  if (fuochiAttivi || movimentoRidotto()) return;
  const fine = Date.now() + durataMs;
  const colpo = () => {
    if (Date.now() > fine || document.hidden) {
      if (fuochiAttivi) clearInterval(fuochiAttivi);
      fuochiAttivi = null;
      return;
    }
    spara({
      particleCount: 54,
      spread: 360,
      startVelocity: 26,
      gravity: 0.7,
      ticks: 70,
      scalar: 0.9,
      colors: COLORI,
      origin: { x: 0.15 + Math.random() * 0.7, y: 0.12 + Math.random() * 0.38 },
    });
  };
  colpo();
  fuochiAttivi = setInterval(colpo, 420);
}
