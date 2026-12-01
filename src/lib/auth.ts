import { cookies } from "next/headers";
import { chiaveSessione, confrontaSicuro, creaToken, verificaToken } from "./sessione";

export const COOKIE_ADMIN = "avvento_admin";
export const LUNGHEZZA_MINIMA_PASSWORD = 8;

/** Password admin dalla variabile d'ambiente; null se assente o troppo corta. */
export function passwordAdmin(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  return p && p.length >= LUNGHEZZA_MINIMA_PASSWORD ? p : null;
}

export function statoConfigurazione(): "ok" | "assente" | "corta" {
  const p = process.env.ADMIN_PASSWORD;
  if (!p) return "assente";
  return p.length >= LUNGHEZZA_MINIMA_PASSWORD ? "ok" : "corta";
}

function chiave(): Buffer | null {
  const p = passwordAdmin();
  return p ? chiaveSessione(p, process.env.SESSION_SECRET) : null;
}

export function passwordCorretta(tentativo: string): boolean {
  const p = passwordAdmin();
  return p !== null && confrontaSicuro(tentativo, p);
}

export function nuovoTokenAdmin(): string | null {
  const k = chiave();
  return k ? creaToken(k, Date.now()) : null;
}

/** Vero solo se la richiesta porta un cookie di sessione admin valido. */
export async function adminAutenticato(): Promise<boolean> {
  // I cookie vanno letti per primi: è un dato della richiesta, quindi la
  // risposta non può mai essere calcolata in anticipo (pre-render) da Next.js.
  const token = (await cookies()).get(COOKIE_ADMIN)?.value;
  const k = chiave();
  if (!k) return false;
  return verificaToken(k, token, Date.now());
}

/**
 * Difesa CSRF per le richieste che modificano dati: l'origine deve coincidere
 * con l'host. (Il cookie è comunque SameSite=Lax.)
 */
export function origineValida(request: Request): boolean {
  const origine = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origine) {
    try {
      return new URL(origine).host === host;
    } catch {
      return false;
    }
  }
  const sito = request.headers.get("sec-fetch-site");
  return sito === null || sito === "same-origin" || sito === "none";
}

export function richiestaHttps(request: Request): boolean {
  const inoltrato = request.headers.get("x-forwarded-proto");
  if (inoltrato) return inoltrato.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/* ---------- limite ai tentativi di accesso (in memoria, per indirizzo) ---------- */

const FINESTRA_MS = 10 * 60 * 1000;
const MAX_TENTATIVI = 8;
const tentativi = new Map<string, { errori: number; scade: number }>();

export function indirizzoCliente(request: Request): string {
  const inoltrato = request.headers.get("x-forwarded-for");
  return inoltrato?.split(",")[0].trim() || request.headers.get("x-real-ip") || "locale";
}

/**
 * Secondi di attesa residui se l'indirizzo è bloccato, altrimenti 0.
 * `massimo`: errori ammessi nella finestra di 10 minuti (8 per la console docenti; di più dove
 * un'intera classe esce in rete con lo stesso indirizzo, come per il forno della casella 25).
 */
export function bloccoAccesso(ip: string, adesso = Date.now(), massimo = MAX_TENTATIVI): number {
  const t = tentativi.get(ip);
  if (!t) return 0;
  if (t.scade <= adesso) {
    tentativi.delete(ip);
    return 0;
  }
  return t.errori >= massimo ? Math.ceil((t.scade - adesso) / 1000) : 0;
}

export function registraErroreAccesso(ip: string, adesso = Date.now()): void {
  if (tentativi.size > 5000) {
    for (const [k, v] of tentativi) if (v.scade <= adesso) tentativi.delete(k);
  }
  const t = tentativi.get(ip);
  if (!t || t.scade <= adesso) tentativi.set(ip, { errori: 1, scade: adesso + FINESTRA_MS });
  else t.errori++;
}

export function azzeraErroriAccesso(ip: string): void {
  tentativi.delete(ip);
}
