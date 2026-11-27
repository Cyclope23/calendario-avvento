import {
  CLASSI,
  DISCIPLINE,
  ELENCO_SCHERZI,
  GIORNI,
  normalizzaNomeFoto,
  TIPI,
  type Disciplina,
  type TipoAttivita,
} from "./config";

/** Una voce del file caricato, già normalizzata. */
export interface VoceFile {
  /** Posizione nel file (1 = prima attività), per i messaggi d'errore. */
  indice: number;
  giorno: number;
  disciplina: Disciplina;
  classi: string[];
  titolo: string;
  /** Testo Markdown. */
  descrizione: string;
  tipo: TipoAttivita;
  consegna?: string;
  link?: string;
  /** Solo per le caselle scherzo: variante scelta oppure "casuale". */
  scherzo?: string;
  /** Solo per le caselle scherzo: nomi delle foto dei docenti da far comparire (assente = tutte). */
  foto?: string[];
}

export interface Problema {
  /** Indice della voce (1-based) oppure null se riguarda tutto il file. */
  voce: number | null;
  campo?: string;
  messaggio: string;
}

export interface EsitoValidazione {
  ok: boolean;
  errori: Problema[];
  avvisi: Problema[];
  voci: VoceFile[];
}

export const LIMITI = {
  titolo: 140,
  descrizione: 20_000,
  consegna: 400,
  voci: 2_000,
  byteFile: 2 * 1024 * 1024,
} as const;

const CAMPI_NOTI = new Set([
  "giorno",
  "classi",
  "classe",
  "disciplina",
  "titolo",
  "descrizione",
  "tipo",
  "consegna",
  "link",
  "scherzo",
  "foto",
]);

const ALIAS_DISCIPLINA: Record<string, Disciplina> = {
  INFORMATICA: "INFORMATICA",
  INFO: "INFORMATICA",
  SISTEMI: "SISTEMI",
  "SISTEMI E RETI": "SISTEMI",
  "SISTEMI E RETI.": "SISTEMI",
  SISTEMIERETI: "SISTEMI",
  TPSIT: "TPSIT",
  TPS: "TPSIT",
  "T.P.S.I.T.": "TPSIT",
};

const ALIAS_TIPO: Record<string, TipoAttivita> = {
  esercizio: "esercizio",
  "esercizio-pratico": "esercizio-pratico",
  pratico: "esercizio-pratico",
  "esercizio-teorico": "esercizio-teorico",
  teorico: "esercizio-teorico",
  "ricerca-word": "ricerca-word",
  "ricerca-elaborato": "ricerca-word",
  "ricerca-con-elaborato": "ricerca-word",
  "ricerca-con-elaborato-word": "ricerca-word",
  "ricerca-con-elaborato-in-word": "ricerca-word",
  elaborato: "ricerca-word",
  word: "ricerca-word",
  "ricerca-presentazione": "ricerca-presentazione",
  "ricerca-con-presentazione": "ricerca-presentazione",
  presentazione: "ricerca-presentazione",
  powerpoint: "ricerca-presentazione",
  ppt: "ricerca-presentazione",
  scherzo: "scherzo",
  "casella-scherzo": "scherzo",
  burla: "scherzo",
};

function eOggetto(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const NOMI_CLASSE: Record<string, string> = {
  TERZA: "3",
  TERZE: "3",
  QUARTA: "4",
  QUARTE: "4",
  QUINTA: "5",
  QUINTE: "5",
};

const CLASSI_AMMESSE = `${CLASSI.join(", ")} oppure "tutte"`;

/**
 * "3", 3, "3ª", "terza" → "3";  "tutte" → 3, 4, 5.
 * Le sezioni non esistono più: "3A" viene letto come "3" (e segnalato in `sezioni`).
 */
export function interpretaClassi(valore: unknown): {
  classi: string[];
  sconosciute: string[];
  sezioni: string[];
} {
  const grezzi: unknown[] = Array.isArray(valore)
    ? valore
    : typeof valore === "string"
      ? valore.split(/[,;]/)
      : [valore];

  const classi = new Set<string>();
  const sconosciute: string[] = [];
  const sezioni: string[] = [];

  for (const g of grezzi) {
    if (typeof g !== "string" && typeof g !== "number") {
      sconosciute.push(JSON.stringify(g) ?? String(g));
      continue;
    }
    const testo = String(g).trim();
    if (!testo) continue;
    const t = testo.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (t === "TUTTE" || t === "TUTTI") {
      CLASSI.forEach((c) => classi.add(c));
    } else if (CLASSI.includes(t)) {
      classi.add(t);
    } else if (NOMI_CLASSE[t]) {
      classi.add(NOMI_CLASSE[t]);
    } else if (t.length === 2 && CLASSI.includes(t[0]) && /[A-Z]/.test(t[1])) {
      classi.add(t[0]); // vecchio formato con la sezione: "3A" → classe 3
      sezioni.push(testo);
    } else {
      sconosciute.push(testo);
    }
  }

  return { classi: CLASSI.filter((c) => classi.has(c)), sconosciute, sezioni };
}

export function interpretaDisciplina(valore: unknown): Disciplina | null {
  if (typeof valore !== "string") return null;
  const t = valore.trim().toUpperCase().replace(/\s+/g, " ");
  return ALIAS_DISCIPLINA[t] ?? null;
}

export function interpretaTipo(valore: unknown): TipoAttivita | null {
  if (typeof valore !== "string") return null;
  const t = valore
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
  return ALIAS_TIPO[t] ?? null;
}

function interpretaDescrizione(valore: unknown): string | null {
  if (typeof valore === "string") return valore.trim();
  if (Array.isArray(valore) && valore.every((r) => typeof r === "string")) {
    return (valore as string[]).join("\n").trim();
  }
  return null;
}

/**
 * Valida il contenuto (già passato da JSON.parse) di un file di attività.
 *
 * Formati accettati:
 *   { "disciplina": "...", "classi": [...], "attivita": [ {...}, ... ] }
 *   [ {...}, {...} ]
 * `disciplina` e `classi` in cima al file sono valori predefiniti, che ogni
 * attività può sovrascrivere.
 */
export function validaFile(dati: unknown): EsitoValidazione {
  const errori: Problema[] = [];
  const avvisi: Problema[] = [];
  const voci: VoceFile[] = [];
  const esito = () => ({ ok: errori.length === 0, errori, avvisi, voci: errori.length ? [] : voci });

  let elenco: unknown;
  let predefiniti: Record<string, unknown> = {};

  if (Array.isArray(dati)) {
    elenco = dati;
  } else if (eOggetto(dati)) {
    elenco = dati.attivita ?? dati["attività"];
    predefiniti = dati;
    if (elenco === undefined) {
      errori.push({
        voce: null,
        campo: "attivita",
        messaggio: 'Manca l\'elenco "attivita": il file deve contenere { "attivita": [ … ] }.',
      });
      return esito();
    }
  } else {
    errori.push({
      voce: null,
      messaggio: 'Il file deve contenere un oggetto { "attivita": [ … ] } oppure un elenco [ … ] di attività.',
    });
    return esito();
  }

  if (!Array.isArray(elenco)) {
    errori.push({ voce: null, campo: "attivita", messaggio: '"attivita" deve essere un elenco [ … ].' });
    return esito();
  }
  if (elenco.length === 0) {
    errori.push({ voce: null, campo: "attivita", messaggio: "Il file non contiene nessuna attività." });
    return esito();
  }
  if (elenco.length > LIMITI.voci) {
    errori.push({
      voce: null,
      messaggio: `Troppe attività nel file (${elenco.length}): il massimo è ${LIMITI.voci}.`,
    });
    return esito();
  }

  const haClassiPredefinite = predefiniti.classi !== undefined || predefiniti.classe !== undefined;
  const classiPredefinite = haClassiPredefinite
    ? interpretaClassi(predefiniti.classi ?? predefiniti.classe)
    : null;
  if (classiPredefinite && classiPredefinite.sconosciute.length) {
    errori.push({
      voce: null,
      campo: "classi",
      messaggio: `Classi non riconosciute in cima al file: ${classiPredefinite.sconosciute.join(", ")}. Valori ammessi: ${CLASSI_AMMESSE}.`,
    });
  }
  if (classiPredefinite && classiPredefinite.sezioni.length) {
    avvisi.push({
      voce: null,
      campo: "classi",
      messaggio: `Le sezioni non sono più distinte: ${classiPredefinite.sezioni.join(", ")} in cima al file vale per tutta la classe.`,
    });
  }

  const disciplinaPredefinita =
    predefiniti.disciplina !== undefined ? interpretaDisciplina(predefiniti.disciplina) : null;
  if (predefiniti.disciplina !== undefined && !disciplinaPredefinita) {
    errori.push({
      voce: null,
      campo: "disciplina",
      messaggio: `Disciplina non riconosciuta in cima al file: ${JSON.stringify(predefiniti.disciplina)}. Valori ammessi: ${DISCIPLINE.join(", ")}.`,
    });
  }

  /** chiave "classe|disciplina|giorno" → indice della voce che l'ha già occupata */
  const occupate = new Map<string, number>();

  elenco.forEach((grezza, i) => {
    const indice = i + 1;
    const err = (campo: string, messaggio: string) => errori.push({ voce: indice, campo, messaggio });

    if (!eOggetto(grezza)) {
      errori.push({ voce: indice, messaggio: "L'attività deve essere un oggetto { … }." });
      return;
    }

    for (const campo of Object.keys(grezza)) {
      if (!CAMPI_NOTI.has(campo)) {
        avvisi.push({ voce: indice, campo, messaggio: `Campo "${campo}" non riconosciuto: verrà ignorato.` });
      }
    }

    // giorno
    const g = typeof grezza.giorno === "string" ? Number(grezza.giorno.trim()) : grezza.giorno;
    let giorno: number | null = null;
    if (typeof g === "number" && Number.isInteger(g) && g >= 1 && g <= GIORNI) giorno = g;
    else err("giorno", `"giorno" deve essere un numero intero da 1 a ${GIORNI} (trovato: ${JSON.stringify(grezza.giorno)}).`);

    // disciplina
    let disciplina: Disciplina | null = null;
    if (grezza.disciplina !== undefined) {
      disciplina = interpretaDisciplina(grezza.disciplina);
      if (!disciplina) {
        err("disciplina", `Disciplina non riconosciuta: ${JSON.stringify(grezza.disciplina)}. Valori ammessi: ${DISCIPLINE.join(", ")}.`);
      }
    } else if (disciplinaPredefinita) {
      disciplina = disciplinaPredefinita;
    } else if (predefiniti.disciplina === undefined) {
      err("disciplina", `Manca "disciplina" (nell'attività o in cima al file). Valori ammessi: ${DISCIPLINE.join(", ")}.`);
    }

    // classi
    let classi: string[] = [];
    const classiVoce = grezza.classi ?? grezza.classe;
    if (classiVoce !== undefined) {
      const r = interpretaClassi(classiVoce);
      if (r.sconosciute.length) {
        err("classi", `Classi non riconosciute: ${r.sconosciute.join(", ")}. Valori ammessi: ${CLASSI_AMMESSE}.`);
      } else if (r.classi.length === 0) {
        err("classi", '"classi" è vuoto: indica almeno una classe.');
      }
      if (r.sezioni.length) {
        avvisi.push({
          voce: indice,
          campo: "classi",
          messaggio: `Le sezioni non sono più distinte: ${r.sezioni.join(", ")} vale per tutta la classe.`,
        });
      }
      classi = r.classi;
    } else if (classiPredefinite) {
      classi = classiPredefinite.classi;
      if (classi.length === 0 && classiPredefinite.sconosciute.length === 0) {
        err("classi", '"classi" in cima al file è vuoto: indica almeno una classe.');
      }
    } else {
      err("classi", `Manca "classi" (nell'attività o in cima al file). Esempio: ["3"] oppure ["3", "4"].`);
    }

    const eScherzo = interpretaTipo(grezza.tipo) === "scherzo";

    // titolo (facoltativo per le caselle scherzo: è la finta notizia mostrata all'inizio)
    let titolo = "";
    if (eScherzo && (grezza.titolo === undefined || grezza.titolo === null || grezza.titolo === "")) {
      titolo = "";
    } else if (typeof grezza.titolo !== "string" || !grezza.titolo.trim()) {
      err("titolo", 'Manca il "titolo" (testo non vuoto).');
    } else {
      titolo = grezza.titolo.trim();
      if (titolo.length > LIMITI.titolo) {
        err("titolo", `Titolo troppo lungo (${titolo.length} caratteri, massimo ${LIMITI.titolo}).`);
      }
    }

    // tipo
    const tipo = interpretaTipo(grezza.tipo);
    if (!tipo) {
      err(
        "tipo",
        grezza.tipo === undefined
          ? `Manca il "tipo". Valori ammessi: ${Object.keys(TIPI).join(", ")}.`
          : `Tipo non riconosciuto: ${JSON.stringify(grezza.tipo)}. Valori ammessi: ${Object.keys(TIPI).join(", ")}.`,
      );
    }

    // descrizione (facoltativa per le caselle scherzo: è il messaggio dopo la rivelazione)
    const descrizione =
      eScherzo && (grezza.descrizione === undefined || grezza.descrizione === null)
        ? ""
        : interpretaDescrizione(grezza.descrizione);
    if (eScherzo && descrizione !== null && descrizione.length <= LIMITI.descrizione) {
      /* va bene anche vuota */
    } else if (descrizione === null) {
      err("descrizione", '"descrizione" deve essere un testo oppure un elenco di righe di testo.');
    } else if (!descrizione) {
      err("descrizione", 'La "descrizione" è vuota.');
    } else if (descrizione.length > LIMITI.descrizione) {
      err("descrizione", `Descrizione troppo lunga (${descrizione.length} caratteri, massimo ${LIMITI.descrizione}).`);
    }

    // consegna (facoltativa)
    let consegna: string | undefined;
    if (grezza.consegna !== undefined && grezza.consegna !== null && grezza.consegna !== "") {
      if (typeof grezza.consegna !== "string") err("consegna", '"consegna" deve essere un testo.');
      else if (grezza.consegna.trim().length > LIMITI.consegna) {
        err("consegna", `"consegna" troppo lunga (massimo ${LIMITI.consegna} caratteri).`);
      } else consegna = grezza.consegna.trim() || undefined;
    }

    // link (facoltativo)
    let link: string | undefined;
    if (grezza.link !== undefined && grezza.link !== null && grezza.link !== "") {
      let valido = false;
      if (typeof grezza.link === "string") {
        try {
          const u = new URL(grezza.link.trim());
          valido = u.protocol === "https:" || u.protocol === "http:";
          if (valido) link = u.toString();
        } catch {
          valido = false;
        }
      }
      if (!valido) err("link", '"link" deve essere un indirizzo web completo (https://…).');
    }

    // variante dello scherzo
    let scherzo: string | undefined;
    if (eScherzo) {
      const v = typeof grezza.scherzo === "string" ? grezza.scherzo.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";
      if (grezza.scherzo === undefined || grezza.scherzo === null || v === "" || v === "casuale") {
        scherzo = "casuale";
      } else if ((ELENCO_SCHERZI as string[]).includes(v)) {
        scherzo = v;
      } else {
        err("scherzo", `Scherzo non riconosciuto: ${JSON.stringify(grezza.scherzo)}. Valori ammessi: casuale, ${ELENCO_SCHERZI.join(", ")}.`);
      }
      if (consegna || link) {
        avvisi.push({ voce: indice, messaggio: 'Nelle caselle scherzo "consegna" e "link" non servono: verranno ignorati.' });
        consegna = undefined;
        link = undefined;
      }
    } else if (grezza.scherzo !== undefined) {
      avvisi.push({ voce: indice, campo: "scherzo", messaggio: 'Il campo "scherzo" vale solo con "tipo": "scherzo": verrà ignorato.' });
    }

    // foto dei docenti da mostrare nello scherzo (facoltative)
    let foto: string[] | undefined;
    if (grezza.foto !== undefined && grezza.foto !== null) {
      if (!eScherzo) {
        avvisi.push({ voce: indice, campo: "foto", messaggio: 'Il campo "foto" vale solo con "tipo": "scherzo": verrà ignorato.' });
      } else {
        const elencoFoto = Array.isArray(grezza.foto) ? grezza.foto : [grezza.foto];
        const nomi = elencoFoto.map((f) => (typeof f === "string" ? normalizzaNomeFoto(f) : null));
        if (nomi.some((n) => n === null) || nomi.length > 12) {
          err("foto", '"foto" deve essere un elenco di nomi di foto caricate dalla console, es. ["rossi", "bianchi"] (massimo 12).');
        } else {
          foto = [...new Set(nomi as string[])];
        }
      }
    }

    // duplicati
    if (giorno && disciplina && classi.length) {
      for (const classe of classi) {
        const chiave = `${classe}|${disciplina}|${giorno}`;
        const prima = occupate.get(chiave);
        if (prima !== undefined) {
          err(
            "giorno",
            `Doppione: per la classe ${classe} · ${disciplina} · giorno ${giorno} esiste già l'attività n. ${prima} di questo file.`,
          );
        } else {
          occupate.set(chiave, indice);
        }
      }
    }

    const completa = eScherzo ? descrizione !== null && scherzo !== undefined : Boolean(titolo && descrizione);
    if (giorno && disciplina && classi.length && tipo && completa) {
      voci.push({
        indice,
        giorno,
        disciplina,
        classi,
        titolo,
        descrizione: descrizione ?? "",
        tipo,
        ...(consegna ? { consegna } : {}),
        ...(link ? { link } : {}),
        ...(scherzo ? { scherzo } : {}),
        ...(foto ? { foto } : {}),
      });
    }
  });

  return esito();
}

/** Messaggio leggibile per un errore di sintassi JSON. */
export function spiegaErroreJson(testo: string, errore: unknown): string {
  const base = errore instanceof Error ? errore.message : String(errore);
  const m = /position (\d+)/.exec(base);
  if (m) {
    const pos = Number(m[1]);
    const prima = testo.slice(0, pos);
    const riga = prima.split("\n").length;
    const colonna = pos - prima.lastIndexOf("\n");
    return `Il file non è un JSON valido (riga ${riga}, colonna ${colonna}): ${base}`;
  }
  return `Il file non è un JSON valido: ${base}`;
}
