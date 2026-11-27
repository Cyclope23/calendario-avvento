import { connection } from "next/server";
import { codiceTesoro, indizioCodificato, rispondiCaccia, TAPPA_2 } from "@/lib/caccia";
import { json } from "@/lib/http";

/** Caccia al tesoro, tappa 2: l'indizio vero è nell'intestazione X-Indizio (in base64). */
export async function GET() {
  await connection();
  return json({ messaggio: TAPPA_2 }, 200, { "X-Indizio": indizioCodificato() });
}

/** Tappe 4 e 5: richiesta POST con corpo JSON. */
export async function POST(request: Request) {
  let dati: unknown = null;
  try {
    if (Number(request.headers.get("content-length") ?? "0") <= 2048) dati = await request.json();
  } catch {
    /* corpo assente o non JSON: ci pensa rispondiCaccia a spiegare cosa manca */
  }
  const esito = rispondiCaccia(dati, codiceTesoro());
  return json(esito.corpo, esito.stato);
}
