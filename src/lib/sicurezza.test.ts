import { describe, expect, it } from "vitest";
import { applica } from "./attivita";
import { costruisciStato } from "./calendario";
import { markdownInHtml } from "./markdown";
import { chiaveSessione, confrontaSicuro, creaToken, DURATA_SESSIONE_MS, verificaToken } from "./sessione";
import { statoTempo } from "./tempo";
import { validaFile } from "./validazione";

describe("sessione admin", () => {
  const chiave = chiaveSessione("una-password-lunga");
  const adesso = Date.parse("2026-12-01T08:00:00Z");

  it("un token appena creato è valido", () => {
    expect(verificaToken(chiave, creaToken(chiave, adesso), adesso + 1000)).toBe(true);
  });
  it("scade dopo la durata prevista", () => {
    expect(verificaToken(chiave, creaToken(chiave, adesso), adesso + DURATA_SESSIONE_MS + 1)).toBe(false);
  });
  it("non si può allungare la scadenza a mano", () => {
    const [, firma] = creaToken(chiave, adesso).split(".");
    expect(verificaToken(chiave, `${adesso + 10 * DURATA_SESSIONE_MS}.${firma}`, adesso)).toBe(false);
  });
  it("cambiando password i vecchi token non valgono più", () => {
    expect(verificaToken(chiaveSessione("altra-password"), creaToken(chiave, adesso), adesso)).toBe(false);
  });
  it("rifiuta token malformati", () => {
    for (const t of ["", "abc", ".", "123.", ".abc", "9999999999999.AAAA", null, undefined]) {
      expect(verificaToken(chiave, t, adesso)).toBe(false);
    }
  });
  it("confronto password", () => {
    expect(confrontaSicuro("segreta", "segreta")).toBe(true);
    expect(confrontaSicuro("segreta", "segretA")).toBe(false);
    expect(confrontaSicuro("", "segreta")).toBe(false);
  });
});

describe("stato del calendario: niente contenuti in anticipo", () => {
  const voci = validaFile({
    disciplina: "INFORMATICA",
    classi: ["3"],
    attivita: Array.from({ length: 24 }, (_, i) => ({
      giorno: i + 1,
      titolo: `SEGRETO-${i + 1}`,
      tipo: "esercizio",
      descrizione: `CONTENUTO-${i + 1}`,
    })),
  }).voci;
  const doc = applica(null, voci, "sostituisci", "2026-11-27T10:00:00.000Z").documento;

  it("prima del 1° dicembre lo stato non contiene alcun titolo", () => {
    const stato = costruisciStato(doc, "3", "INFORMATICA", statoTempo(Date.parse("2026-11-30T22:59:59Z"), 2026), null);
    expect(JSON.stringify(stato)).not.toMatch(/SEGRETO|CONTENUTO/);
    expect(stato.caselle.every((c) => !c.aperta)).toBe(true);
  });

  it("il 5 dicembre si vedono solo i titoli 1–5, mai le descrizioni", () => {
    const stato = costruisciStato(doc, "3", "INFORMATICA", statoTempo(Date.parse("2026-12-05T09:00:00+01:00"), 2026), null);
    const json = JSON.stringify(stato);
    expect(json).toMatch(/SEGRETO-5"/);
    expect(json).not.toMatch(/SEGRETO-6"/);
    expect(json).not.toMatch(/SEGRETO-24"/);
    expect(json).not.toMatch(/CONTENUTO/);
    expect(stato.caselle.filter((c) => c.aperta)).toHaveLength(5);
    expect(stato.discipline).toEqual(["INFORMATICA"]);
  });

  it("una classe senza attività ha caselle aperte ma vuote", () => {
    const stato = costruisciStato(doc, "5", "TPSIT", statoTempo(Date.parse("2026-12-02T09:00:00+01:00"), 2026), null);
    expect(stato.caselle[0]).toEqual({ giorno: 1, aperta: true, vuota: true });
    expect(stato.discipline).toEqual([]); // nessuna disciplina configurata per la quinta
  });
});

describe("markdown", () => {
  it("formatta titoli, elenchi, tabelle e codice evidenziato", () => {
    const html = markdownInHtml(
      ["## Obiettivo", "", "- uno", "- due", "", "| a | b |", "|---|---|", "| 1 | 2 |", "", "```cpp", "int main() { return 0; }", "```"].join("\n"),
    );
    expect(html).toContain("<h2>Obiettivo</h2>");
    expect(html).toContain("<li>uno</li>");
    expect(html).toContain("<table>");
    expect(html).toContain('data-linguaggio="cpp"');
    expect(html).toContain("hljs-keyword");
  });

  it("l'HTML scritto nella descrizione non viene mai eseguito", () => {
    const html = markdownInHtml('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[clic](javascript:alert(1))');
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toMatch(/href="javascript:/i);
  });

  it("i link si aprono in una nuova scheda", () => {
    expect(markdownInHtml("[sito](https://example.com)")).toContain('target="_blank" rel="noopener noreferrer"');
  });
});

describe("caselle scherzo: niente anticipazioni", () => {
  const voci = validaFile([
    { giorno: 6, classi: ["3"], disciplina: "INFORMATICA", tipo: "scherzo", scherzo: "grinch", titolo: "FINTA-NOTIZIA", descrizione: "MESSAGGIO-FINALE" },
  ]).voci;
  const doc = applica(null, voci, "sostituisci", "2026-11-27T10:00:00.000Z").documento;

  it("prima del giorno lo stato non dice nemmeno che è uno scherzo", () => {
    const stato = costruisciStato(doc, "3", "INFORMATICA", statoTempo(Date.parse("2026-12-05T23:59:59+01:00"), 2026), null);
    expect(JSON.stringify(stato)).not.toMatch(/scherzo|FINTA|MESSAGGIO/);
  });

  it("il giorno stesso la casella non mostra la finta notizia né il messaggio", () => {
    const stato = costruisciStato(doc, "3", "INFORMATICA", statoTempo(Date.parse("2026-12-06T08:00:00+01:00"), 2026), null);
    expect(stato.caselle[5]).toEqual({ giorno: 6, aperta: true, titolo: "Giorno libero!", tipo: "scherzo" });
    expect(JSON.stringify(stato)).not.toMatch(/FINTA|MESSAGGIO/);
  });
});
