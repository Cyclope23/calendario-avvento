import { describe, expect, it } from "vitest";
import { CODICE_CALCOLATO, indizioCodificato, rispondiCaccia, segretoDelCodice, TAPPA_3 } from "./caccia";

describe("caccia al tesoro", () => {
  it("il codice della tappa 4 è davvero la somma ASCII di NATALE in esadecimale", () => {
    const somma = [..."NATALE"].reduce((n, c) => n + c.charCodeAt(0), 0);
    expect(somma).toBe(437);
    expect(somma.toString(16)).toBe(CODICE_CALCOLATO);
  });

  it("l'intestazione è base64 valido e in soli caratteri ASCII", () => {
    const codificato = indizioCodificato();
    expect(codificato).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(Buffer.from(codificato, "base64").toString("utf8")).toBe(TAPPA_3);
  });

  it("guida passo passo: corpo mancante, parola sbagliata, parola giusta, codice", () => {
    expect(rispondiCaccia(null, "X").stato).toBe(400);
    expect(rispondiCaccia("renna", "X").stato).toBe(400);
    expect(rispondiCaccia({ parola: "slitta" }, "X").stato).toBe(422);
    expect(rispondiCaccia({ parola: " Renna " }, "X")).toMatchObject({ stato: 200, corpo: { tappa: 4 } });
    expect(rispondiCaccia({ parola: "renna", codice: "437" }, "X").stato).toBe(422);
    for (const codice of ["1b5", "1B5", "0x1B5", " 0x1b5 "]) {
      expect(rispondiCaccia({ parola: "renna", codice }, "PREMIO")).toMatchObject({ stato: 200, corpo: { tappa: 5, codiceSegreto: "PREMIO" } });
    }
  });

  it("il premio non compare finché non si arriva in fondo", () => {
    for (const dati of [null, {}, { parola: "renna" }, { parola: "renna", codice: "zzz" }]) {
      expect(JSON.stringify(rispondiCaccia(dati, "PREMIO-SEGRETO"))).not.toContain("PREMIO-SEGRETO");
    }
  });

  it("codici dell'album: validi, maiuscole/minuscole indifferenti, sconosciuti rifiutati", () => {
    expect(segretoDelCodice("teiera-418", "T")).toBe("cioccolata");
    expect(segretoDelCodice(" ROBOT-GENTILE ", "T")).toBe("robots");
    expect(segretoDelCodice("sorgente-aperto", "T")).toBe("sorgente");
    expect(segretoDelCodice("tesoro-1b5", "TESORO-1B5")).toBe("caccia");
    expect(segretoDelCodice("TESORO-1B5", "ALTRO-CODICE")).toBeNull();
    expect(segretoDelCodice("a caso", "T")).toBeNull();
    expect(segretoDelCodice(42, "T")).toBeNull();
  });
});
