import { GIORNI } from "./config";

/**
 * Logica del tempo: funzioni PURE (ricevono sempre l'istante "adesso" come
 * parametro) così sono testabili e non dipendono mai dall'orologio del client.
 *
 * Le caselle si sbloccano alla mezzanotte italiana. A dicembre in Italia vale
 * sempre l'ora solare (CET, UTC+1): l'ora legale finisce a fine ottobre.
 */
export const FUSO_DICEMBRE = "+01:00";

/** Istante (ms epoch) in cui si sblocca la casella `giorno` dell'edizione `anno`. */
export function istanteSblocco(anno: number, giorno: number): number {
  const gg = String(giorno).padStart(2, "0");
  return Date.parse(`${anno}-12-${gg}T00:00:00${FUSO_DICEMBRE}`);
}

/**
 * Anno dell'edizione corrente.
 * - Se `forzato` è un anno valido (variabile ANNO_CALENDARIO) vince quello.
 * - Altrimenti: da settembre a dicembre vale l'anno in corso; da gennaio ad
 *   agosto resta visibile (tutta aperta) l'edizione del dicembre precedente.
 */
export function annoEdizione(adesso: number, forzato?: string | null): number {
  const f = Number(forzato);
  if (forzato && Number.isInteger(f) && f >= 2000 && f <= 2100) return f;

  const parti = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "numeric",
  }).formatToParts(new Date(adesso));
  const anno = Number(parti.find((p) => p.type === "year")?.value);
  const mese = Number(parti.find((p) => p.type === "month")?.value);
  return mese >= 9 ? anno : anno - 1;
}

export interface StatoTempo {
  anno: number;
  adesso: number;
  /** Istante di apertura della prima casella. */
  inizio: number;
  iniziato: boolean;
  /** Quante caselle sono sbloccate (0…24). */
  sbloccati: number;
  /** Casella "di oggi" (1…24) oppure null fuori dal periodo 1–24 dicembre. */
  oggi: number | null;
  /** Istante del prossimo sblocco, null quando sono tutte aperte. */
  prossimoSblocco: number | null;
  /** Vero dal 25 dicembre al 6 gennaio. */
  natale: boolean;
}

export function statoTempo(adesso: number, anno: number): StatoTempo {
  const inizio = istanteSblocco(anno, 1);

  let sbloccati = 0;
  for (let g = 1; g <= GIORNI; g++) {
    if (adesso >= istanteSblocco(anno, g)) sbloccati = g;
    else break;
  }

  const oggi =
    sbloccati >= 1 && adesso < istanteSblocco(anno, sbloccati + 1) ? sbloccati : null;

  const fineFeste = Date.parse(`${anno + 1}-01-07T00:00:00${FUSO_DICEMBRE}`);

  return {
    anno,
    adesso,
    inizio,
    iniziato: sbloccati >= 1,
    sbloccati,
    oggi,
    prossimoSblocco: sbloccati < GIORNI ? istanteSblocco(anno, sbloccati + 1) : null,
    natale: adesso >= istanteSblocco(anno, 25) && adesso < fineFeste,
  };
}

export function giornoValido(giorno: number): boolean {
  return Number.isInteger(giorno) && giorno >= 1 && giorno <= GIORNI;
}

export function giornoSbloccato(giorno: number, adesso: number, anno: number): boolean {
  return giornoValido(giorno) && adesso >= istanteSblocco(anno, giorno);
}

/**
 * Istante simulato per l'ANTEPRIMA dei docenti (usata solo con sessione admin).
 *  - "tutto"  → 24 dicembre, tutte le caselle aperte
 *  - "prima"  → qualche giorno prima dell'inizio (conto alla rovescia)
 *  - "natale" → mattina del 25 dicembre
 *  - "1"…"24" → mezzogiorno di quel giorno
 */
export function istanteAnteprima(anno: number, valore: string | null | undefined): number | null {
  if (!valore) return null;
  const v = valore.trim().toLowerCase();
  const MEZZOGIORNO = 12 * 3600 * 1000;
  if (v === "tutto") return istanteSblocco(anno, GIORNI) + MEZZOGIORNO;
  if (v === "natale") return istanteSblocco(anno, 25) + 10 * 3600 * 1000;
  if (v === "prima") return istanteSblocco(anno, 1) - (3 * 24 * 3600 * 1000 + 5 * 3600 * 1000);
  if (/^\d{1,2}$/.test(v)) {
    const g = Number(v);
    if (giornoValido(g)) return istanteSblocco(anno, g) + MEZZOGIORNO;
  }
  return null;
}
