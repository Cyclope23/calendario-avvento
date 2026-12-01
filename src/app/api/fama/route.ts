import { connection } from "next/server";
import { cookies } from "next/headers";
import { bloccoAccesso, indirizzoCliente, origineValida, registraErroreAccesso } from "@/lib/auth";
import { risolviTempo } from "@/lib/calendario";
import {
  albumCompleto,
  cacciaVerificata,
  COOKIE_CACCIA,
  DOCENTE,
  firma,
  giaIscritto,
  MAX_VOCI,
  modificaFama,
  nuovaVoce,
  validaIscrizione,
  leggiFama,
  vociPubbliche,
} from "@/lib/fama";
import { chiaveForno, COOKIE_FORNO } from "@/lib/forno";
import { verificaToken } from "@/lib/sessione";
import { erroreServer, json } from "@/lib/http";

/**
 * Hall of Fame.
 *   GET  /api/fama  → { voci: [{ nome, iniziale, classe, quando }] }  solo i nomi approvati dai docenti
 *   POST /api/fama  { nome, iniziale, classe, medaglie } → iscrizione «in attesa»
 */
export async function GET() {
  await connection();
  try {
    return json({ voci: vociPubbliche(await leggiFama()) });
  } catch (e) {
    return erroreServer(e);
  }
}

export async function POST(request: Request) {
  await connection();
  if (!origineValida(request)) return json({ ok: false, messaggio: "Richiesta rifiutata." }, 403);

  const ip = `fama:${indirizzoCliente(request)}`;
  if (bloccoAccesso(ip) > 0) {
    return json({ ok: false, messaggio: "Troppe iscrizioni da questa rete: riprova tra qualche minuto." }, 429);
  }

  let dati: unknown = null;
  try {
    if (Number(request.headers.get("content-length") ?? "0") <= 4096) dati = await request.json();
  } catch {
    /* corpo non valido: ci pensa la validazione */
  }

  const valido = validaIscrizione(dati);
  if (!valido.ok) return json({ ok: false, messaggio: valido.messaggio }, 422);

  if (!albumCompleto((dati as { medaglie?: unknown }).medaglie)) {
    return json({ ok: false, messaggio: "Prima completa l'album: servono tutte le medaglie." }, 422);
  }

  // Le due prove che non si possono falsificare dal browser.
  const adesso = Date.now();
  const barattolo = await cookies();
  if (!verificaToken(chiaveForno(), barattolo.get(COOKIE_FORNO)?.value, adesso)) {
    return json(
      {
        ok: false,
        messaggio:
          "Manca la prova del forno: da questo browser accendilo con la ricetta della casella 25 (nel terminale: inforna …).",
      },
      422,
    );
  }
  if (!cacciaVerificata(barattolo.get(COOKIE_CACCIA)?.value, adesso)) {
    return json(
      {
        ok: false,
        messaggio:
          "Manca la prova della caccia al tesoro: da questo browser riscatta di nuovo il codice del tesoro (nel terminale: riscatta …).",
      },
      422,
    );
  }

  try {
    const { tempo } = await risolviTempo(null);
    const esito = await modificaFama((voci) => {
      if (giaIscritto(voci, valido.nome, valido.iniziale, valido.classe)) {
        return { voci: null, risultato: "doppio" as const };
      }
      if (voci.length >= MAX_VOCI) return { voci: null, risultato: "piena" as const };
      return { voci: [...voci, nuovaVoce(valido.nome, valido.iniziale, valido.classe, tempo.adesso)], risultato: "ok" as const };
    });
    registraErroreAccesso(ip); // conta le iscrizioni per rete (al massimo qualcuna ogni 10 minuti)

    const firmaVoce = valido.classe === DOCENTE ? firma(valido) : `${firma(valido)} (${valido.classe}ª)`;
    if (esito === "doppio") {
      return json({ ok: true, firma: firmaVoce, messaggio: "Sei già nella lista: il tuo nome compare appena un docente lo approva." });
    }
    if (esito === "piena") {
      return json({ ok: false, messaggio: "La Hall of Fame è piena! Avvisa i tuoi prof." }, 507);
    }
    return json({
      ok: true,
      firma: firmaVoce,
      messaggio: `Iscrizione ricevuta, ${valido.classe === DOCENTE ? firma(valido) : valido.nome}! Il tuo nome compare nella Hall of Fame appena un docente lo approva.`,
    });
  } catch (e) {
    return erroreServer(e);
  }
}
