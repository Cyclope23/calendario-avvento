import { NextResponse } from "next/server";
import { ErroreArchivio } from "./archivio";
import { adminAutenticato, origineValida } from "./auth";

/** Risposta JSON mai messa in cache: ogni richiesta viene rivalutata dal server. */
export function json(dati: unknown, status = 200, intestazioni: Record<string, string> = {}): NextResponse {
  return NextResponse.json(dati, {
    status,
    headers: {
      "Cache-Control": "no-store, max-age=0",
      "X-Babbo-Natale": "Ti vedo quando dormi, ti vedo quando fai curl",
      ...intestazioni,
    },
  });
}

/**
 * Protegge le API della console docenti.
 * Restituisce una risposta d'errore da inviare, oppure null se si può procedere.
 */
export async function soloAdmin(request: Request, modifica = false): Promise<NextResponse | null> {
  if (modifica && !origineValida(request)) {
    return json({ errore: "origine-non-valida", messaggio: "Richiesta rifiutata." }, 403);
  }
  if (!(await adminAutenticato())) {
    return json({ errore: "non-autorizzato", messaggio: "Accesso riservato ai docenti." }, 401);
  }
  return null;
}

export function erroreServer(e: unknown): NextResponse {
  if (e instanceof ErroreArchivio) {
    return json({ errore: "archivio", messaggio: e.message }, 503);
  }
  console.error("[calendario-avvento]", e);
  return json({ errore: "interno", messaggio: "Errore interno: riprova tra poco." }, 500);
}
