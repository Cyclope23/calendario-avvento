/**
 * L'UNICO orologio che conta: quello del server.
 *
 * In sviluppo (mai in produzione) si può simulare una data con la variabile
 * AVVENTO_DATA_FINTA, es.:
 *   AVVENTO_DATA_FINTA=2026-12-05T08:00:00+01:00 npm run dev
 * L'orologio finto continua a scorrere a partire da quell'istante.
 */
const avvio = Date.now();

export function adesso(): number {
  const finta = process.env.AVVENTO_DATA_FINTA;
  if (finta && process.env.NODE_ENV !== "production") {
    const t = Date.parse(finta);
    if (!Number.isNaN(t)) return t + (Date.now() - avvio);
  }
  return Date.now();
}

export function orologioSimulato(): boolean {
  return Boolean(process.env.AVVENTO_DATA_FINTA) && process.env.NODE_ENV !== "production";
}
