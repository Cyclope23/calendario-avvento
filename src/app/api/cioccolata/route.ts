import { connection, type NextRequest } from "next/server";
import { json } from "@/lib/http";

/** Easter egg per chi curiosa tra le API (RFC 2324, giusto per ripassare i codici HTTP). */
export async function GET(request: NextRequest) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const panna = request.nextUrl.searchParams.get("panna");
  return json(
    {
      stato: 418,
      messaggio: "I'm a teapot — qui si serve solo cioccolata calda. ☕",
      panna: panna === "si" || panna === "sì" ? "Doppia, ovviamente." : "Prova con ?panna=si",
      morale: "Le attività arrivano un giorno alla volta. Nel frattempo, ripassa i codici di stato HTTP.",
      codice: "TEIERA-418",
      aCosaServe: "È un codice per l'album dei segreti: sul calendario digita «sudo», poi: riscatta TEIERA-418",
    },
    418,
  );
}
