"use client";

import { useMemo } from "react";
import { avvisa, leggiMemoria, scriviMemoria, soloTocco, useMemoria } from "./cliente";
import { cannoni } from "./coriandoli";

/**
 * Album dei segreti: ogni easter egg trovato vale una medaglia.
 * L'elenco resta nel browser dello studente (nessun account, nessuna classifica).
 * `indizio` è volutamente vago: aiuta senza svelare.
 */
export interface Segreto {
  id: string;
  nome: string;
  icona: string;
  indizio: string;
  /** Serve una tastiera vera (o gli strumenti per sviluppatori): da telefono non si trova. */
  tastiera?: true;
}

export const SEGRETI: Segreto[] = [
  { id: "luna", nome: "Desiderio espresso", icona: "🌠", indizio: "Lassù qualcosa si può toccare." },
  { id: "luci", nome: "Elettricista", icona: "💡", indizio: "Le lampadine non sono solo da guardare." },
  { id: "testardo", nome: "Testardo", icona: "😈", indizio: "Insistere su una porta chiusa… ha un costo." },
  { id: "terminale", nome: "Radice di root", icona: "💻", indizio: "Quattro lettere che danno superpoteri (su Linux).", tastiera: true },
  { id: "impaziente", nome: "Hacker impaziente", icona: "🔒", indizio: "Prova a forzare una casella dal terminale.", tastiera: true },
  { id: "treno", nome: "Treno sbagliato", icona: "🚂", indizio: "Nel terminale, il refuso più famoso di «ls».", tastiera: true },
  { id: "konami", nome: "Vecchia scuola", icona: "🎮", indizio: "Un codice del 1986: su, su, giù, giù…", tastiera: true },
  { id: "hohoho", nome: "Risata ufficiale", icona: "🎅", indizio: "Ridi come lui. Per iscritto.", tastiera: true },
  { id: "neve", nome: "Meteorologo", icona: "🌨️", indizio: "Chiama per nome ciò che cade dal cielo.", tastiera: true },
  { id: "matrix", nome: "Pillola rossa", icona: "🟩", indizio: "Un film del 1999. E se la neve fosse codice?", tastiera: true },
  { id: "grinch", nome: "Furto di luci", icona: "🎄", indizio: "Nomina il nemico del Natale e vedrai.", tastiera: true },
  { id: "prof", nome: "Docenti in transito", icona: "🧑‍🏫", indizio: "Chi ha fatto questo calendario? Scrivilo in quattro lettere.", tastiera: true },
  { id: "frase", nome: "Imitatore", icona: "🗣️", indizio: "Ogni prof ha la sua frase. Prova con un cognome.", tastiera: true },
  { id: "scuoti", nome: "Agitatore", icona: "📱", indizio: "Con il telefono in mano, la neve si può… scuotere." },
  { id: "console", nome: "Ispettore", icona: "🧑‍💻", indizio: "Negli strumenti per sviluppatori c'è una funzione che ti aspetta.", tastiera: true },
  { id: "cioccolata", nome: "Sommelier di cioccolata", icona: "☕", indizio: "Un'API che non serve caffè. Codice di stato 418." },
  { id: "robots", nome: "Robot gentile", icona: "🤖", indizio: "C'è un file che dice ai motori di ricerca dove non andare." },
  { id: "caccia", nome: "Cacciatore di tesori", icona: "🏴‍☠️", indizio: "Cinque tappe. Si parte dal sorgente della pagina (Ctrl+U).", tastiera: true },
  { id: "pasticcere", nome: "Pasticcere", icona: "🥧", indizio: "Una ricetta in due ingredienti: il forno si accende prima di Natale… per pochi.", tastiera: true },
];

const CHIAVE = "avvento:segreti";
const CHIAVE_CONSIGLIO = "avvento:consiglio-pc";

/** Quanti segreti si possono trovare senza tastiera. */
export const SEGRETI_DA_TELEFONO = SEGRETI.filter((s) => !s.tastiera).length;

/** Da telefono, la prima volta che si trova un segreto: un indizio che dal computer ce ne sono altri. */
function consigliaComputer(): void {
  if (!soloTocco() || leggiMemoria(CHIAVE_CONSIGLIO)) return;
  scriviMemoria(CHIAVE_CONSIGLIO, "si");
  setTimeout(() => avvisa("Bravo! Da un computer, con una tastiera vera, i segreti sono molti di più…", "💻"), 1600);
}

function leggi(testo: string | null): string[] {
  try {
    const v: unknown = JSON.parse(testo ?? "[]");
    const validi = new Set(SEGRETI.map((s) => s.id));
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && validi.has(x)) : [];
  } catch {
    return [];
  }
}

export function segretiTrovati(): string[] {
  return leggi(leggiMemoria(CHIAVE));
}

/** Registra un segreto trovato. Restituisce true solo la prima volta. */
export function scopri(id: string): boolean {
  const segreto = SEGRETI.find((s) => s.id === id);
  if (!segreto) return false;
  const trovati = segretiTrovati();
  if (trovati.includes(id)) return false;

  const nuovi = [...trovati, id];
  scriviMemoria(CHIAVE, JSON.stringify(nuovi));
  if (nuovi.length === SEGRETI.length) {
    cannoni();
    avvisa(`Album completo: ${SEGRETI.length} segreti su ${SEGRETI.length}. Sei ufficialmente Capo Elfo Hacker!`, "🏆");
  } else {
    avvisa(`Segreto trovato: ${segreto.nome} (${nuovi.length} di ${SEGRETI.length})`, segreto.icona);
    consigliaComputer();
  }
  return true;
}

export function useSegretiTrovati(): string[] {
  const testo = useMemoria(CHIAVE);
  return useMemo(() => leggi(testo), [testo]);
}

/** Riscatta un codice trovato in giro (lo controlla il server). */
export async function riscatta(codice: string): Promise<string> {
  try {
    const r = await fetch("/api/segreti", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codice }),
    });
    const dati = (await r.json()) as { ok?: boolean; segreto?: string; messaggio?: string };
    if (!dati.ok || !dati.segreto) return dati.messaggio ?? "Codice non valido.";
    const nome = SEGRETI.find((s) => s.id === dati.segreto)?.nome ?? dati.segreto;
    return scopri(dati.segreto) ? `Codice accettato: medaglia «${nome}» aggiunta all'album!` : `Codice giusto, ma la medaglia «${nome}» ce l'hai già.`;
  } catch {
    return "Server non raggiungibile: riprova tra poco.";
  }
}
