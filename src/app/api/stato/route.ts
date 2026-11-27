import { connection, type NextRequest } from "next/server";
import { leggiArchivio } from "@/lib/archivio";
import { costruisciStato, risolviTempo } from "@/lib/calendario";
import { classeValida, disciplinaValida } from "@/lib/config";
import { erroreServer, json } from "@/lib/http";

/**
 * Stato del calendario per una classe/disciplina: quali caselle sono aperte
 * SECONDO IL SERVER. Per le caselle chiuse non viene inviato alcun contenuto.
 */
export async function GET(request: NextRequest) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const p = request.nextUrl.searchParams;
  const classe = (p.get("classe") ?? "").toUpperCase();
  const disciplina = (p.get("disciplina") ?? "").toUpperCase();

  if (!classeValida(classe) || !disciplinaValida(disciplina)) {
    return json({ errore: "parametri-non-validi", messaggio: "Classe o disciplina non valida." }, 400);
  }

  try {
    const { tempo, anteprima } = await risolviTempo(p.get("anteprima"));
    const doc = await leggiArchivio();
    return json(costruisciStato(doc, classe, disciplina, tempo, anteprima));
  } catch (e) {
    return erroreServer(e);
  }
}
