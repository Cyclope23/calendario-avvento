/**
 * Caccia al tesoro in 5 tappe, pensata per far usare strumenti veri:
 *   1. commento nel sorgente della pagina
 *   2. GET /api/caccia → l'indizio è in un'intestazione HTTP, non nel corpo
 *   3. l'intestazione è in base64 → va decodificata
 *   4. POST /api/caccia con un corpo JSON
 *   5. un piccolo calcolo (tabella ASCII + esadecimale) → codice per l'album dei segreti
 *
 * Funzioni pure: la rotta /api/caccia si limita a chiamarle.
 */

export const PAROLA_CACCIA = "renna";

/** Somma dei codici ASCII di N-A-T-A-L-E = 437 = 0x1B5 */
export const CODICE_CALCOLATO = "1b5";

export const TAPPA_1 =
  "Caccia al tesoro, tappa 1 di 5. Hai guardato il sorgente: ottimo inizio. " +
  "Prossima tappa: fai una richiesta GET a /api/caccia e non fermarti al corpo della risposta.";

export const TAPPA_2 =
  "Tappa 2 di 5. Qui dentro non c'è niente da vedere. O forse sì: una risposta HTTP non è fatta solo di corpo…";

export const TAPPA_3 =
  `Tappa 3 di 5. Sai leggere il base64: bene. Ora invia una richiesta POST a /api/caccia ` +
  `con Content-Type application/json e questo corpo: {"parola":"${PAROLA_CACCIA}"}`;

export const TAPPA_4 =
  "Tappa 4 di 5. Ci sei quasi. Somma i codici ASCII delle lettere della parola NATALE (maiuscole), " +
  'scrivi il risultato in esadecimale e rimandalo nel campo "codice", insieme alla parola.';

/** L'indizio della tappa 3, come viaggia nell'intestazione X-Indizio. */
export function indizioCodificato(): string {
  return Buffer.from(TAPPA_3, "utf8").toString("base64");
}

export interface EsitoCaccia {
  stato: number;
  corpo: Record<string, unknown>;
}

/** Risposta alla richiesta POST. `codiceSegreto` è il premio finale (da riscattare nell'album). */
export function rispondiCaccia(dati: unknown, codiceSegreto: string): EsitoCaccia {
  if (typeof dati !== "object" || dati === null || Array.isArray(dati)) {
    return {
      stato: 400,
      corpo: { errore: "Serve un corpo JSON, ad esempio {\"parola\":\"…\"}. Hai impostato Content-Type: application/json?" },
    };
  }
  const { parola, codice } = dati as { parola?: unknown; codice?: unknown };

  if (typeof parola !== "string" || parola.trim().toLowerCase() !== PAROLA_CACCIA) {
    return { stato: 422, corpo: { errore: "Parola sbagliata. Rileggi con calma l'indizio della tappa 3." } };
  }
  if (codice === undefined || codice === null || codice === "") {
    return { stato: 200, corpo: { tappa: 4, indizio: TAPPA_4 } };
  }

  const pulito = String(codice).trim().toLowerCase().replace(/^0x/, "");
  if (pulito !== CODICE_CALCOLATO) {
    return {
      stato: 422,
      corpo: { errore: "Codice sbagliato. Ricontrolla la tabella ASCII, la somma e la conversione in base 16." },
    };
  }
  return {
    stato: 200,
    corpo: {
      tappa: 5,
      messaggio: "Tesoro trovato! Hai usato sorgente, intestazioni HTTP, base64, POST, ASCII ed esadecimale.",
      codiceSegreto,
      comeRiscattarlo: "Sul calendario digita «sudo» per aprire il terminale degli elfi, poi: riscatta " + codiceSegreto,
    },
  };
}

/**
 * Codici che sbloccano una medaglia dell'album dei segreti.
 * Stanno solo sul server: nel codice che arriva al browser non compaiono.
 */
export function segretoDelCodice(codice: unknown, codiceTesoro: string): string | null {
  if (typeof codice !== "string") return null;
  const c = codice.trim().toUpperCase();
  if (c === "TEIERA-418") return "cioccolata";
  if (c === "ROBOT-GENTILE") return "robots";
  if (c === "SORGENTE-APERTO") return "sorgente"; // sta nel README del repository su GitHub
  if (c === codiceTesoro.trim().toUpperCase()) return "caccia";
  return null;
}

export function codiceTesoro(): string {
  return process.env.CODICE_TESORO?.trim() || "TESORO-1B5";
}
