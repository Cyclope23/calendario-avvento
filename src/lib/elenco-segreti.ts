/**
 * Elenco delle medaglie dell'album dei segreti.
 * Sta in un file a parte (senza "use client") perché lo legge anche il server: la Hall of Fame
 * controlla che chi si iscrive dichiari tutte le medaglie.
 */
export interface Segreto {
  id: string;
  nome: string;
  icona: string;
  indizio: string;
  /** Serve una tastiera vera (o gli strumenti per sviluppatori): da telefono non si trova. */
  tastiera?: true;
  /**
   * Medaglia bonus: si trova solo con un sensore che i computer non hanno (agitare il telefono).
   * Resta nell'album ma non serve per completarlo né per la Hall of Fame: l'album sta nel browser
   * di ogni dispositivo, e nessun dispositivo da solo può trovarle tutte.
   */
  bonus?: true;
}

export const SEGRETI: Segreto[] = [
  { id: "luna", nome: "Desiderio espresso", icona: "🌠", indizio: "Lassù qualcosa si può toccare." },
  { id: "luci", nome: "Elettricista", icona: "💡", indizio: "Le lampadine non sono solo da guardare." },
  { id: "testardo", nome: "Testardo", icona: "😈", indizio: "Insistere su una porta chiusa… ha un costo." },
  { id: "terminale", nome: "Radice di root", icona: "💻", indizio: "Quattro lettere che danno superpoteri (su Linux).", tastiera: true },
  { id: "impaziente", nome: "Hacker impaziente", icona: "🔒", indizio: "Prova a forzare una casella dal terminale.", tastiera: true },
  { id: "treno", nome: "Treno sbagliato", icona: "🚂", indizio: "Nel terminale, il refuso più famoso di «ls».", tastiera: true },
  { id: "konami", nome: "Vecchia scuola", icona: "🎮", indizio: "Un codice del 1986: su, su, giù, giù…", tastiera: true },
  { id: "hohoho", nome: "Risata ufficiale", icona: "🎅", indizio: "Ridi come lui. Per iscritto.", tastiera: true },
  { id: "neve", nome: "Meteorologo", icona: "🌨️", indizio: "Chiama per nome ciò che cade dal cielo.", tastiera: true },
  { id: "matrix", nome: "Pillola rossa", icona: "🟩", indizio: "Un film del 1999. E se la neve fosse codice?", tastiera: true },
  { id: "grinch", nome: "Furto di luci", icona: "🎄", indizio: "Nomina il nemico del Natale e vedrai.", tastiera: true },
  { id: "prof", nome: "Docenti in transito", icona: "🧑‍🏫", indizio: "Chi ha fatto questo calendario? Scrivilo in quattro lettere.", tastiera: true },
  { id: "frase", nome: "Imitatore", icona: "🗣️", indizio: "Ogni prof ha la sua frase. Prova con un cognome.", tastiera: true },
  { id: "scuoti", nome: "Agitatore", icona: "📱", indizio: "Con il telefono in mano, la neve si può… scuotere.", bonus: true },
  { id: "console", nome: "Ispettore", icona: "🧑‍💻", indizio: "Negli strumenti per sviluppatori c'è una funzione che ti aspetta.", tastiera: true },
  { id: "cioccolata", nome: "Sommelier di cioccolata", icona: "☕", indizio: "Un'API che non serve caffè. Codice di stato 418." },
  { id: "robots", nome: "Robot gentile", icona: "🤖", indizio: "C'è un file che dice ai motori di ricerca dove non andare." },
  { id: "caccia", nome: "Cacciatore di tesori", icona: "🏴‍☠️", indizio: "Cinque tappe. Si parte dal sorgente della pagina (Ctrl+U).", tastiera: true },
  { id: "sorgente", nome: "Open source", icona: "🐙", indizio: "Questo calendario è open source: il suo codice vive dove vivono i progetti open source." },
  { id: "pasticcere", nome: "Pasticcere", icona: "🥧", indizio: "Una ricetta in due ingredienti: il forno si accende prima di Natale… per pochi.", tastiera: true },
];

/** Le medaglie che servono per completare l'album (tutte tranne i bonus). */
export const OBBLIGATORI: Segreto[] = SEGRETI.filter((s) => !s.bonus);
export const ID_OBBLIGATORI: string[] = OBBLIGATORI.map((s) => s.id);

/** Quante medaglie obbligatorie ci sono fra quelle trovate. */
export function obbligatoriTrovati(trovati: string[]): number {
  return trovati.filter((id) => ID_OBBLIGATORI.includes(id)).length;
}
