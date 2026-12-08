/**
 * Archivio su Redis (Upstash, dal Marketplace di Vercel).
 *
 * Collegando il database al progetto Vercel arrivano da sole le variabili
 * KV_REST_API_URL e KV_REST_API_TOKEN (oppure UPSTASH_REDIS_REST_URL e
 * UPSTASH_REDIS_REST_TOKEN): quando ci sono, l'app salva tutto qui.
 *
 * Tutto sta sotto poche chiavi: tre documenti JSON (attività, Hall of Fame,
 * frasi) e una tabella con le foto dei docenti in base64.
 */

export const CHIAVE_ATTIVITA = "calendario-avvento:attivita";
export const CHIAVE_FAMA = "calendario-avvento:hall-of-fame";
export const CHIAVE_FRASI = "calendario-avvento:frasi";
export const CHIAVE_FOTO = "calendario-avvento:foto";

export function credenzialiRedis(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

type Cliente = InstanceType<typeof import("@upstash/redis").Redis>;
let cliente: Cliente | null = null;

async function redis(): Promise<Cliente> {
  if (cliente) return cliente;
  const credenziali = credenzialiRedis();
  if (!credenziali) throw new Error("Redis non configurato");
  const { Redis } = await import("@upstash/redis");
  // Si salvano e si rileggono stringhe così come sono: il JSON lo gestisce l'app.
  cliente = new Redis({ ...credenziali, automaticDeserialization: false });
  return cliente;
}

export async function leggiTesto(chiave: string): Promise<string | null> {
  const valore = await (await redis()).get<string>(chiave);
  return typeof valore === "string" ? valore : null;
}

export async function scriviTesto(chiave: string, testo: string): Promise<void> {
  await (await redis()).set(chiave, testo);
}

export async function campiTabella(chiave: string): Promise<string[]> {
  return (await (await redis()).hkeys(chiave)) ?? [];
}

export async function leggiCampo(chiave: string, campo: string): Promise<string | null> {
  const valore = await (await redis()).hget<string>(chiave, campo);
  return typeof valore === "string" ? valore : null;
}

export async function scriviCampo(chiave: string, campo: string, valore: string): Promise<void> {
  await (await redis()).hset(chiave, { [campo]: valore });
}

export async function eliminaCampo(chiave: string, campo: string): Promise<void> {
  await (await redis()).hdel(chiave, campo);
}
