import { connection, NextResponse } from "next/server";
import { leggiArchivio } from "@/lib/archivio";
import { esporta } from "@/lib/attivita";
import { erroreServer, soloAdmin } from "@/lib/http";

/** Scarica tutte le attività nel formato del file di caricamento (copia di sicurezza). */
export async function GET(request: Request) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const negato = await soloAdmin(request);
  if (negato) return negato;

  try {
    const doc = await leggiArchivio();
    const oggi = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(esporta(doc), null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="attivita-avvento-${oggi}.json"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (e) {
    return erroreServer(e);
  }
}
