import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Redis finto in memoria: stessi metodi usati dall'app, niente rete. */
const finto = vi.hoisted(() => ({
  testi: new Map<string, string>(),
  tabelle: new Map<string, Map<string, string>>(),
  guasto: false,
  chiamate: 0,
}));

vi.mock("@upstash/redis", () => {
  class Redis {
    constructor(public opzioni: Record<string, unknown>) {}
    private controlla() {
      finto.chiamate++;
      if (finto.guasto) throw new Error("ECONNREFUSED");
    }
    async get(chiave: string) {
      this.controlla();
      return finto.testi.get(chiave) ?? null;
    }
    async set(chiave: string, valore: string) {
      this.controlla();
      finto.testi.set(chiave, valore);
      return "OK";
    }
    async hkeys(chiave: string) {
      this.controlla();
      return [...(finto.tabelle.get(chiave)?.keys() ?? [])];
    }
    async hget(chiave: string, campo: string) {
      this.controlla();
      return finto.tabelle.get(chiave)?.get(campo) ?? null;
    }
    async hset(chiave: string, campi: Record<string, string>) {
      this.controlla();
      const tabella = finto.tabelle.get(chiave) ?? new Map<string, string>();
      for (const [campo, valore] of Object.entries(campi)) tabella.set(campo, valore);
      finto.tabelle.set(chiave, tabella);
      return Object.keys(campi).length;
    }
    async hdel(chiave: string, campo: string) {
      this.controlla();
      return finto.tabelle.get(chiave)?.delete(campo) ? 1 : 0;
    }
  }
  return { Redis };
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5, 6]);

function conRedis() {
  vi.stubEnv("KV_REST_API_URL", "https://finto.upstash.io");
  vi.stubEnv("KV_REST_API_TOKEN", "gettone-finto");
}

/** Cartella dati usa e getta: le prove non devono MAI toccare la vera cartella data/. */
let cartellaProva = "";

beforeEach(() => {
  vi.resetModules(); // ogni prova riparte senza cache in memoria
  cartellaProva = mkdtempSync(path.join(tmpdir(), "avvento-prova-"));
  vi.stubEnv("AVVENTO_DATA_DIR", cartellaProva);
  finto.testi.clear();
  finto.tabelle.clear();
  finto.guasto = false;
  finto.chiamate = 0;
  vi.stubEnv("KV_REST_API_URL", "");
  vi.stubEnv("KV_REST_API_TOKEN", "");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  vi.stubEnv("VERCEL", "");
});

afterEach(() => {
  rmSync(cartellaProva, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("scelta dell'archivio", () => {
  it("senza variabili usa il file locale", async () => {
    const { tipoArchivio } = await import("./archivio");
    expect(tipoArchivio()).toBe("file");
  });

  it("con il solo token Blob usa il Blob", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_finto");
    const { tipoArchivio } = await import("./archivio");
    expect(tipoArchivio()).toBe("blob");
  });

  it("Redis vince sul Blob quando ci sono entrambi", async () => {
    conRedis();
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_finto");
    const { tipoArchivio } = await import("./archivio");
    expect(tipoArchivio()).toBe("redis");
  });

  it("accetta anche i nomi UPSTASH_REDIS_REST_*", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://finto.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "gettone-finto");
    const { tipoArchivio } = await import("./archivio");
    expect(tipoArchivio()).toBe("redis");
  });

  it("su Vercel Redis rende l'archivio scrivibile", async () => {
    vi.stubEnv("VERCEL", "1");
    const senza = await import("./archivio");
    expect(senza.archivioScrivibile()).toBe(false);
    conRedis();
    expect(senza.archivioScrivibile()).toBe(true);
  });
});

describe("attività su Redis", () => {
  beforeEach(conRedis);

  it("archivio mai scritto: documento vuoto", async () => {
    const { leggiArchivio } = await import("./archivio");
    expect((await leggiArchivio()).voci).toEqual({});
  });

  it("ciò che si salva si rilegge, ed è JSON sotto una chiave sola", async () => {
    const { leggiArchivio, modificaArchivio } = await import("./archivio");
    const voce = { titolo: "Prova", descrizione: "Testo", tipo: "esercizio-pratico" as const };
    await modificaArchivio((doc) => ({
      documento: { ...doc, aggiornato: "2026-12-08T10:00:00.000Z", voci: { "3|INFORMATICA|1": voce } },
      risultato: null,
    }));

    expect((await leggiArchivio()).voci["3|INFORMATICA|1"]).toEqual(voce);
    const salvato = JSON.parse(finto.testi.get("calendario-avvento:attivita") ?? "null");
    expect(salvato.voci["3|INFORMATICA|1"].titolo).toBe("Prova");
  });

  it("le letture ravvicinate usano la cache: una sola chiamata a Redis", async () => {
    const { leggiArchivio } = await import("./archivio");
    await leggiArchivio();
    await leggiArchivio();
    await leggiArchivio();
    expect(finto.chiamate).toBe(1);
  });

  it("se Redis non risponde l'errore è un ErroreArchivio (503), non un 500 muto", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    finto.guasto = true;
    const { ErroreArchivio, leggiArchivio } = await import("./archivio");
    await expect(leggiArchivio()).rejects.toBeInstanceOf(ErroreArchivio);
  });

  it("contenuto non JSON: archivio danneggiato", async () => {
    finto.testi.set("calendario-avvento:attivita", "{non è json");
    const { leggiArchivio } = await import("./archivio");
    await expect(leggiArchivio()).rejects.toThrow(/danneggiato/);
  });
});

describe("foto e frasi su Redis", () => {
  beforeEach(conRedis);

  it("salva, elenca, rilegge ed elimina una foto", async () => {
    const { elencaFoto, eliminaFoto, leggiFoto, salvaFoto } = await import("./foto");
    expect(await elencaFoto()).toEqual([]);

    await salvaFoto("rossi", PNG);
    expect(await elencaFoto()).toEqual(["rossi"]);
    const letta = await leggiFoto("rossi");
    expect(letta?.tipo).toBe("image/png");
    expect([...(letta?.dati ?? [])]).toEqual([...PNG]);

    expect(await eliminaFoto("rossi")).toBe(true);
    expect(await elencaFoto()).toEqual([]);
    expect(await leggiFoto("rossi")).toBeNull();
  });

  it("salva e rilegge le frasi di un docente", async () => {
    const { leggiFrasi, salvaFrasi } = await import("./foto");
    expect(await leggiFrasi()).toEqual({});
    await salvaFrasi("rossi", ["Silenzio!", "  "]);
    vi.resetModules(); // un'altra istanza del server, senza cache
    const altra = await import("./foto");
    expect(await altra.leggiFrasi()).toEqual({ rossi: ["Silenzio!"] });
  });
});

describe("Hall of Fame su Redis", () => {
  beforeEach(conRedis);

  it("parte vuota e conserva le iscrizioni", async () => {
    const { leggiFama, modificaFama, nuovaVoce } = await import("./fama");
    expect(await leggiFama()).toEqual([]);
    const voce = nuovaVoce("Giulia", "R", "3", 1_800_000_000_000);
    await modificaFama((voci) => ({ voci: [...voci, voce], risultato: null }));
    expect(await leggiFama()).toEqual([voce]);
  });
});
