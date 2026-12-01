import { richiestaHttps } from "@/lib/auth";
import { codiceTesoro, segretoDelCodice } from "@/lib/caccia";
import { risolviTempo } from "@/lib/calendario";
import { COOKIE_CACCIA, nuovoTokenCaccia } from "@/lib/fama";
import { scadenzaForno } from "@/lib/forno";
import { json } from "@/lib/http";

/**
 * Riscatta un codice trovato in giro (caccia al tesoro, robots.txt, teiera…).
 * Corpo: { "codice": "…" } → { ok: true, segreto: "<id della medaglia>" }
 * Per il codice del tesoro lascia anche un cookie firmato: è la prova che serve per la Hall of Fame.
 */
export async function POST(request: Request) {
  let codice: unknown = null;
  try {
    if (Number(request.headers.get("content-length") ?? "0") <= 1024) {
      codice = ((await request.json()) as { codice?: unknown })?.codice;
    }
  } catch {
    /* corpo non valido: verrà trattato come codice sbagliato */
  }
  const segreto = segretoDelCodice(codice, codiceTesoro());
  if (!segreto) return json({ ok: false, messaggio: "Codice non valido. Gli elfi scuotono la testa." }, 404);

  const risposta = json({ ok: true, segreto });
  if (segreto === "caccia") {
    const { tempo } = await risolviTempo(null);
    const scadenza = scadenzaForno(tempo.anno);
    risposta.cookies.set({
      name: COOKIE_CACCIA,
      value: nuovoTokenCaccia(scadenza),
      httpOnly: true,
      sameSite: "lax",
      secure: richiestaHttps(request),
      path: "/",
      expires: new Date(scadenza),
    });
  }
  return risposta;
}
