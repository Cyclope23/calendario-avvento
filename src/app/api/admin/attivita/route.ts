import { connection } from "next/server";
import { archivioScrivibile, leggiArchivio, modificaArchivio, tipoArchivio } from "@/lib/archivio";
import { chiave, documentoVuoto, leggiChiave } from "@/lib/attivita";
import { classeValida, disciplinaValida } from "@/lib/config";
import { erroreServer, json, soloAdmin } from "@/lib/http";
import { adesso, orologioSimulato } from "@/lib/orologio";
import { annoEdizione, giornoValido, statoTempo } from "@/lib/tempo";

/** Elenco di tutte le attività caricate + stato del server (solo docenti). */
export async function GET(request: Request) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const negato = await soloAdmin(request);
  if (negato) return negato;

  try {
    const doc = await leggiArchivio();
    const ora = adesso();
    const tempo = statoTempo(ora, annoEdizione(ora, process.env.ANNO_CALENDARIO));

    const voci = Object.entries(doc.voci).flatMap(([k, v]) => {
      const info = leggiChiave(k);
      return info ? [{ ...info, titolo: v.titolo || "Casella scherzo", tipo: v.tipo, scherzo: v.scherzo ?? null }] : [];
    });

    return json({
      archivio: tipoArchivio(),
      scrivibile: archivioScrivibile(),
      aggiornato: voci.length ? doc.aggiornato : null,
      totale: voci.length,
      voci,
      tempo: {
        oraServer: ora,
        anno: tempo.anno,
        annoForzato: Boolean(process.env.ANNO_CALENDARIO),
        iniziato: tempo.iniziato,
        sbloccati: tempo.sbloccati,
        oggi: tempo.oggi,
        inizio: tempo.inizio,
        simulato: orologioSimulato(),
      },
    });
  } catch (e) {
    return erroreServer(e);
  }
}

/** Elimina una singola attività { classe, disciplina, giorno } oppure tutto { tutto: true }. */
export async function DELETE(request: Request) {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;

  let corpo: { tutto?: unknown; classe?: unknown; disciplina?: unknown; giorno?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ errore: "richiesta-non-valida", messaggio: "Richiesta non valida." }, 400);
  }

  try {
    if (corpo.tutto === true) {
      const rimosse = await modificaArchivio((doc) => ({
        documento: { ...documentoVuoto(), aggiornato: new Date().toISOString() },
        risultato: Object.keys(doc.voci).length,
      }));
      return json({ rimosse });
    }

    const classe = String(corpo.classe ?? "").toUpperCase();
    const disciplina = String(corpo.disciplina ?? "").toUpperCase();
    const giorno = Number(corpo.giorno);
    if (!classeValida(classe) || !disciplinaValida(disciplina) || !giornoValido(giorno)) {
      return json({ errore: "parametri-non-validi", messaggio: "Classe, disciplina o giorno non validi." }, 400);
    }

    const rimosse = await modificaArchivio((doc) => {
      const k = chiave(classe, disciplina, giorno);
      if (!(k in doc.voci)) return { documento: doc, risultato: 0 };
      const voci = { ...doc.voci };
      delete voci[k];
      return { documento: { versione: 1 as const, aggiornato: new Date().toISOString(), voci }, risultato: 1 };
    });
    return json({ rimosse });
  } catch (e) {
    return erroreServer(e);
  }
}
