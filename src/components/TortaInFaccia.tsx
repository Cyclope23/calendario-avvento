"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createGame, DEFAULT_NAMES, loadFace, type GameHandle } from "@/lib/torta";
import type { Input } from "@/lib/torta/model";
import stili from "./TortaInFaccia.module.css";

const COMANDI: Record<string, Partial<Input>> = {
  avanti: { forward: 1 },
  indietro: { forward: -1 },
  sinistra: { turn: -1 },
  destra: { turn: 1 },
  lancia: { fire: true },
};

function comandoDi(bersaglio: EventTarget): Partial<Input> | undefined {
  const pulsante = bersaglio instanceof Element ? bersaglio.closest<HTMLElement>("[data-comando]") : null;
  return pulsante ? COMANDI[pulsante.dataset.comando ?? ""] : undefined;
}

/** "rossi" → "Prof. Rossi" */
function nomeProf(file: string): string {
  const base = file.replace(/[_\-.]+/g, " ").trim();
  return `Prof. ${base.replace(/\b\p{L}/gu, (c) => c.toUpperCase())}`;
}

/**
 * Casella 25: «Torta in faccia», il mini FPS del collega (motore in src/lib/torta).
 * I prof hanno il volto delle foto caricate dai docenti nella console; senza foto, volti disegnati.
 */
export default function TortaInFaccia({ onChiudi }: { onChiudi: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const partita = useRef<GameHandle | null>(null);
  const [muto, setMuto] = useState(false);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    document.documentElement.dataset.gioco = "torta";
    return () => {
      delete document.documentElement.dataset.gioco;
      if (d?.open) d.close();
    };
  }, []);

  useEffect(() => {
    let annullato = false;
    let handle: GameHandle | null = null;
    (async () => {
      let nomi: string[] = [];
      try {
        const r = await fetch("/api/foto", { cache: "no-store" });
        if (r.ok) nomi = ((await r.json()) as { foto?: string[] }).foto ?? [];
      } catch {
        /* senza foto si gioca con i volti disegnati */
      }
      const roster = nomi.length
        ? await Promise.all(
            nomi.slice(0, 12).map(async (n) => ({
              name: nomeProf(n),
              face: await loadFace(`/api/foto?nome=${encodeURIComponent(n)}`).catch(() => null),
            })),
          )
        : DEFAULT_NAMES.map((name) => ({ name, face: null }));
      const canvas = tela.current;
      if (annullato || !canvas) return;
      handle = createGame(canvas, roster);
      partita.current = handle;
      setPronto(true);
      canvas.focus();
    })();
    return () => {
      annullato = true;
      handle?.destroy();
      partita.current = null;
    };
  }, []);

  /** Pulsanti a schermo per i telefoni: tenuti premuti muovono, girano o lanciano. */
  const premi = (e: ReactPointerEvent<HTMLDivElement>) => {
    const comando = comandoDi(e.target);
    if (!comando) return;
    e.preventDefault();
    const c = partita.current?.controller;
    if (!c) return;
    c.sfx.resume();
    if (c.model.status !== "playing") c.startOrRestart();
    Object.assign(c.virtual, comando);
  };
  const rilascia = (e: ReactPointerEvent<HTMLDivElement>) => {
    const c = partita.current?.controller;
    const comando = comandoDi(e.target);
    if (!c || !comando) return;
    // ogni comando premuto torna a riposo: 0 per gli assi, false per il lancio
    const riposo = Object.fromEntries(Object.keys(comando).map((k) => [k, k === "fire" ? false : 0]));
    Object.assign(c.virtual, riposo);
  };

  return (
    <dialog
      ref={dialogo}
      className={stili.finestra}
      aria-labelledby="titolo-torta"
      onClose={(e) => {
        // in sviluppo React monta due volte: la chiusura del primo montaggio arriva quando è già riaperta
        if (!e.currentTarget.open) onChiudi();
      }}
    >
      <header className={stili.testata}>
        <h2 id="titolo-torta">
          <span aria-hidden="true">🥧</span> Torta in faccia
        </h2>
        <div className={stili.azioni}>
          <button
            type="button"
            onClick={() => {
              const c = partita.current?.controller;
              if (c) setMuto(c.toggleMute());
            }}
          >
            {muto ? "🔇 Audio spento" : "🔊 Audio acceso"}
          </button>
          <button type="button" className={stili.chiudi} onClick={() => dialogo.current?.close()} aria-label="Chiudi il gioco">
            ✕
          </button>
        </div>
      </header>

      <div className={stili.palco}>
        <canvas
          ref={tela}
          className={stili.schermo}
          tabIndex={0}
          aria-label="Schermo di gioco: lancia torte ai professori"
        />
        {!pronto && <p className={stili.attesa}>Il forno sta sfornando le torte…</p>}
      </div>

      <div
        className={stili.comandi}
        aria-hidden="true"
        onPointerDown={premi}
        onPointerUp={rilascia}
        onPointerOut={rilascia}
        onPointerCancel={rilascia}
      >
        <div className={stili.croce}>
          <button type="button" data-comando="avanti">▲</button>
          <button type="button" data-comando="sinistra">◀</button>
          <button type="button" data-comando="destra">▶</button>
          <button type="button" data-comando="indietro">▼</button>
        </div>
        <button type="button" className={stili.lancia} data-comando="lancia">
          Lancia
        </button>
      </div>

      <p className={stili.istruzioni}>
        <b>WASD</b> o frecce: muovi · <b>mouse</b> o ←→: gira · <b>Spazio</b> o clic: lancia · <b>M</b>: mappa ·{" "}
        <b>Esc</b>: esci. Ogni prof regge 3 torte; se ti raggiunge perdi un punto di condotta. Sotto il 6… bocciato!
      </p>
    </dialog>
  );
}
