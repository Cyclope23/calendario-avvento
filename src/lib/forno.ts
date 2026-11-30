import { createHash } from "node:crypto";
import { confrontaSicuro, creaTokenFino, verificaToken } from "./sessione";
import { istanteSblocco } from "./tempo";

/**
 * Casella 25 — «Torta in faccia».
 * Dal 25 dicembre si apre per tutti. Prima, solo per chi ricompone la ricetta segreta:
 *   1. il primo ingrediente è in un file nascosto del terminale degli elfi (ls -a)
 *   2. il secondo arriva cifrato in esadecimale chiamando forno() nella console
 * Poi nel terminale: inforna INGREDIENTE1-INGREDIENTE2. Il server verifica e lascia un cookie firmato.
 *
 * La ricetta vera va messa nella variabile RICETTA_FORNO (il repository è pubblico:
 * il valore di riserva qui sotto lo può leggere chiunque).
 */

export const COOKIE_FORNO = "avvento_forno";
const RICETTA_DI_RISERVA = "CANNELLA-ZENZERO";

/** I due ingredienti, in maiuscolo. */
export function ricetta(valore = process.env.RICETTA_FORNO): [string, string] {
  const parti = (valore ?? "")
    .split(/[-\s]+/)
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
  if (parti.length === 2) return [parti[0], parti[1]];
  const [a, b] = RICETTA_DI_RISERVA.split("-");
  return [a, b];
}

/** Accetta «cannella-zenzero», «CANNELLA ZENZERO», «cannella_zenzero»… ma non l'ordine inverso. */
export function ricettaGiusta(tentativo: unknown, attesa: [string, string] = ricetta()): boolean {
  if (typeof tentativo !== "string" || tentativo.length > 80) return false;
  const pulito = tentativo
    .trim()
    .toUpperCase()
    .split(/[-_\s,+]+/)
    .filter(Boolean)
    .join("-");
  return confrontaSicuro(pulito, attesa.join("-"));
}

/** Il secondo ingrediente come arriva nella console: byte esadecimali separati da spazi. */
export function inEsadecimale(testo: string): string {
  return Array.from(new TextEncoder().encode(testo), (b) => b.toString(16).padStart(2, "0")).join(" ");
}

/** La chiave dei cookie dipende dalla ricetta: cambiandola, gli sblocchi anticipati decadono. */
export function chiaveForno(attesa: [string, string] = ricetta()): Buffer {
  return createHash("sha256")
    .update(`avvento-forno-v1:${process.env.SESSION_SECRET ?? ""}:${process.env.ADMIN_PASSWORD ?? ""}:${attesa.join("-")}`)
    .digest();
}

/** Fino a quando vale lo sblocco anticipato: la fine delle feste (7 gennaio). */
export function scadenzaForno(anno: number): number {
  return istanteSblocco(anno, 1) + 37 * 24 * 60 * 60 * 1000;
}

export function nuovoTokenForno(anno: number): string {
  return creaTokenFino(chiaveForno(), scadenzaForno(anno));
}

/** La casella 25 è aperta: è già Natale (secondo il server) oppure il cookie della ricetta è valido. */
export function fornoAperto(adesso: number, anno: number, token: string | null | undefined): boolean {
  if (adesso >= istanteSblocco(anno, 25)) return true;
  return verificaToken(chiaveForno(), token, adesso);
}
