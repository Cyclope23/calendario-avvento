import { promises as fs } from "node:fs";
import path from "node:path";
import { tipoArchivio } from "./archivio";
import { normalizzaNomeFoto } from "./config";
import {
  CHIAVE_FOTO,
  CHIAVE_FRASI,
  campiTabella,
  eliminaCampo,
  leggiCampo,
  leggiTesto,
  scriviCampo,
  scriviTesto,
} from "./redis";

export { normalizzaNomeFoto };

/**
 * Foto dei docenti per le caselle scherzo (ritagli del volto, meglio con sfondo trasparente).
 *
 * Stesso principio delle attività: NON stanno nel repository né nella cartella pubblica.
 *  - in locale: file immagine dentro la cartella dei dati (es. data/rossi.png)
 *  - su Vercel: Redis (una tabella nome → immagine in base64) oppure store Blob privato
 * Si vedono negli scherzi e in un easter egg: arrivano al browser solo attraverso /api/foto.
 */

const PREFISSO_BLOB = "calendario-avvento/foto/";
const DURATA_CACHE_MS = 15_000;
export const PESO_MASSIMO_FOTO = 1_500_000;

const TIPI_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

const NOME_VALIDO = /^[a-z0-9][a-z0-9-]{0,39}$/;

/** Riconosce il formato dai primi byte del file (non ci si fida dell'estensione). */
export function formatoImmagine(dati: Uint8Array): "png" | "jpg" | "webp" | null {
  if (dati.length < 12) return null;
  if (dati[0] === 0x89 && dati[1] === 0x50 && dati[2] === 0x4e && dati[3] === 0x47) return "png";
  if (dati[0] === 0xff && dati[1] === 0xd8 && dati[2] === 0xff) return "jpg";
  const testo = (da: number) => String.fromCharCode(...dati.slice(da, da + 4));
  if (testo(0) === "RIFF" && testo(8) === "WEBP") return "webp";
  return null;
}

function cartella(): string {
  return process.env.AVVENTO_DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data");
}

function accessoBlob(): "private" | "public" {
  return process.env.AVVENTO_BLOB_ACCESS === "public" ? "public" : "private";
}

/** nome → percorso (file locale), pathname (Blob) o campo della tabella (Redis) */
let cache: { voci: Map<string, string>; letto: number } | null = null;

async function indice(): Promise<Map<string, string>> {
  if (cache && Date.now() - cache.letto < DURATA_CACHE_MS) return cache.voci;
  const voci = new Map<string, string>();

  if (tipoArchivio() === "redis") {
    for (const nome of await campiTabella(CHIAVE_FOTO)) {
      if (NOME_VALIDO.test(nome)) voci.set(nome, nome);
    }
  } else if (tipoArchivio() === "blob") {
    const { list } = await import("@vercel/blob");
    const { blobs } = await list({ prefix: PREFISSO_BLOB, limit: 200 });
    for (const b of blobs) {
      const m = /^([a-z0-9-]+)\.(png|jpg|webp)$/.exec(b.pathname.slice(PREFISSO_BLOB.length));
      if (m && NOME_VALIDO.test(m[1])) voci.set(m[1], b.pathname);
    }
  } else {
    let file: string[] = [];
    try {
      file = await fs.readdir(/* turbopackIgnore: true */ cartella());
    } catch {
      /* cartella assente: nessuna foto */
    }
    for (const f of file.sort()) {
      const m = /^(.+)\.(png|jpe?g|webp)$/i.exec(f);
      const nome = m ? normalizzaNomeFoto(m[1]) : null;
      if (nome && !voci.has(nome)) voci.set(nome, path.join(/* turbopackIgnore: true */ cartella(), f));
    }
  }

  cache = { voci, letto: Date.now() };
  return voci;
}

export async function elencaFoto(): Promise<string[]> {
  return [...(await indice()).keys()].sort();
}

export async function leggiFoto(nome: string): Promise<{ tipo: string; dati: Uint8Array } | null> {
  if (!NOME_VALIDO.test(nome)) return null;
  const dove = (await indice()).get(nome);
  if (!dove) return null;

  let dati: Uint8Array;
  if (tipoArchivio() === "redis") {
    const base64 = await leggiCampo(CHIAVE_FOTO, dove);
    if (base64 === null) return null;
    dati = new Uint8Array(Buffer.from(base64, "base64"));
  } else if (tipoArchivio() === "blob") {
    const { get } = await import("@vercel/blob");
    const r = await get(dove, { access: accessoBlob() });
    if (!r || r.statusCode !== 200 || !r.stream) return null;
    dati = new Uint8Array(await new Response(r.stream).arrayBuffer());
  } else {
    try {
      dati = new Uint8Array(await fs.readFile(/* turbopackIgnore: true */ dove));
    } catch {
      return null;
    }
  }

  const formato = formatoImmagine(dati);
  return formato ? { tipo: TIPI_MIME[formato], dati } : null;
}

export async function eliminaFoto(nome: string): Promise<boolean> {
  const dove = (await indice()).get(nome);
  if (!dove) return false;
  if (tipoArchivio() === "redis") {
    await eliminaCampo(CHIAVE_FOTO, dove);
  } else if (tipoArchivio() === "blob") {
    const { del } = await import("@vercel/blob");
    await del(dove);
  } else {
    await fs.rm(/* turbopackIgnore: true */ dove, { force: true });
  }
  cache = null;
  return true;
}

export async function salvaFoto(nome: string, dati: Uint8Array): Promise<void> {
  const formato = formatoImmagine(dati);
  if (!NOME_VALIDO.test(nome) || !formato) throw new Error("foto non valida");

  await eliminaFoto(nome); // una sola foto per nome, anche se cambia formato

  if (tipoArchivio() === "redis") {
    await scriviCampo(CHIAVE_FOTO, nome, Buffer.from(dati).toString("base64"));
  } else if (tipoArchivio() === "blob") {
    const { put } = await import("@vercel/blob");
    await put(`${PREFISSO_BLOB}${nome}.${formato}`, Buffer.from(dati), {
      access: accessoBlob(),
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: TIPI_MIME[formato],
    });
  } else {
    await fs.mkdir(/* turbopackIgnore: true */ cartella(), { recursive: true });
    await fs.writeFile(path.join(/* turbopackIgnore: true */ cartella(), `${nome}.${formato}`), dati);
  }
  cache = null;
}

/* ------------------------------ frasi celebri ------------------------------ */

const FRASI_BLOB = "calendario-avvento/frasi.json";
let cacheFrasi: { dati: Record<string, string[]>; letto: number } | null = null;

/** Ripulisce un elenco di frasi: testo non vuoto, massimo 10 frasi da 120 caratteri. */
export function pulisciFrasi(valore: unknown): string[] {
  const righe = Array.isArray(valore) ? valore : typeof valore === "string" ? valore.split("\n") : [];
  return righe
    .filter((r): r is string => typeof r === "string")
    .map((r) => r.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 10);
}

function controllaFrasi(dati: unknown): Record<string, string[]> {
  const esito: Record<string, string[]> = {};
  if (typeof dati !== "object" || dati === null) return esito;
  for (const [nome, frasi] of Object.entries(dati as Record<string, unknown>)) {
    const pulite = pulisciFrasi(frasi);
    if (NOME_VALIDO.test(nome) && pulite.length) esito[nome] = pulite;
  }
  return esito;
}

export async function leggiFrasi(): Promise<Record<string, string[]>> {
  if (cacheFrasi && Date.now() - cacheFrasi.letto < DURATA_CACHE_MS) return cacheFrasi.dati;
  let dati: Record<string, string[]> = {};
  try {
    if (tipoArchivio() === "redis") {
      const testo = await leggiTesto(CHIAVE_FRASI);
      if (testo !== null) dati = controllaFrasi(JSON.parse(testo));
    } else if (tipoArchivio() === "blob") {
      const { get } = await import("@vercel/blob");
      const r = await get(FRASI_BLOB, { access: accessoBlob(), useCache: false });
      if (r && r.statusCode === 200 && r.stream) dati = controllaFrasi(JSON.parse(await new Response(r.stream).text()));
    } else {
      dati = controllaFrasi(JSON.parse(await fs.readFile(path.join(/* turbopackIgnore: true */ cartella(), "frasi.json"), "utf8")));
    }
  } catch {
    /* nessuna frase salvata (o file illeggibile): si parte da zero */
  }
  cacheFrasi = { dati, letto: Date.now() };
  return dati;
}

export async function salvaFrasi(nome: string, frasi: string[]): Promise<Record<string, string[]>> {
  if (!NOME_VALIDO.test(nome)) throw new Error("nome non valido");
  cacheFrasi = null;
  const tutte = { ...(await leggiFrasi()) };
  const pulite = pulisciFrasi(frasi);
  if (pulite.length) tutte[nome] = pulite;
  else delete tutte[nome];

  const testo = JSON.stringify(tutte, null, 2);
  if (tipoArchivio() === "redis") {
    await scriviTesto(CHIAVE_FRASI, testo);
  } else if (tipoArchivio() === "blob") {
    const { put } = await import("@vercel/blob");
    await put(FRASI_BLOB, testo, { access: accessoBlob(), allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
  } else {
    await fs.mkdir(/* turbopackIgnore: true */ cartella(), { recursive: true });
    await fs.writeFile(path.join(/* turbopackIgnore: true */ cartella(), "frasi.json"), testo, "utf8");
  }
  cacheFrasi = { dati: tutte, letto: Date.now() };
  return tutte;
}
