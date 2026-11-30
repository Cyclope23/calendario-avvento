import { describe, expect, it } from "vitest";
import { chiaveForno, fornoAperto, inEsadecimale, nuovoTokenForno, ricetta, ricettaGiusta, scadenzaForno } from "./forno";
import { creaTokenFino } from "./sessione";

describe("ricetta del forno (casella 25)", () => {
  it("legge i due ingredienti dalla variabile, altrimenti usa quella di riserva", () => {
    expect(ricetta("noce-moscata")).toEqual(["NOCE", "MOSCATA"]);
    expect(ricetta(" miele  vaniglia ")).toEqual(["MIELE", "VANIGLIA"]);
    expect(ricetta(undefined)).toEqual(["CANNELLA", "ZENZERO"]);
    expect(ricetta("uno-due-tre")).toEqual(["CANNELLA", "ZENZERO"]);
  });

  it("accetta maiuscole, minuscole e separatori diversi, ma non l'ordine inverso", () => {
    const attesa: [string, string] = ["CANNELLA", "ZENZERO"];
    expect(ricettaGiusta("cannella-zenzero", attesa)).toBe(true);
    expect(ricettaGiusta("  Cannella  Zenzero ", attesa)).toBe(true);
    expect(ricettaGiusta("CANNELLA_ZENZERO", attesa)).toBe(true);
    expect(ricettaGiusta("zenzero-cannella", attesa)).toBe(false);
    expect(ricettaGiusta("cannella", attesa)).toBe(false);
    expect(ricettaGiusta(42, attesa)).toBe(false);
    expect(ricettaGiusta("x".repeat(200), attesa)).toBe(false);
  });

  it("cifra il secondo ingrediente in byte esadecimali", () => {
    expect(inEsadecimale("ZENZERO")).toBe("5a 45 4e 5a 45 52 4f");
  });
});

describe("apertura della casella 25", () => {
  const anno = 2026;
  const vigilia = Date.parse("2026-12-24T20:00:00+01:00");
  const natale = Date.parse("2026-12-25T00:00:00+01:00");

  it("dal 25 dicembre è aperta per tutti, senza cookie", () => {
    expect(fornoAperto(vigilia, anno, null)).toBe(false);
    expect(fornoAperto(natale, anno, null)).toBe(true);
  });

  it("prima di Natale si apre solo con un cookie firmato valido", () => {
    expect(fornoAperto(vigilia, anno, nuovoTokenForno(anno))).toBe(true);
    expect(fornoAperto(vigilia, anno, "9999999999999.falso")).toBe(false);
    // firmato con un'altra ricetta: non vale
    const altro = creaTokenFino(chiaveForno(["MIELE", "VANIGLIA"]), scadenzaForno(anno));
    expect(fornoAperto(vigilia, anno, altro)).toBe(false);
  });

  it("lo sblocco anticipato scade alla fine delle feste", () => {
    expect(scadenzaForno(anno)).toBe(Date.parse("2027-01-07T00:00:00+01:00"));
  });
});
