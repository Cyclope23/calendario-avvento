import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Sessione admin senza database: un cookie firmato (HMAC-SHA256) che contiene
 * solo la scadenza. Funzioni pure, testabili.
 */
export const DURATA_SESSIONE_MS = 12 * 60 * 60 * 1000;

/** La chiave dipende dalla password: cambiandola, tutte le sessioni decadono. */
export function chiaveSessione(password: string, segreto?: string | null): Buffer {
  return createHash("sha256")
    .update(`avvento-sessione-v1:${segreto ?? ""}:${password}`)
    .digest();
}

function firma(chiave: Buffer, scadenza: string): Buffer {
  return createHmac("sha256", chiave).update(scadenza).digest();
}

export function creaToken(chiave: Buffer, adesso: number): string {
  return creaTokenFino(chiave, adesso + DURATA_SESSIONE_MS);
}

/** Token firmato valido fino all'istante indicato (millisecondi). */
export function creaTokenFino(chiave: Buffer, scadenzaMs: number): string {
  const scadenza = String(Math.floor(scadenzaMs));
  return `${scadenza}.${firma(chiave, scadenza).toString("base64url")}`;
}

export function verificaToken(chiave: Buffer, token: string | undefined | null, adesso: number): boolean {
  if (!token) return false;
  const punto = token.indexOf(".");
  if (punto <= 0) return false;
  const scadenza = token.slice(0, punto);
  if (!/^\d{10,16}$/.test(scadenza)) return false;

  let ricevuta: Buffer;
  try {
    ricevuta = Buffer.from(token.slice(punto + 1), "base64url");
  } catch {
    return false;
  }
  const attesa = firma(chiave, scadenza);
  if (ricevuta.length !== attesa.length) return false;
  if (!timingSafeEqual(ricevuta, attesa)) return false;

  return Number(scadenza) > adesso;
}

/** Confronto a tempo costante (non rivela quanti caratteri sono giusti). */
export function confrontaSicuro(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
