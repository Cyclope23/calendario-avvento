import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { tipoArchivio } from "./archivio";
import { codiceTesoro } from "./caccia";
import { CLASSI } from "./config";
import { ID_OBBLIGATORI } from "./elenco-segreti";
import { CHIAVE_FAMA, leggiTesto, scriviTesto } from "./redis";
import { creaTokenFino, verificaToken } from "./sessione";

/**
 * Hall of Fame: chi completa l'album dei segreti può lasciare nome, iniziale e classe.
 *
 * L'album sta nel browser e si può falsificare, quindi il server chiede anche due prove vere:
 *  - il cookie del forno (ricetta della casella 25 inserita con «inforna»)
 *  - il cookie della caccia al tesoro (lasciato quando si riscatta il codice del tesoro)
 * Il nome resta «in attesa» finché un docente non lo approva dalla console.
 */

export const COOKIE_CACCIA = "avvento_caccia";
/** «Classe» dei prof che completano l'album: si firmano «Prof. Cognome», senza iniziale. */
export const DOCENTE = "docente";
export const MAX_VOCI = 400;

export type StatoVoce = "attesa" | "approvata";

export interface VoceFama {
  id: string;
  nome: string;
  iniziale: string;
  classe: string;
  /** Istante dell'iscrizione (ms). */
  quando: number;
  stato: StatoVoce;
}

/** Ciò che vede il pubblico: niente id né stato. */
export type VocePubblica = Pick<VoceFama, "nome" | "iniziale" | "classe" | "quando">;

/* ------------------------------- validazione ------------------------------- */

const NOME = /^\p{L}[\p{L}' ]{1,19}$/u;
const INIZIALE = /^\p{L}$/u;

function maiuscolaIniziale(parola: string): string {
  return parola
    .toLowerCase()
    .replace(/(^|[ '])(\p{L})/gu, (_, prima: string, lettera: string) => prima + lettera.toUpperCase());
}

export type EsitoIscrizione =
  | { ok: true; nome: string; iniziale: string; classe: string }
  | { ok: false; messaggio: string };

/** Controlla e ripulisce ciò che scrive lo studente. Funzione pura. */
export function validaIscrizione(dati: unknown): EsitoIscrizione {
  const d = (typeof dati === "object" && dati !== null ? dati : {}) as Record<string, unknown>;
  const nome = typeof d.nome === "string" ? d.nome.trim().replace(/\s+/g, " ") : "";
  const iniziale = typeof d.iniziale === "string" ? d.iniziale.trim().replace(/\.$/, "") : "";
  const classe = typeof d.classe === "string" ? d.classe.trim() : "";

  if (classe === DOCENTE) {
    if (!NOME.test(nome)) return { ok: false, messaggio: "Scrivi il tuo cognome: lettere, da 2 a 20 caratteri." };
    return { ok: true, nome: maiuscolaIniziale(nome), iniziale: "", classe: DOCENTE };
  }
  if (!NOME.test(nome)) {
    return { ok: false, messaggio: "Scrivi solo il nome di battesimo: lettere, da 2 a 20 caratteri." };
  }
  if (!INIZIALE.test(iniziale)) {
    return { ok: false, messaggio: "Del cognome basta l'iniziale: una sola lettera." };
  }
  if (!CLASSI.includes(classe)) {
    return { ok: false, messaggio: "Scegli la tua classe." };
  }
  return { ok: true, nome: maiuscolaIniziale(nome), iniziale: iniziale.toUpperCase(), classe };
}

/** Lo studente dichiara di avere tutte le medaglie obbligatorie (i bonus no: controllo di cortesia, l'album è nel browser). */
export function albumCompleto(medaglie: unknown): boolean {
  if (!Array.isArray(medaglie)) return false;
  const trovate = new Set(medaglie.filter((m): m is string => typeof m === "string"));
  return ID_OBBLIGATORI.every((id) => trovate.has(id));
}

/** Come si legge una voce: «Giulia R.» per gli studenti, «Prof. Palma» per i docenti. */
export function firma(v: Pick<VoceFama, "nome" | "iniziale" | "classe">): string {
  return v.classe === DOCENTE ? `Prof. ${v.nome}` : `${v.nome} ${v.iniziale}.`;
}

/** Stessa persona già iscritta (nome, iniziale e classe uguali). */
export function giaIscritto(voci: VoceFama[], nome: string, iniziale: string, classe: string): boolean {
  const chiave = `${nome}|${iniziale}|${classe}`.toLowerCase();
  return voci.some((v) => `${v.nome}|${v.iniziale}|${v.classe}`.toLowerCase() === chiave);
}

export function vociPubbliche(voci: VoceFama[]): VocePubblica[] {
  return voci
    .filter((v) => v.stato === "approvata")
    .sort((a, b) => a.quando - b.quando)
    .map(({ nome, iniziale, classe, quando }) => ({ nome, iniziale, classe, quando }));
}

/* ------------------------- prova della caccia al tesoro ------------------------- */

/** La chiave dipende dal codice del tesoro: cambiandolo, le vecchie prove decadono. */
export function chiaveCaccia(codice = codiceTesoro()): Buffer {
  return createHash("sha256")
    .update(`avvento-caccia-v1:${process.env.SESSION_SECRET ?? ""}:${process.env.ADMIN_PASSWORD ?? ""}:${codice}`)
    .digest();
}

export function nuovoTokenCaccia(scadenza: number): string {
  return creaTokenFino(chiaveCaccia(), scadenza);
}

export function cacciaVerificata(token: string | null | undefined, adesso: number): boolean {
  return verificaToken(chiaveCaccia(), token, adesso);
}

/* --------------------------------- archivio --------------------------------- */

const PERCORSO_BLOB = "calendario-avvento/hall-of-fame.json";

function percorsoFile(): string {
  const cartella = process.env.AVVENTO_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data");
  return path.join(/* turbopackIgnore: true */ cartella, "hall-of-fame.json");
}

function accessoBlob(): "private" | "public" {
  return process.env.AVVENTO_BLOB_ACCESS === "public" ? "public" : "private";
}

function controlla(dati: unknown): VoceFama[] {
  if (!Array.isArray(dati)) return [];
  return dati.filter(
    (v): v is VoceFama =>
      typeof v === "object" &&
      v !== null &&
      typeof v.id === "string" &&
      typeof v.nome === "string" &&
      typeof v.iniziale === "string" &&
      typeof v.classe === "string" &&
      typeof v.quando === "number" &&
      (v.stato === "attesa" || v.stato === "approvata"),
  );
}

export async function leggiFama(): Promise<VoceFama[]> {
  try {
    if (tipoArchivio() === "redis") {
      const testo = await leggiTesto(CHIAVE_FAMA);
      return testo === null ? [] : controlla(JSON.parse(testo));
    }
    if (tipoArchivio() === "blob") {
      const { get } = await import("@vercel/blob");
      const r = await get(PERCORSO_BLOB, { access: accessoBlob(), useCache: false });
      if (!r || r.statusCode !== 200 || !r.stream) return [];
      return controlla(JSON.parse(await new Response(r.stream).text()));
    }
    return controlla(JSON.parse(await fs.readFile(percorsoFile(), "utf8")));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

async function scriviFama(voci: VoceFama[]): Promise<void> {
  const testo = JSON.stringify(voci, null, 2);
  if (tipoArchivio() === "redis") {
    await scriviTesto(CHIAVE_FAMA, testo);
    return;
  }
  if (tipoArchivio() === "blob") {
    const { put } = await import("@vercel/blob");
    await put(PERCORSO_BLOB, testo, {
      access: accessoBlob(),
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
    });
    return;
  }
  const file = percorsoFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, testo, "utf8");
}

/** Le modifiche vanno in coda: mai due scritture sovrapposte (rilegge sempre prima di scrivere). */
let coda: Promise<unknown> = Promise.resolve();

export function modificaFama<T>(operazione: (voci: VoceFama[]) => { voci: VoceFama[] | null; risultato: T }): Promise<T> {
  const lavoro = coda.then(async () => {
    const { voci, risultato } = operazione(await leggiFama());
    if (voci) await scriviFama(voci);
    return risultato;
  });
  coda = lavoro.catch(() => undefined);
  return lavoro;
}

export function nuovaVoce(nome: string, iniziale: string, classe: string, adesso = Date.now()): VoceFama {
  return { id: randomUUID(), nome, iniziale, classe, quando: adesso, stato: "attesa" };
}
