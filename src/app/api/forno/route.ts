import { connection, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  azzeraErroriAccesso,
  bloccoAccesso,
  indirizzoCliente,
  origineValida,
  registraErroreAccesso,
  richiestaHttps,
} from "@/lib/auth";
import { risolviTempo } from "@/lib/calendario";
import { COOKIE_FORNO, fornoAperto, inEsadecimale, nuovoTokenForno, ricetta, ricettaGiusta, scadenzaForno } from "@/lib/forno";
import { json } from "@/lib/http";

/**
 * Il forno della casella 25.
 *   GET  /api/forno                    → { aperto }
 *   GET  /api/forno?ingrediente=1      → il primo ingrediente (lo legge il terminale: cat .ingrediente)
 *   GET  /api/forno?ingrediente=2      → il secondo, in esadecimale (lo chiede forno() nella console)
 *   POST /api/forno { ricetta }        → se è giusta, cookie firmato: la casella 25 si apre prima di Natale
 */
export async function GET(request: NextRequest) {
  await connection();
  const [primo, secondo] = ricetta();
  const quale = request.nextUrl.searchParams.get("ingrediente");

  if (quale === "1") {
    return json({ ingrediente: 1, testo: primo, nota: "Il primo ingrediente. Il secondo lo custodisce la console." });
  }
  if (quale === "2") {
    return json({
      ingrediente: 2,
      esadecimale: inEsadecimale(secondo),
      nota: "Byte in base 16: una tabella ASCII ti dirà di che spezia si tratta.",
    });
  }

  const { tempo } = await risolviTempo(request.nextUrl.searchParams.get("anteprima"));
  const token = (await cookies()).get(COOKIE_FORNO)?.value;
  return json({ aperto: fornoAperto(tempo.adesso, tempo.anno, token) });
}

export async function POST(request: Request) {
  await connection();
  if (!origineValida(request)) {
    return json({ ok: false, messaggio: "Richiesta rifiutata." }, 403);
  }
  const ip = `forno:${indirizzoCliente(request)}`;
  // 30 ricette sbagliate ogni 10 minuti per indirizzo: a scuola tutta la classe esce con lo stesso IP
  const attesa = bloccoAccesso(ip, Date.now(), 30);
  if (attesa > 0) {
    return json({ ok: false, messaggio: `Il forno si sta raffreddando: riprova tra ${Math.ceil(attesa / 60)} minuti.` }, 429);
  }

  let tentativo: unknown = null;
  try {
    if (Number(request.headers.get("content-length") ?? "0") <= 1024) {
      tentativo = ((await request.json()) as { ricetta?: unknown })?.ricetta;
    }
  } catch {
    /* corpo non valido: ricetta sbagliata */
  }

  if (!ricettaGiusta(tentativo)) {
    registraErroreAccesso(ip);
    return json(
      {
        ok: false,
        messaggio:
          "La torta è uscita bruciata. Servono due ingredienti, nell'ordine giusto: PRIMO-SECONDO. " +
          "Se uno dei due sembra una fila di numeri e lettere, è esadecimale: qui c'è xxd che lo traduce.",
      },
      422,
    );
  }

  azzeraErroriAccesso(ip);
  const { tempo } = await risolviTempo(null);
  const risposta = json({ ok: true, messaggio: "Il forno è acceso: la casella 25 si è aperta in anticipo!" });
  risposta.cookies.set({
    name: COOKIE_FORNO,
    value: nuovoTokenForno(tempo.anno),
    httpOnly: true,
    sameSite: "lax",
    secure: richiestaHttps(request),
    path: "/",
    expires: new Date(scadenzaForno(tempo.anno)),
  });
  return risposta;
}
