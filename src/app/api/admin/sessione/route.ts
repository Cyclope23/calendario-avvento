import {
  adminAutenticato,
  azzeraErroriAccesso,
  bloccoAccesso,
  COOKIE_ADMIN,
  indirizzoCliente,
  LUNGHEZZA_MINIMA_PASSWORD,
  nuovoTokenAdmin,
  origineValida,
  passwordCorretta,
  registraErroreAccesso,
  richiestaHttps,
  statoConfigurazione,
} from "@/lib/auth";
import { connection } from "next/server";
import { json } from "@/lib/http";
import { DURATA_SESSIONE_MS } from "@/lib/sessione";

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Stato della sessione (usato dalla pagina /admin per decidere cosa mostrare). */
export async function GET() {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  return json({
    autenticato: await adminAutenticato(),
    configurazione: statoConfigurazione(),
    lunghezzaMinima: LUNGHEZZA_MINIMA_PASSWORD,
  });
}

/** Accesso con password. */
export async function POST(request: Request) {
  if (!origineValida(request)) {
    return json({ errore: "origine-non-valida", messaggio: "Richiesta rifiutata." }, 403);
  }
  if (statoConfigurazione() !== "ok") {
    return json(
      {
        errore: "non-configurato",
        messaggio: `Console non attiva: imposta la variabile ADMIN_PASSWORD (almeno ${LUNGHEZZA_MINIMA_PASSWORD} caratteri) e riavvia.`,
      },
      503,
    );
  }

  const ip = indirizzoCliente(request);
  const attesa = bloccoAccesso(ip);
  if (attesa > 0) {
    return json(
      { errore: "troppi-tentativi", messaggio: `Troppi tentativi. Riprova tra ${Math.ceil(attesa / 60)} minuti.` },
      429,
      { "Retry-After": String(attesa) },
    );
  }

  let password = "";
  try {
    // richieste enormi vengono scartate senza nemmeno leggerle
    if (Number(request.headers.get("content-length") ?? "0") > 4096) throw new Error("corpo troppo grande");
    const corpo = (await request.json()) as { password?: unknown };
    if (typeof corpo.password === "string") password = corpo.password.slice(0, 500);
  } catch {
    /* corpo assente o non JSON: verrà trattato come password errata */
  }

  if (!passwordCorretta(password)) {
    registraErroreAccesso(ip);
    await pausa(600); // rallenta i tentativi a raffica
    return json({ errore: "password-errata", messaggio: "Password errata." }, 401);
  }

  azzeraErroriAccesso(ip);
  const risposta = json({ autenticato: true });
  risposta.cookies.set({
    name: COOKIE_ADMIN,
    value: nuovoTokenAdmin() ?? "",
    httpOnly: true,
    sameSite: "lax",
    secure: richiestaHttps(request),
    path: "/",
    maxAge: Math.floor(DURATA_SESSIONE_MS / 1000),
  });
  return risposta;
}

/** Uscita. */
export async function DELETE(request: Request) {
  if (!origineValida(request)) {
    return json({ errore: "origine-non-valida", messaggio: "Richiesta rifiutata." }, 403);
  }
  const risposta = json({ autenticato: false });
  risposta.cookies.set({ name: COOKIE_ADMIN, value: "", httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return risposta;
}
