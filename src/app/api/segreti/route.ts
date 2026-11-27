import { codiceTesoro, segretoDelCodice } from "@/lib/caccia";
import { json } from "@/lib/http";

/**
 * Riscatta un codice trovato in giro (caccia al tesoro, robots.txt, teiera…).
 * Corpo: { "codice": "…" } → { ok: true, segreto: "<id della medaglia>" }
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
  return json({ ok: true, segreto });
}
