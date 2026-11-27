import { archivioScrivibile, modificaArchivio } from "@/lib/archivio";
import { applica, type ModoCaricamento } from "@/lib/attivita";
import { elencaFoto } from "@/lib/foto";
import { erroreServer, json, soloAdmin } from "@/lib/http";
import { markdownInHtml } from "@/lib/markdown";
import { LIMITI, spiegaErroreJson, validaFile } from "@/lib/validazione";

/**
 * Caricamento di un file di attività (solo docenti).
 * Corpo: { testo: "<contenuto del file JSON>", modo: "unisci" | "sostituisci", pubblica: boolean }
 *  - pubblica = false → solo controllo + anteprima, non salva nulla
 *  - pubblica = true  → ricontrolla e salva
 */
export async function POST(request: Request) {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;

  let corpo: { testo?: unknown; modo?: unknown; pubblica?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ errore: "richiesta-non-valida", messaggio: "Richiesta non valida." }, 400);
  }

  if (typeof corpo.testo !== "string" || !corpo.testo.trim()) {
    return json({ errore: "file-vuoto", messaggio: "Il file è vuoto." }, 400);
  }
  if (corpo.testo.length > LIMITI.byteFile) {
    return json({ errore: "file-troppo-grande", messaggio: "Il file supera i 2 MB." }, 413);
  }

  const testo = corpo.testo.replace(/^﻿/, "");
  const modo: ModoCaricamento = corpo.modo === "sostituisci" ? "sostituisci" : "unisci";

  let dati: unknown;
  try {
    dati = JSON.parse(testo);
  } catch (e) {
    return json({
      ok: false,
      errori: [{ voce: null, messaggio: spiegaErroreJson(testo, e) }],
      avvisi: [],
      voci: [],
    });
  }

  const esito = validaFile(dati);

  // foto citate nelle caselle scherzo ma non ancora caricate: avviso (non errore, si possono caricare dopo)
  const citate = [...new Set(esito.voci.flatMap((v) => v.foto ?? []))];
  if (citate.length) {
    try {
      const caricate = await elencaFoto();
      const mancanti = citate.filter((n) => !caricate.includes(n));
      if (mancanti.length) {
        esito.avvisi.push({
          voce: null,
          campo: "foto",
          messaggio: `Foto non ancora caricate: ${mancanti.join(", ")}. Caricale dalla sezione «Foto dei docenti», altrimenti lo scherzo parte senza.`,
        });
      }
    } catch {
      /* elenco foto non disponibile: il controllo è solo di cortesia */
    }
  }
  const caselle = esito.voci.reduce((n, v) => n + v.classi.length, 0);

  if (!esito.ok || corpo.pubblica !== true) {
    return json({
      ok: esito.ok,
      errori: esito.errori,
      avvisi: esito.avvisi,
      caselle,
      voci: esito.voci.map((v) => ({
        indice: v.indice,
        giorno: v.giorno,
        disciplina: v.disciplina,
        classi: v.classi,
        titolo: v.titolo,
        tipo: v.tipo,
        consegna: v.consegna ?? null,
        link: v.link ?? null,
        scherzo: v.scherzo ?? null,
        foto: v.foto ?? null,
        descrizioneHtml: v.descrizione ? markdownInHtml(v.descrizione) : "",
      })),
    });
  }

  if (!archivioScrivibile()) {
    return json(
      {
        errore: "archivio",
        messaggio:
          "Archivio non configurato: su Vercel crea uno store Blob (Storage → Blob, accesso privato), collegalo al progetto e rifai il deploy.",
      },
      503,
    );
  }

  try {
    const risultato = await modificaArchivio((doc) => {
      const r = applica(doc, esito.voci, modo, new Date().toISOString());
      return {
        documento: r.documento,
        risultato: {
          nuove: r.nuove,
          aggiornate: r.aggiornate,
          rimosse: r.rimosse,
          totale: Object.keys(r.documento.voci).length,
        },
      };
    });
    return json({ ok: true, pubblicato: true, modo, avvisi: esito.avvisi, ...risultato });
  } catch (e) {
    return erroreServer(e);
  }
}
