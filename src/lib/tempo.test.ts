import { describe, expect, it } from "vitest";
import {
  annoEdizione,
  giornoSbloccato,
  istanteAnteprima,
  istanteSblocco,
  statoTempo,
} from "./tempo";

const t = (iso: string) => Date.parse(iso);

describe("istanteSblocco", () => {
  it("la casella 1 si apre alla mezzanotte italiana del 1° dicembre", () => {
    expect(istanteSblocco(2026, 1)).toBe(t("2026-11-30T23:00:00Z"));
  });
  it("la casella 24 si apre alla mezzanotte italiana del 24 dicembre", () => {
    expect(istanteSblocco(2026, 24)).toBe(t("2026-12-23T23:00:00Z"));
  });
});

describe("annoEdizione", () => {
  it("in autunno vale l'anno in corso", () => {
    expect(annoEdizione(t("2026-11-27T09:00:00+01:00"))).toBe(2026);
    expect(annoEdizione(t("2026-09-01T00:30:00+02:00"))).toBe(2026);
  });
  it("da gennaio ad agosto resta l'edizione precedente", () => {
    expect(annoEdizione(t("2027-01-07T08:00:00+01:00"))).toBe(2026);
    expect(annoEdizione(t("2027-08-31T23:00:00+02:00"))).toBe(2026);
  });
  it("a capodanno conta l'ora italiana, non UTC", () => {
    // 31 dic 23:30 UTC = 1 gen 00:30 in Italia → edizione ancora 2026
    expect(annoEdizione(t("2026-12-31T23:30:00Z"))).toBe(2026);
    // 31 ago 22:30 UTC = 1 set 00:30 in Italia → nuova edizione
    expect(annoEdizione(t("2027-08-31T22:30:00Z"))).toBe(2027);
  });
  it("ANNO_CALENDARIO forza l'edizione, valori assurdi vengono ignorati", () => {
    expect(annoEdizione(t("2027-11-01T10:00:00Z"), "2026")).toBe(2026);
    expect(annoEdizione(t("2026-11-01T10:00:00Z"), "abc")).toBe(2026);
    expect(annoEdizione(t("2026-11-01T10:00:00Z"), "")).toBe(2026);
  });
});

describe("statoTempo", () => {
  it("prima del 1° dicembre: niente aperto, conto alla rovescia", () => {
    const s = statoTempo(t("2026-11-27T10:00:00+01:00"), 2026);
    expect(s.iniziato).toBe(false);
    expect(s.sbloccati).toBe(0);
    expect(s.oggi).toBeNull();
    expect(s.prossimoSblocco).toBe(istanteSblocco(2026, 1));
    expect(s.natale).toBe(false);
  });

  it("un secondo prima della mezzanotte è ancora tutto chiuso", () => {
    const s = statoTempo(t("2026-11-30T23:59:59+01:00"), 2026);
    expect(s.iniziato).toBe(false);
    expect(s.sbloccati).toBe(0);
  });

  it("alla mezzanotte italiana del 1° dicembre si apre la prima casella", () => {
    const s = statoTempo(t("2026-12-01T00:00:00+01:00"), 2026);
    expect(s.iniziato).toBe(true);
    expect(s.sbloccati).toBe(1);
    expect(s.oggi).toBe(1);
    expect(s.prossimoSblocco).toBe(istanteSblocco(2026, 2));
  });

  it("le caselle passate restano aperte, quelle future chiuse", () => {
    const adesso = t("2026-12-10T08:15:00+01:00");
    const s = statoTempo(adesso, 2026);
    expect(s.sbloccati).toBe(10);
    expect(s.oggi).toBe(10);
    expect(giornoSbloccato(1, adesso, 2026)).toBe(true);
    expect(giornoSbloccato(10, adesso, 2026)).toBe(true);
    expect(giornoSbloccato(11, adesso, 2026)).toBe(false);
    expect(giornoSbloccato(24, adesso, 2026)).toBe(false);
  });

  it("il 24 dicembre è tutto aperto e non c'è un prossimo sblocco", () => {
    const s = statoTempo(t("2026-12-24T18:00:00+01:00"), 2026);
    expect(s.sbloccati).toBe(24);
    expect(s.oggi).toBe(24);
    expect(s.prossimoSblocco).toBeNull();
    expect(s.natale).toBe(false);
  });

  it("a Natale: tutto aperto, nessuna casella 'di oggi'", () => {
    const s = statoTempo(t("2026-12-25T09:00:00+01:00"), 2026);
    expect(s.sbloccati).toBe(24);
    expect(s.oggi).toBeNull();
    expect(s.natale).toBe(true);
  });

  it("dopo l'Epifania non è più Natale ma resta tutto aperto", () => {
    const s = statoTempo(t("2027-01-10T09:00:00+01:00"), 2026);
    expect(s.sbloccati).toBe(24);
    expect(s.natale).toBe(false);
  });
});

describe("giornoSbloccato", () => {
  const adesso = t("2026-12-24T23:00:00+01:00");
  it("rifiuta giorni fuori intervallo o non interi", () => {
    for (const g of [0, -1, 25, 31, 1.5, NaN, Infinity]) {
      expect(giornoSbloccato(g, adesso, 2026)).toBe(false);
    }
  });
});

describe("istanteAnteprima", () => {
  it("simula un giorno preciso", () => {
    const s = statoTempo(istanteAnteprima(2026, "7")!, 2026);
    expect(s.oggi).toBe(7);
    expect(s.sbloccati).toBe(7);
  });
  it("'tutto' apre ogni casella, 'prima' mostra il conto alla rovescia", () => {
    expect(statoTempo(istanteAnteprima(2026, "tutto")!, 2026).sbloccati).toBe(24);
    expect(statoTempo(istanteAnteprima(2026, "prima")!, 2026).iniziato).toBe(false);
    expect(statoTempo(istanteAnteprima(2026, "natale")!, 2026).natale).toBe(true);
  });
  it("valori non validi vengono ignorati", () => {
    for (const v of ["", "0", "25", "ieri", "5; DROP TABLE", null, undefined]) {
      expect(istanteAnteprima(2026, v)).toBeNull();
    }
  });
});
