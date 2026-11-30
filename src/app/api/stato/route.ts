import { connection, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { leggiArchivio } from "@/lib/archivio";
import { costruisciStato, risolviTempo } from "@/lib/calendario";
import { classeValida, disciplinaValida } from "@/lib/config";
import { COOKIE_FORNO, fornoAperto } from "@/lib/forno";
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
    const forno = fornoAperto(tempo.adesso, tempo.anno, (await cookies()).get(COOKIE_FORNO)?.value);
    return json(costruisciStato(doc, classe, disciplina, tempo, anteprima, forno));
  } catch (e) {
    return erroreServer(e);
  }
}
