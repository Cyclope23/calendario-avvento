/**
 * Configurazione condivisa (client + server). Nessun segreto qui dentro.
 * Per adattare il calendario a un'altra scuola basta modificare questi elenchi.
 */

/** Classi gestite: terze, quarte e quinte (senza distinzione di sezione). */
export const CLASSI: string[] = ["3", "4", "5"];
export const DISCIPLINE = ["INFORMATICA", "SISTEMI", "TPSIT"] as const;

export type Disciplina = (typeof DISCIPLINE)[number];

/** Numero di caselle del calendario (1 → 24 dicembre). */
export const GIORNI = 24;

export const INFO_CLASSI: Record<string, { nome: string; ordinale: string }> = {
  "3": { nome: "Terza", ordinale: "3ª" },
  "4": { nome: "Quarta", ordinale: "4ª" },
  "5": { nome: "Quinta", ordinale: "5ª" },
};

export const INFO_DISCIPLINE: Record<
  Disciplina,
  { nome: string; icona: string; motto: string }
> = {
  INFORMATICA: { nome: "Informatica", icona: "💻", motto: "Algoritmi sotto l'albero" },
  SISTEMI: { nome: "Sistemi e Reti", icona: "🛰️", motto: "Pacchetti… anche di rete" },
  TPSIT: { nome: "TPSIT", icona: "⚙️", motto: "Processi, thread e torroni" },
};

export const TIPI = {
  esercizio: {
    etichetta: "Esercizio",
    icona: "🧩",
    output: "Svolgimento dell'esercizio (codice o risposte)",
  },
  "esercizio-pratico": {
    etichetta: "Esercizio pratico",
    icona: "💻",
    output: "Codice sorgente / file del progetto",
  },
  "esercizio-teorico": {
    etichetta: "Esercizio teorico",
    icona: "📝",
    output: "Risposte scritte",
  },
  "ricerca-word": {
    etichetta: "Ricerca con elaborato Word",
    icona: "📄",
    output: "Documento Word (.docx)",
  },
  "ricerca-presentazione": {
    etichetta: "Ricerca con presentazione",
    icona: "📊",
    output: "Presentazione (.pptx)",
  },
} as const;

export type TipoAttivita = keyof typeof TIPI;

export function classeValida(v: string): boolean {
  return CLASSI.includes(v);
}

export function disciplinaValida(v: string): v is Disciplina {
  return (DISCIPLINE as readonly string[]).includes(v);
}

/**
 * Sorpresa nascosta dietro ogni casella (indice = giorno - 1).
 * `codice` è il nome del file dell'emoji animata in public/emoji (Google Noto, CC BY 4.0).
 */
export const SORPRESE = [
  { emoji: "⛄", codice: "26c4" },
  { emoji: "🔔", codice: "1f514" },
  { emoji: "🎁", codice: "1f381" },
  { emoji: "🌟", codice: "1f31f" },
  { emoji: "🍪", codice: "1f36a" },
  { emoji: "💻", codice: "1f4bb" },
  { emoji: "🧦", codice: "1f9e6" },
  { emoji: "☕", codice: "2615" },
  { emoji: "🎶", codice: "1f3b6" },
  { emoji: "🤖", codice: "1f916" },
  { emoji: "🔥", codice: "1f525" },
  { emoji: "🎿", codice: "1f3bf" },
  { emoji: "🐧", codice: "1f427" },
  { emoji: "💡", codice: "1f4a1" },
  { emoji: "✨", codice: "2728" },
  { emoji: "🚀", codice: "1f680" },
  { emoji: "🦉", codice: "1f989" },
  { emoji: "📦", codice: "1f4e6" },
  { emoji: "⭐", codice: "2b50" },
  { emoji: "🧠", codice: "1f9e0" },
  { emoji: "☃️", codice: "2603" },
  { emoji: "🎆", codice: "1f386" },
  { emoji: "🏆", codice: "1f3c6" },
  { emoji: "🎉", codice: "1f389" },
] as const;

/** Indirizzo della pagina del calendario, es. /calendario/3/informatica */
export function percorsoCalendario(classe: string, disciplina: string): string {
  return `/calendario/${classe.toLowerCase()}/${disciplina.toLowerCase()}`;
}
