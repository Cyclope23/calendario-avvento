import { GIORNI, type Disciplina, type TipoAttivita } from "./config";
import { disciplineConfigurate, trova, type Documento } from "./attivita";
import { adminAutenticato } from "./auth";
import { adesso } from "./orologio";
import { annoEdizione, giornoSbloccato, istanteAnteprima, statoTempo, type StatoTempo } from "./tempo";

/** Ciò che il browser riceve per ogni casella. Le caselle chiuse non portano NESSUN contenuto. */
export interface CasellaPubblica {
  giorno: number;
  aperta: boolean;
  /** Presenti solo se la casella è aperta. */
  titolo?: string;
  tipo?: TipoAttivita;
  vuota?: boolean;
}

export interface StatoCalendario {
  oraServer: number;
  anno: number;
  inizio: number;
  iniziato: boolean;
  oggi: number | null;
  prossimoSblocco: number | null;
  natale: boolean;
  /** Casella 25 («Torta in faccia»): aperta dal 25 dicembre, o prima con la ricetta segreta. */
  forno: boolean;
  /** Valore di anteprima accettato (solo docenti), altrimenti null. */
  anteprima: string | null;
  /** Discipline che hanno attività caricate per questa classe. */
  discipline: Disciplina[];
  caselle: CasellaPubblica[];
}

/**
 * Stabilisce "che ora è" per questa richiesta.
 * Il parametro `anteprima` viene preso in considerazione SOLO se la richiesta
 * porta una sessione admin valida: per gli studenti è come se non esistesse.
 */
export async function risolviTempo(
  anteprima: string | null,
): Promise<{ tempo: StatoTempo; anteprima: string | null }> {
  const reale = adesso();
  const anno = annoEdizione(reale, process.env.ANNO_CALENDARIO);

  if (anteprima) {
    const simulato = istanteAnteprima(anno, anteprima);
    if (simulato !== null && (await adminAutenticato())) {
      return { tempo: statoTempo(simulato, anno), anteprima: anteprima.trim().toLowerCase() };
    }
  }
  return { tempo: statoTempo(reale, anno), anteprima: null };
}

export function costruisciStato(
  doc: Documento | null,
  classe: string,
  disciplina: string,
  tempo: StatoTempo,
  anteprima: string | null,
  forno = false,
): StatoCalendario {
  const caselle: CasellaPubblica[] = [];
  for (let giorno = 1; giorno <= GIORNI; giorno++) {
    if (!giornoSbloccato(giorno, tempo.adesso, tempo.anno)) {
      caselle.push({ giorno, aperta: false });
      continue;
    }
    const voce = trova(doc, classe, disciplina, giorno);
    caselle.push(
      voce
        ? // per gli scherzi il titolo vero (la finta notizia) non si anticipa nella casella
          { giorno, aperta: true, titolo: voce.tipo === "scherzo" ? "Giorno libero!" : voce.titolo, tipo: voce.tipo }
        : { giorno, aperta: true, vuota: true },
    );
  }
  return {
    oraServer: tempo.adesso,
    anno: tempo.anno,
    inizio: tempo.inizio,
    iniziato: tempo.iniziato,
    oggi: tempo.oggi,
    prossimoSblocco: tempo.prossimoSblocco,
    natale: tempo.natale,
    forno,
    anteprima,
    discipline: disciplineConfigurate(doc)[classe] ?? [],
    caselle,
  };
}

/** Risposte (volutamente poco collaborative) per chi prova ad aprire in anticipo. */
export const RIFIUTI = [
  "Ehi! Babbo Natale ha visto tutto. Questa casella è ancora chiusa. 🎅",
  "Bel tentativo! Ma l'orologio che conta è quello del Polo Nord, non quello del tuo PC. ⏰",
  "Accesso negato: gli elfi della sicurezza ti hanno appena aggiunto alla lista dei curiosi. 🧝",
  "403 — Regalo non ancora incartato. Riprova il giorno giusto. 🎁",
  "Cambiare la data di Windows non fa arrivare prima il Natale (ci abbiamo provato anche noi). ❄️",
  "Le renne non consegnano in anticipo, nemmeno con una richiesta HTTP ben fatta. 🦌",
];

export function rifiutoCasuale(): string {
  return RIFIUTI[Math.floor(Math.random() * RIFIUTI.length)];
}
