"use client";

import { useSyncExternalStore } from "react";

/* ------------------------------------------------------------------
   Piccoli strumenti lato browser: eventi tra componenti, memoria locale
   (solo preferenze estetiche: NON decide mai cosa è sbloccato) e suoni.
   ------------------------------------------------------------------ */

export type NomeEvento = "bufera" | "slitta" | "stella" | "terminale" | "parata" | "matrix" | "grinch" | "album" | "forno";

export function emetti(nome: NomeEvento): void {
  window.dispatchEvent(new CustomEvent(`avvento:${nome}`));
}

export function ascolta(nome: NomeEvento | "avviso" | "memoria" | "sbircia", fn: (e: Event) => void): () => void {
  const tipo = `avvento:${nome}`;
  window.addEventListener(tipo, fn);
  return () => window.removeEventListener(tipo, fn);
}

export interface Avviso {
  testo: string;
  icona?: string;
}

export function avvisa(testo: string, icona = "🎄"): void {
  window.dispatchEvent(new CustomEvent<Avviso>("avvento:avviso", { detail: { testo, icona } }));
}

/* ----------------------------- memoria locale ----------------------------- */

export function leggiMemoria(chiave: string): string | null {
  try {
    return window.localStorage.getItem(chiave);
  } catch {
    return null; // es. navigazione privata o iframe con archiviazione bloccata
  }
}

export function scriviMemoria(chiave: string, valore: string | null): void {
  try {
    if (valore === null) window.localStorage.removeItem(chiave);
    else window.localStorage.setItem(chiave, valore);
  } catch {
    /* pazienza: è solo una preferenza */
  }
  window.dispatchEvent(new Event("avvento:memoria"));
}

function sottoscrivi(fn: () => void): () => void {
  window.addEventListener("avvento:memoria", fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener("avvento:memoria", fn);
    window.removeEventListener("storage", fn);
  };
}

/** Valore della memoria locale, sempre aggiornato (null sul server e finché non c'è). */
export function useMemoria(chiave: string): string | null {
  return useSyncExternalStore(
    sottoscrivi,
    () => leggiMemoria(chiave),
    () => null,
  );
}

/* ------------------------------- movimento ------------------------------- */

const RIDUCI = "(prefers-reduced-motion: reduce)";
const CHIAVE_MOVIMENTO = "avvento:movimento";

/** Vero se il dispositivo chiede di ridurre il movimento (impostazione di accessibilità). */
export function sistemaRiduceMovimento(): boolean {
  return typeof window !== "undefined" && window.matchMedia(RIDUCI).matches;
}

/**
 * Vero se le animazioni vanno tenute spente: il dispositivo lo chiede E lo studente
 * non ha scelto di accenderle comunque (pulsante «Accendi le animazioni»).
 */
export function movimentoRidotto(): boolean {
  return sistemaRiduceMovimento() && leggiMemoria(CHIAVE_MOVIMENTO) !== "on";
}

/** Salva la scelta dello studente: "on" = animazioni accese anche con «Riduci movimento». */
export function impostaMovimento(scelta: "on" | "off"): void {
  if (scelta === "on") document.documentElement.dataset.movimento = "on";
  else delete document.documentElement.dataset.movimento;
  scriviMemoria(CHIAVE_MOVIMENTO, scelta);
}

function sottoscriviMovimento(fn: () => void): () => void {
  const mq = window.matchMedia(RIDUCI);
  mq.addEventListener("change", fn);
  const via = sottoscrivi(fn);
  return () => {
    mq.removeEventListener("change", fn);
    via();
  };
}

export function useSistemaRiduceMovimento(): boolean {
  return useSyncExternalStore(sottoscriviMovimento, sistemaRiduceMovimento, () => false);
}

/** Come movimentoRidotto(), ma sempre aggiornato dentro i componenti. */
export function useMovimentoRidotto(): boolean {
  return useSyncExternalStore(sottoscriviMovimento, movimentoRidotto, () => false);
}

/* ------------------------------ dispositivo ------------------------------ */

/**
 * Schermo a sfioramento senza mouse (telefono, tablet): niente tastiera fisica a portata di mano,
 * quindi molti segreti (parole magiche, terminale, strumenti per sviluppatori) restano fuori portata.
 * Stessa condizione della regola CSS `@media (hover: none) and (pointer: coarse)`.
 */
const SOLO_TOCCO = "(hover: none) and (pointer: coarse)";

export function soloTocco(): boolean {
  return typeof window !== "undefined" && window.matchMedia(SOLO_TOCCO).matches;
}

function sottoscriviTocco(fn: () => void): () => void {
  const mq = window.matchMedia(SOLO_TOCCO);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
}

export function useSoloTocco(): boolean {
  return useSyncExternalStore(sottoscriviTocco, soloTocco, () => false);
}

/* --------------------------------- suoni --------------------------------- */

let contesto: AudioContext | null = null;

function nota(ctx: AudioContext, frequenza: number, inizio: number, durata: number, volume = 0.14): void {
  const osc = ctx.createOscillator();
  const armonica = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  armonica.type = "triangle";
  osc.frequency.value = frequenza;
  armonica.frequency.value = frequenza * 2.01;
  gain.gain.setValueAtTime(0.0001, inizio);
  gain.gain.exponentialRampToValueAtTime(volume, inizio + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, inizio + durata);
  osc.connect(gain);
  armonica.connect(gain);
  gain.connect(ctx.destination);
  osc.start(inizio);
  armonica.start(inizio);
  osc.stop(inizio + durata + 0.05);
  armonica.stop(inizio + durata + 0.05);
}

const MI = 659.25;
const SOL = 783.99;
const DO = 523.25;
const RE = 587.33;
const FA = 698.46;

const MELODIE: Record<"apri" | "no" | "jingle", Array<[number, number, number]>> = {
  // [frequenza, attacco (s), durata (s)]
  apri: [
    [DO * 2, 0, 0.5],
    [MI * 2, 0.09, 0.5],
    [SOL * 2, 0.18, 0.9],
  ],
  no: [
    [220, 0, 0.16],
    [185, 0.14, 0.26],
  ],
  jingle: [
    [MI, 0, 0.22], [MI, 0.24, 0.22], [MI, 0.48, 0.42],
    [MI, 0.96, 0.22], [MI, 1.2, 0.22], [MI, 1.44, 0.42],
    [MI, 1.92, 0.22], [SOL, 2.16, 0.22], [DO, 2.4, 0.3], [RE, 2.7, 0.16], [MI, 2.88, 0.8],
    [FA, 3.84, 0.22], [FA, 4.08, 0.22], [FA, 4.32, 0.3], [FA, 4.62, 0.16],
    [FA, 4.8, 0.22], [MI, 5.04, 0.22], [MI, 5.28, 0.22], [MI, 5.52, 0.12], [MI, 5.64, 0.12],
    [SOL, 5.76, 0.22], [SOL, 6.0, 0.22], [FA, 6.24, 0.22], [RE, 6.48, 0.22], [DO, 6.72, 0.9],
  ],
};

/** Suona solo se lo studente ha acceso la campanella (di default è spenta). */
export function suona(quale: keyof typeof MELODIE, forza = false): void {
  if (!forza && leggiMemoria("avvento:suono") !== "on") return;
  try {
    const Classe =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Classe) return;
    contesto ??= new Classe();
    void contesto.resume();
    const t0 = contesto.currentTime + 0.02;
    for (const [f, quando, durata] of MELODIE[quale]) nota(contesto, f, t0 + quando, durata);
  } catch {
    /* audio non disponibile */
  }
}
