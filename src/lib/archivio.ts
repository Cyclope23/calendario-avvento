import { promises as fs } from "node:fs";
import path from "node:path";
import { applica, documentoVuoto, type Documento } from "./attivita";
import { validaFile } from "./validazione";

/**
 * Archivio delle attività: un unico documento JSON.
 *
 *  - Su Vercel (variabile BLOB_READ_WRITE_TOKEN presente) → Vercel Blob privato
 *  - Altrove (PC, server della scuola, Docker…)          → file data/attivita.json
 *
 * Il documento NON è mai raggiungibile dal browser: lo leggono solo le API,
 * che decidono cosa mostrare in base alla data del server.
 */

export type TipoArchivio = "blob" | "file";

const PERCORSO_BLOB = "calendario-avvento/attivita.json";
const DURATA_CACHE_BLOB_MS = 15_000;

export class ErroreArchivio extends Error {}

export function tipoArchivio(): TipoArchivio {
  return process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "file";
}

/** Su Vercel il disco è in sola lettura: senza Blob non si può salvare nulla. */
export function archivioScrivibile(): boolean {
  return tipoArchivio() === "blob" || !process.env.VERCEL;
}

function percorsoFile(): string {
  const cartella = process.env.AVVENTO_DATA_DIR || path.join(process.cwd(), "data");
  return path.join(cartella, "attivita.json");
}

function accessoBlob(): "private" | "public" {
  return process.env.AVVENTO_BLOB_ACCESS === "public" ? "public" : "private";
}

function controlla(dati: unknown): Documento {
  if (
    typeof dati === "object" &&
    dati !== null &&
    typeof (dati as Documento).voci === "object" &&
    (dati as Documento).voci !== null
  ) {
    const d = dati as Documento;
    return { versione: 1, aggiornato: String(d.aggiornato ?? new Date(0).toISOString()), voci: d.voci };
  }
  // Se qualcuno ha copiato a mano in data/attivita.json un file nel formato di caricamento
  // ({ "attivita": [ … ] }), lo si accetta lo stesso: viene controllato e convertito al volo.
  if (Array.isArray(dati) || (typeof dati === "object" && dati !== null && "attivita" in dati)) {
    const esito = validaFile(dati);
    if (esito.ok) return applica(null, esito.voci, "sostituisci", new Date(0).toISOString()).documento;
    const primo = esito.errori[0];
    throw new ErroreArchivio(
      `Il file delle attività contiene errori${primo?.voce ? ` (attività n. ${primo.voce})` : ""}: ${primo?.messaggio ?? "formato non valido"}`,
    );
  }
  throw new ErroreArchivio("L'archivio delle attività è danneggiato (formato non riconosciuto).");
}

/* ------------------------------- file locale ------------------------------- */

let cacheFile: { doc: Documento; mtimeMs: number } | null = null;

async function leggiFile(): Promise<Documento> {
  const file = percorsoFile();
  try {
    const info = await fs.stat(file);
    if (cacheFile && cacheFile.mtimeMs === info.mtimeMs) return cacheFile.doc;
    const doc = controlla(JSON.parse((await fs.readFile(file, "utf8")).replace(/^﻿/, "")));
    cacheFile = { doc, mtimeMs: info.mtimeMs };
    return doc;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return documentoVuoto();
    if (e instanceof SyntaxError) {
      throw new ErroreArchivio("L'archivio delle attività è danneggiato (JSON non valido).");
    }
    throw e;
  }
}

async function scriviFile(doc: Documento): Promise<void> {
  const file = percorsoFile();
  const testo = JSON.stringify(doc, null, 2);
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const provvisorio = `${file}.${process.pid}.tmp`;
    await fs.writeFile(provvisorio, testo, "utf8");
    try {
      await fs.rename(provvisorio, file); // sostituzione atomica
    } catch {
      // Su Windows la rinomina può fallire se il file è aperto da un altro programma.
      await fs.writeFile(file, testo, "utf8");
      await fs.rm(provvisorio, { force: true });
    }
  } catch (e) {
    const codice = (e as NodeJS.ErrnoException).code;
    if (codice === "EROFS" || codice === "EACCES" || codice === "EPERM") {
      throw new ErroreArchivio(
        process.env.VERCEL
          ? "Su Vercel serve uno store Blob: crealo dalla dashboard (Storage → Blob, accesso privato) e collega il progetto, poi rifai il deploy."
          : `Impossibile scrivere in ${file}: controlla i permessi della cartella.`,
      );
    }
    throw e;
  }
  cacheFile = null;
}

/* ------------------------------- Vercel Blob ------------------------------- */

let cacheBlob: { doc: Documento; letto: number } | null = null;

async function leggiBlob(): Promise<Documento> {
  if (cacheBlob && Date.now() - cacheBlob.letto < DURATA_CACHE_BLOB_MS) return cacheBlob.doc;
  const { get } = await import("@vercel/blob");
  const risposta = await get(PERCORSO_BLOB, { access: accessoBlob(), useCache: false });
  let doc: Documento;
  if (!risposta || risposta.statusCode !== 200 || !risposta.stream) {
    doc = documentoVuoto();
  } else {
    try {
      doc = controlla(JSON.parse(await new Response(risposta.stream).text()));
    } catch (e) {
      if (e instanceof SyntaxError) {
        throw new ErroreArchivio("L'archivio delle attività è danneggiato (JSON non valido).");
      }
      throw e;
    }
  }
  cacheBlob = { doc, letto: Date.now() };
  return doc;
}

async function scriviBlob(doc: Documento): Promise<void> {
  const { put } = await import("@vercel/blob");
  await put(PERCORSO_BLOB, JSON.stringify(doc), {
    access: accessoBlob(),
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
  });
  cacheBlob = { doc, letto: Date.now() };
}

/* --------------------------------- pubblico -------------------------------- */

export async function leggiArchivio(): Promise<Documento> {
  return tipoArchivio() === "blob" ? leggiBlob() : leggiFile();
}

/** Le scritture vengono messe in coda: mai due modifiche sovrapposte. */
let coda: Promise<unknown> = Promise.resolve();

export function modificaArchivio<T>(
  operazione: (doc: Documento) => { documento: Documento; risultato: T },
): Promise<T> {
  const lavoro = coda.then(async () => {
    // rilegge sempre la versione più recente prima di modificare
    cacheBlob = null;
    const attuale = await leggiArchivio();
    const { documento, risultato } = operazione(attuale);
    if (tipoArchivio() === "blob") await scriviBlob(documento);
    else await scriviFile(documento);
    return risultato;
  });
  coda = lavoro.catch(() => undefined);
  return lavoro;
}
