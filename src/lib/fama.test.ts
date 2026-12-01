import { describe, expect, it } from "vitest";
import { ID_OBBLIGATORI } from "./elenco-segreti";
import {
  albumCompleto,
  cacciaVerificata,
  chiaveCaccia,
  firma,
  giaIscritto,
  nuovaVoce,
  nuovoTokenCaccia,
  validaIscrizione,
  vociPubbliche,
  type VoceFama,
} from "./fama";
import { creaTokenFino } from "./sessione";

describe("iscrizione alla Hall of Fame", () => {
  it("accetta nome, iniziale e classe e li ripulisce", () => {
    expect(validaIscrizione({ nome: "  giulia  ", iniziale: "r.", classe: "4" })).toEqual({
      ok: true,
      nome: "Giulia",
      iniziale: "R",
      classe: "4",
    });
    expect(validaIscrizione({ nome: "anna maria", iniziale: "d", classe: "3" })).toMatchObject({ nome: "Anna Maria" });
    expect(validaIscrizione({ nome: "niccolò", iniziale: "Ç", classe: "5" })).toMatchObject({ nome: "Niccolò", iniziale: "Ç" });
  });

  it("i docenti si firmano con il solo cognome: «Prof. Palma»", () => {
    const esito = validaIscrizione({ nome: "palma", iniziale: "", classe: "docente" });
    expect(esito).toEqual({ ok: true, nome: "Palma", iniziale: "", classe: "docente" });
    expect(esito.ok && firma(esito)).toBe("Prof. Palma");
    expect(firma({ nome: "Giulia", iniziale: "R", classe: "4" })).toBe("Giulia R.");
    expect(validaIscrizione({ nome: "Prof. Palma", iniziale: "", classe: "docente" }).ok).toBe(false);
  });

  it("rifiuta cognomi interi, simboli, HTML e classi inesistenti", () => {
    expect(validaIscrizione({ nome: "Giulia", iniziale: "Rossi", classe: "4" }).ok).toBe(false);
    expect(validaIscrizione({ nome: "<script>", iniziale: "R", classe: "4" }).ok).toBe(false);
    expect(validaIscrizione({ nome: "G", iniziale: "R", classe: "4" }).ok).toBe(false);
    expect(validaIscrizione({ nome: "x".repeat(21), iniziale: "R", classe: "4" }).ok).toBe(false);
    expect(validaIscrizione({ nome: "Giulia", iniziale: "R", classe: "2" }).ok).toBe(false);
    expect(validaIscrizione(null).ok).toBe(false);
  });

  it("chiede tutte le medaglie obbligatorie, non il bonus del telefono", () => {
    expect(albumCompleto([...ID_OBBLIGATORI])).toBe(true);
    expect(ID_OBBLIGATORI).not.toContain("scuoti");
    expect(albumCompleto(ID_OBBLIGATORI.slice(1))).toBe(false);
    expect(albumCompleto("tutte")).toBe(false);
  });

  it("riconosce chi è già iscritto e mostra al pubblico solo i nomi approvati, in ordine di arrivo", () => {
    const a: VoceFama = { ...nuovaVoce("Giulia", "R", "4", 2000), stato: "approvata" };
    const b: VoceFama = { ...nuovaVoce("Marco", "B", "5", 1000), stato: "approvata" };
    const c = nuovaVoce("Luca", "T", "3", 500);
    expect(giaIscritto([a, b, c], "giulia", "r", "4")).toBe(true);
    expect(giaIscritto([a, b, c], "Giulia", "R", "5")).toBe(false);
    expect(vociPubbliche([a, b, c])).toEqual([
      { nome: "Marco", iniziale: "B", classe: "5", quando: 1000 },
      { nome: "Giulia", iniziale: "R", classe: "4", quando: 2000 },
    ]);
  });
});

describe("prova della caccia al tesoro", () => {
  const adesso = Date.parse("2026-12-10T10:00:00+01:00");
  const scadenza = Date.parse("2027-01-07T00:00:00+01:00");

  it("vale solo se firmata dal server con il codice del tesoro attuale e non scaduta", () => {
    expect(cacciaVerificata(nuovoTokenCaccia(scadenza), adesso)).toBe(true);
    expect(cacciaVerificata(nuovoTokenCaccia(scadenza), scadenza + 1)).toBe(false);
    expect(cacciaVerificata(creaTokenFino(chiaveCaccia("ALTRO-CODICE"), scadenza), adesso)).toBe(false);
    expect(cacciaVerificata(undefined, adesso)).toBe(false);
  });
});
