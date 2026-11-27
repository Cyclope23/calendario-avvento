import { describe, expect, it } from "vitest";
import { applica, chiave, disciplineConfigurate, esporta, trova } from "./attivita";
import {
  interpretaClassi,
  interpretaDisciplina,
  interpretaTipo,
  spiegaErroreJson,
  validaFile,
} from "./validazione";

const base = {
  giorno: 1,
  classi: ["3"],
  disciplina: "INFORMATICA",
  titolo: "Contatore di regali",
  tipo: "esercizio-pratico",
  descrizione: "Scrivi un programma **C++**.",
};

describe("interpretazione dei valori", () => {
  it("classi: accetta forme diverse", () => {
    expect(interpretaClassi(["3", "4"]).classi).toEqual(["3", "4"]);
    expect(interpretaClassi(5).classi).toEqual(["5"]);
    expect(interpretaClassi("3ª, quinta").classi).toEqual(["3", "5"]);
    expect(interpretaClassi("terze").classi).toEqual(["3"]);
    expect(interpretaClassi("tutte").classi).toEqual(["3", "4", "5"]);
  });
  it("classi: le sezioni non contano più (3A, 3B → classe 3) ma vengono segnalate", () => {
    const r = interpretaClassi(["3A", "3^B", "4 c"]);
    expect(r.classi).toEqual(["3", "4"]);
    expect(r.sconosciute).toEqual([]);
    expect(r.sezioni).toHaveLength(3);
  });
  it("classi: segnala quelle sconosciute", () => {
    const r = interpretaClassi(["3", "2", "6A", "prima", { a: 1 }]);
    expect(r.classi).toEqual(["3"]);
    expect(r.sconosciute).toHaveLength(4);
  });
  it("disciplina e tipo: maiuscole/minuscole e sinonimi", () => {
    expect(interpretaDisciplina("informatica")).toBe("INFORMATICA");
    expect(interpretaDisciplina("Sistemi e Reti")).toBe("SISTEMI");
    expect(interpretaDisciplina("tpsit")).toBe("TPSIT");
    expect(interpretaDisciplina("Matematica")).toBeNull();
    expect(interpretaTipo("Ricerca con presentazione")).toBe("ricerca-presentazione");
    expect(interpretaTipo("WORD")).toBe("ricerca-word");
    expect(interpretaTipo("esercizio_teorico")).toBe("esercizio-teorico");
    expect(interpretaTipo("compito")).toBeNull();
  });
});

describe("validaFile", () => {
  it("accetta un file corretto", () => {
    const r = validaFile({ attivita: [base] });
    expect(r.ok).toBe(true);
    expect(r.errori).toEqual([]);
    expect(r.voci).toHaveLength(1);
    expect(r.voci[0]).toMatchObject({ giorno: 1, disciplina: "INFORMATICA", classi: ["3"] });
  });

  it("accetta anche un elenco senza involucro", () => {
    expect(validaFile([base]).ok).toBe(true);
  });

  it("usa disciplina e classi indicate in cima al file", () => {
    const r = validaFile({
      disciplina: "TPSIT",
      classi: ["4"],
      attivita: [
        { giorno: 2, titolo: "A", tipo: "word", descrizione: "x" },
        { giorno: 3, titolo: "B", tipo: "ppt", descrizione: "y", classi: ["5"], disciplina: "SISTEMI" },
      ],
    });
    expect(r.ok).toBe(true);
    expect(r.voci[0]).toMatchObject({ disciplina: "TPSIT", classi: ["4"] });
    expect(r.voci[1]).toMatchObject({ disciplina: "SISTEMI", classi: ["5"] });
  });

  it("un vecchio file con le sezioni si carica lo stesso, con un avviso", () => {
    const r = validaFile([{ ...base, classi: ["3A", "3B", "3C"] }]);
    expect(r.ok).toBe(true);
    expect(r.voci[0].classi).toEqual(["3"]);
    expect(r.avvisi[0].messaggio).toMatch(/sezioni/);
  });

  it("due attività per sezioni diverse della stessa classe ora sono un doppione", () => {
    const r = validaFile([
      { ...base, classi: ["3A"] },
      { ...base, classi: ["3B"], titolo: "Altra" },
    ]);
    expect(r.ok).toBe(false);
    expect(r.errori[0].messaggio).toMatch(/Doppione/);
  });

  it("la descrizione può essere un elenco di righe", () => {
    const r = validaFile([{ ...base, descrizione: ["## Titolo", "", "riga due"] }]);
    expect(r.voci[0].descrizione).toBe("## Titolo\n\nriga due");
  });

  it("segnala i campi mancanti o sbagliati, con il numero della voce", () => {
    const r = validaFile({
      attivita: [
        base,
        { giorno: 25, classi: ["2"], disciplina: "STORIA", titolo: " ", tipo: "boh", descrizione: "" },
      ],
    });
    expect(r.ok).toBe(false);
    expect(r.voci).toEqual([]); // con errori non si pubblica nulla
    const campi = r.errori.filter((e) => e.voce === 2).map((e) => e.campo);
    expect(campi).toEqual(expect.arrayContaining(["giorno", "classi", "disciplina", "titolo", "tipo", "descrizione"]));
  });

  it("rifiuta i doppioni per la stessa classe, disciplina e giorno", () => {
    const r = validaFile([base, { ...base, classi: ["tutte"], titolo: "Altro" }]);
    expect(r.ok).toBe(false);
    expect(r.errori[0].messaggio).toMatch(/Doppione/);
  });

  it("giorno: accetta \"5\", rifiuta 0, 25, 1.5", () => {
    expect(validaFile([{ ...base, giorno: "5" }]).voci[0].giorno).toBe(5);
    for (const giorno of [0, 25, 1.5, "x", null]) {
      expect(validaFile([{ ...base, giorno }]).ok).toBe(false);
    }
  });

  it("link: solo indirizzi http/https", () => {
    expect(validaFile([{ ...base, link: "https://teams.microsoft.com/l/x" }]).ok).toBe(true);
    expect(validaFile([{ ...base, link: "javascript:alert(1)" }]).ok).toBe(false);
    expect(validaFile([{ ...base, link: "non un link" }]).ok).toBe(false);
  });

  it("campi sconosciuti: avviso, non errore", () => {
    const r = validaFile([{ ...base, punti: 10 }]);
    expect(r.ok).toBe(true);
    expect(r.avvisi).toHaveLength(1);
  });

  it("rifiuta contenuti che non sono un elenco di attività", () => {
    for (const dati of [null, 42, "ciao", {}, { attivita: {} }, { attivita: [] }, [1, 2]]) {
      expect(validaFile(dati).ok).toBe(false);
    }
  });
});

describe("applica / esporta", () => {
  const ora = "2026-11-27T10:00:00.000Z";
  const file1 = validaFile({ attivita: [{ ...base, classi: ["tutte"] }] }).voci;
  const file2 = validaFile({
    attivita: [
      { ...base, classi: ["3"], titolo: "Versione nuova" },
      { ...base, giorno: 2, classi: ["4"], disciplina: "SISTEMI" },
    ],
  }).voci;

  it("unisci: aggiorna le caselle del file e lascia intatte le altre", () => {
    const a = applica(null, file1, "unisci", ora);
    expect(a.nuove).toBe(3);
    const b = applica(a.documento, file2, "unisci", ora);
    expect(b.nuove).toBe(1);
    expect(b.aggiornate).toBe(1);
    expect(trova(b.documento, "3", "INFORMATICA", 1)?.titolo).toBe("Versione nuova");
    expect(trova(b.documento, "4", "INFORMATICA", 1)?.titolo).toBe("Contatore di regali");
    expect(trova(b.documento, "4", "SISTEMI", 2)).not.toBeNull();
  });

  it("sostituisci: resta solo il contenuto del file", () => {
    const a = applica(null, file1, "unisci", ora);
    const b = applica(a.documento, file2, "sostituisci", ora);
    expect(Object.keys(b.documento.voci).sort()).toEqual(
      [chiave("3", "INFORMATICA", 1), chiave("4", "SISTEMI", 2)].sort(),
    );
    expect(b.rimosse).toBe(2);
  });

  it("esporta raggruppa le classi e il risultato si può ricaricare identico", () => {
    const a = applica(null, file1, "unisci", ora);
    const fuori = esporta(a.documento);
    expect(fuori.attivita).toHaveLength(1);
    expect(fuori.attivita[0].classi).toEqual(["3", "4", "5"]);
    const dentro = validaFile(JSON.parse(JSON.stringify(fuori)));
    expect(dentro.ok).toBe(true);
    expect(applica(null, dentro.voci, "sostituisci", ora).documento.voci).toEqual(a.documento.voci);
  });
});

describe("disciplineConfigurate", () => {
  const ora = "2026-11-27T10:00:00.000Z";

  it("archivio vuoto: nessuna disciplina per nessuna classe", () => {
    expect(disciplineConfigurate(null)).toEqual({ "3": [], "4": [], "5": [] });
  });

  it("per ogni classe elenca solo le discipline che hanno attività", () => {
    const voci = validaFile([
      { ...base, classi: ["3"], disciplina: "TPSIT" },
      { ...base, classi: ["3", "4"], disciplina: "INFORMATICA" },
      { ...base, giorno: 9, classi: ["4"], disciplina: "SISTEMI" },
    ]).voci;
    const doc = applica(null, voci, "sostituisci", ora).documento;
    expect(disciplineConfigurate(doc)).toEqual({
      "3": ["INFORMATICA", "TPSIT"], // sempre nell'ordine INFORMATICA, SISTEMI, TPSIT
      "4": ["INFORMATICA", "SISTEMI"],
      "5": [],
    });
  });

  it("ignora eventuali voci salvate con il vecchio formato (3A, 3B…)", () => {
    const doc = { versione: 1 as const, aggiornato: ora, voci: { "3A|INFORMATICA|1": { titolo: "x", descrizione: "y", tipo: "esercizio" as const } } };
    expect(disciplineConfigurate(doc)).toEqual({ "3": [], "4": [], "5": [] });
  });
});

describe("spiegaErroreJson", () => {
  it("indica riga e colonna quando possibile", () => {
    const testo = '{\n  "attivita": [\n    { "giorno": 1, }\n  ]\n}';
    try {
      JSON.parse(testo);
      throw new Error("doveva fallire");
    } catch (e) {
      expect(spiegaErroreJson(testo, e)).toMatch(/JSON valido/);
    }
  });
});

describe("caselle scherzo", () => {
  const scherzo = { giorno: 6, classi: ["tutte"], disciplina: "INFORMATICA", tipo: "scherzo" };

  it("bastano giorno, classi e disciplina: titolo e descrizione sono facoltativi", () => {
    const r = validaFile([scherzo]);
    expect(r.ok).toBe(true);
    expect(r.voci[0]).toMatchObject({ tipo: "scherzo", scherzo: "casuale", titolo: "", descrizione: "" });
  });

  it("accetta una variante precisa, la finta notizia e il messaggio finale", () => {
    const r = validaFile([{ ...scherzo, scherzo: "Finta Verifica", titolo: "Verifica a sorpresa", descrizione: "Ci siete cascati?" }]);
    expect(r.ok).toBe(true);
    expect(r.voci[0]).toMatchObject({ scherzo: "finta-verifica", titolo: "Verifica a sorpresa", descrizione: "Ci siete cascati?" });
  });

  it("rifiuta una variante inesistente elencando quelle valide", () => {
    const r = validaFile([{ ...scherzo, scherzo: "torta-in-faccia" }]);
    expect(r.ok).toBe(false);
    expect(r.errori[0].messaggio).toMatch(/grinch/);
  });

  it("foto: nomi normalizzati, senza doppioni; valori non validi rifiutati", () => {
    const r = validaFile([{ ...scherzo, foto: ["Palma.png", "schiavo", "palma"] }]);
    expect(r.voci[0].foto).toEqual(["palma", "schiavo"]);
    expect(validaFile([{ ...scherzo, foto: ["../../etc/passwd", 42] }]).ok).toBe(false);
  });

  it("consegna e link non servono: ignorati con un avviso", () => {
    const r = validaFile([{ ...scherzo, consegna: "file", link: "https://example.com" }]);
    expect(r.ok).toBe(true);
    expect(r.voci[0].consegna).toBeUndefined();
    expect(r.avvisi).toHaveLength(1);
  });

  it("i campi degli scherzi su un'attività normale vengono ignorati con un avviso", () => {
    const r = validaFile([{ ...base, scherzo: "grinch", foto: ["palma"] }]);
    expect(r.ok).toBe(true);
    expect(r.voci[0].scherzo).toBeUndefined();
    expect(r.voci[0].foto).toBeUndefined();
    expect(r.avvisi).toHaveLength(2);
  });

  it("un'attività normale richiede ancora titolo e descrizione", () => {
    const r = validaFile([{ giorno: 1, classi: ["3"], disciplina: "TPSIT", tipo: "esercizio" }]);
    expect(r.ok).toBe(false);
    expect(r.errori.map((e) => e.campo)).toEqual(expect.arrayContaining(["titolo", "descrizione"]));
  });

  it("si salva, si esporta e si ricarica identica; conta come attività della disciplina", () => {
    const voci = validaFile([{ ...scherzo, scherzo: "grinch", foto: ["palma"], descrizione: "Buon riposo" }]).voci;
    const doc = applica(null, voci, "sostituisci", "2026-11-27T10:00:00.000Z").documento;
    expect(trova(doc, "4", "INFORMATICA", 6)).toMatchObject({ tipo: "scherzo", scherzo: "grinch", foto: ["palma"] });
    expect(disciplineConfigurate(doc)["5"]).toEqual(["INFORMATICA"]);
    const ricaricato = validaFile(JSON.parse(JSON.stringify(esporta(doc))));
    expect(ricaricato.ok).toBe(true);
    expect(applica(null, ricaricato.voci, "sostituisci", "2026-11-27T10:00:00.000Z").documento.voci).toEqual(doc.voci);
  });
});
