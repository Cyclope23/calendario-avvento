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
  { id: "scuoti", nome: "Agitatore", icona: "📱", indizio: "Con il telefono in mano, la neve si può… scuotere." },
  { id: "console", nome: "Ispettore", icona: "🧑‍💻", indizio: "Negli strumenti per sviluppatori c'è una funzione che ti aspetta.", tastiera: true },
  { id: "cioccolata", nome: "Sommelier di cioccolata", icona: "☕", indizio: "Un'API che non serve caffè. Codice di stato 418." },
  { id: "robots", nome: "Robot gentile", icona: "🤖", indizio: "C'è un file che dice ai motori di ricerca dove non andare." },
  { id: "caccia", nome: "Cacciatore di tesori", icona: "🏴‍☠️", indizio: "Cinque tappe. Si parte dal sorgente della pagina (Ctrl+U).", tastiera: true },
  { id: "sorgente", nome: "Open source", icona: "🐙", indizio: "Questo calendario è open source: il suo codice vive dove vivono i progetti open source." },
  { id: "pasticcere", nome: "Pasticcere", icona: "🥧", indizio: "Una ricetta in due ingredienti: il forno si accende prima di Natale… per pochi.", tastiera: true },
];

export const ID_SEGRETI: string[] = SEGRETI.map((s) => s.id);
