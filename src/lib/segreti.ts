"use client";

import { useMemo } from "react";
import { avvisa, leggiMemoria, scriviMemoria, soloTocco, useMemoria } from "./cliente";
import { cannoni } from "./coriandoli";
import { OBBLIGATORI, obbligatoriTrovati, SEGRETI } from "./elenco-segreti";

export { OBBLIGATORI, obbligatoriTrovati, SEGRETI, type Segreto } from "./elenco-segreti";

/**
 * Album dei segreti: ogni easter egg trovato vale una medaglia.
 * L'elenco resta nel browser dello studente (nessun account, nessuna classifica).
 */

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
  const totale = OBBLIGATORI.length;
  const fatti = obbligatoriTrovati(nuovi);
  if (segreto.bonus) {
    avvisa(`Medaglia bonus: ${segreto.nome}! Non serve per l'album, ma fa sempre la sua figura.`, segreto.icona);
  } else if (fatti === totale) {
    cannoni();
    avvisa(`Album completo: ${totale} segreti su ${totale}. Sei ufficialmente Capo Elfo Hacker!`, "🏆");
  } else {
    avvisa(`Segreto trovato: ${segreto.nome} (${fatti} di ${totale})`, segreto.icona);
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
