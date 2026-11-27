import { CLASSI, DISCIPLINE, type Disciplina, type TipoAttivita } from "./config";
import type { VoceFile } from "./validazione";

/** Contenuto di un'attività così come viene salvato nell'archivio. */
export interface Voce {
  titolo: string;
  /** Markdown */
  descrizione: string;
  tipo: TipoAttivita;
  consegna?: string;
  link?: string;
  /** Solo per le caselle scherzo. */
  scherzo?: string;
  /** Solo per le caselle scherzo: foto dei docenti da mostrare (assente = tutte quelle caricate). */
  foto?: string[];
}

/** Il documento salvato: una voce per ogni (classe, disciplina, giorno). */
export interface Documento {
  versione: 1;
  aggiornato: string;
  voci: Record<string, Voce>;
}

export function documentoVuoto(): Documento {
  return { versione: 1, aggiornato: new Date(0).toISOString(), voci: {} };
}

export function chiave(classe: string, disciplina: string, giorno: number): string {
  return `${classe}|${disciplina}|${giorno}`;
}

export function leggiChiave(k: string): { classe: string; disciplina: Disciplina; giorno: number } | null {
  const [classe, disciplina, g] = k.split("|");
  const giorno = Number(g);
  if (!CLASSI.includes(classe)) return null;
  if (!(DISCIPLINE as readonly string[]).includes(disciplina)) return null;
  if (!Number.isInteger(giorno) || giorno < 1 || giorno > 24) return null;
  return { classe, disciplina: disciplina as Disciplina, giorno };
}

/**
 * Discipline che hanno almeno un'attività caricata, classe per classe.
 * È ciò che decide quali discipline lo studente può scegliere.
 */
export function disciplineConfigurate(doc: Documento | null): Record<string, Disciplina[]> {
  const trovate = new Map<string, Set<Disciplina>>(CLASSI.map((c) => [c, new Set<Disciplina>()]));
  for (const k of Object.keys(doc?.voci ?? {})) {
    const info = leggiChiave(k);
    if (info) trovate.get(info.classe)?.add(info.disciplina);
  }
  return Object.fromEntries(
    CLASSI.map((c) => [c, DISCIPLINE.filter((d) => trovate.get(c)?.has(d))]),
  );
}

export function trova(doc: Documento | null, classe: string, disciplina: string, giorno: number): Voce | null {
  return doc?.voci[chiave(classe, disciplina, giorno)] ?? null;
}

function contenuto(v: VoceFile | Voce): Voce {
  return {
    titolo: v.titolo,
    descrizione: v.descrizione,
    tipo: v.tipo,
    ...(v.consegna ? { consegna: v.consegna } : {}),
    ...(v.link ? { link: v.link } : {}),
    ...(v.scherzo ? { scherzo: v.scherzo } : {}),
    ...(v.foto ? { foto: [...v.foto] } : {}),
  };
}

export type ModoCaricamento = "unisci" | "sostituisci";

/**
 * Applica un file caricato al documento.
 *  - "unisci": aggiunge/aggiorna solo le caselle presenti nel file
 *  - "sostituisci": butta via tutto e tiene solo il contenuto del file
 */
export function applica(
  doc: Documento | null,
  voci: VoceFile[],
  modo: ModoCaricamento,
  oraIso: string,
): { documento: Documento; nuove: number; aggiornate: number; rimosse: number } {
  const precedenti = doc?.voci ?? {};
  const risultato: Record<string, Voce> = modo === "unisci" ? { ...precedenti } : {};
  let nuove = 0;
  let aggiornate = 0;

  for (const v of voci) {
    for (const classe of v.classi) {
      const k = chiave(classe, v.disciplina, v.giorno);
      if (k in precedenti) aggiornate++;
      else nuove++;
      risultato[k] = contenuto(v);
    }
  }

  const rimosse =
    modo === "sostituisci" ? Object.keys(precedenti).filter((k) => !(k in risultato)).length : 0;

  return {
    documento: { versione: 1, aggiornato: oraIso, voci: risultato },
    nuove,
    aggiornate,
    rimosse,
  };
}

/**
 * Riconverte l'archivio nel formato del file di caricamento, raggruppando le
 * classi che condividono la stessa identica attività. La descrizione viene
 * esportata come elenco di righe, più comodo da modificare a mano.
 */
export function esporta(doc: Documento | null): { attivita: Array<Record<string, unknown>> } {
  const gruppi = new Map<string, { voce: Voce; disciplina: Disciplina; giorno: number; classi: string[] }>();

  for (const [k, voce] of Object.entries(doc?.voci ?? {})) {
    const info = leggiChiave(k);
    if (!info) continue;
    const firma = JSON.stringify([info.disciplina, info.giorno, contenuto(voce)]);
    const g = gruppi.get(firma);
    if (g) g.classi.push(info.classe);
    else gruppi.set(firma, { voce, disciplina: info.disciplina, giorno: info.giorno, classi: [info.classe] });
  }

  const ordinati = [...gruppi.values()].sort(
    (a, b) =>
      DISCIPLINE.indexOf(a.disciplina) - DISCIPLINE.indexOf(b.disciplina) ||
      a.giorno - b.giorno ||
      CLASSI.indexOf(a.classi[0]) - CLASSI.indexOf(b.classi[0]),
  );

  return {
    attivita: ordinati.map((g) => ({
      giorno: g.giorno,
      disciplina: g.disciplina,
      classi: CLASSI.filter((c) => g.classi.includes(c)),
      ...(g.voce.titolo ? { titolo: g.voce.titolo } : {}),
      tipo: g.voce.tipo,
      ...(g.voce.scherzo ? { scherzo: g.voce.scherzo } : {}),
      ...(g.voce.foto ? { foto: g.voce.foto } : {}),
      ...(g.voce.descrizione ? { descrizione: g.voce.descrizione.split("\n") } : {}),
      ...(g.voce.consegna ? { consegna: g.voce.consegna } : {}),
      ...(g.voce.link ? { link: g.voce.link } : {}),
    })),
  };
}
