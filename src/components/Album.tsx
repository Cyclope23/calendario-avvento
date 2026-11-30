"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ascolta, useSoloTocco } from "@/lib/cliente";
import { riscatta, scopri, SEGRETI, SEGRETI_DA_TELEFONO, useSegretiTrovati } from "@/lib/segreti";

type ConPermesso = typeof DeviceMotionEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

/**
 * Album dei segreti: una medaglia per ogni easter egg trovato.
 * Il pulsante compare solo dopo la prima scoperta (è a sua volta un piccolo segreto).
 */
export default function Album() {
  const trovati = useSegretiTrovati();
  const tocco = useSoloTocco();
  const [aperto, setAperto] = useState(false);
  const [codice, setCodice] = useState("");
  const [esito, setEsito] = useState<string | null>(null);
  const [sensore, setSensore] = useState<string | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => ascolta("album", () => setAperto(true)), []);

  useEffect(() => {
    const d = dialogo.current;
    if (aperto && d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
    };
  }, [aperto]);

  const invia = async (e: FormEvent) => {
    e.preventDefault();
    if (!codice.trim()) return;
    setEsito("Controllo…");
    setEsito(await riscatta(codice));
    setCodice("");
  };

  // Su iPhone il sensore di movimento va autorizzato con un tocco esplicito.
  const chiedeSensore =
    typeof window !== "undefined" &&
    typeof DeviceMotionEvent !== "undefined" &&
    typeof (DeviceMotionEvent as ConPermesso).requestPermission === "function";

  const attivaSensore = async () => {
    try {
      const risposta = await (DeviceMotionEvent as ConPermesso).requestPermission?.();
      setSensore(risposta === "granted" ? "Sensore attivo: ora prova ad agitare il telefono." : "Permesso negato.");
    } catch {
      setSensore("Sensore non disponibile su questo dispositivo.");
    }
  };

  if (!trovati.length && !aperto) return null;
  const tutti = trovati.length === SEGRETI.length;

  return (
    <>
      <button type="button" className="album-bottone" onClick={() => setAperto(true)} aria-label="Apri l'album dei segreti">
        <span aria-hidden="true">{tutti ? "🏆" : "🏅"}</span> {trovati.length}/{SEGRETI.length}
      </button>

      {aperto && (
        <dialog
          ref={dialogo}
          className="album"
          aria-labelledby="titolo-album"
          onClose={(e) => {
            if (!e.currentTarget.open) setAperto(false);
          }}
          onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        >
          <div className="album-foglio">
            <button type="button" className="album-chiudi" onClick={() => dialogo.current?.close()} aria-label="Chiudi">
              ✕
            </button>
            <h2 id="titolo-album">Album dei segreti</h2>
            <p className="album-conta">
              {tutti ? (
                <>Li hai trovati tutti: sei ufficialmente <b>Capo Elfo Hacker</b>. 🏆</>
              ) : (
                <>
                  Hai trovato <b>{trovati.length}</b> segreti su {SEGRETI.length}. Gli indizi sono vaghi apposta.
                </>
              )}
            </p>
            {tocco && !tutti && (
              <p className="album-consiglio">
                <span aria-hidden="true">💻</span> Da telefono ne puoi trovare al massimo <b>{SEGRETI_DA_TELEFONO}</b>. Per
                quelli segnati con ⌨️ serve un computer con una tastiera vera.
              </p>
            )}

            <ul className="album-medaglie">
              {SEGRETI.map((s) => {
                const trovato = trovati.includes(s.id);
                return (
                  <li key={s.id} data-trovato={trovato || undefined}>
                    <span aria-hidden="true">{trovato ? s.icona : "❔"}</span>
                    <b>
                      {trovato ? s.nome : "???"}
                      {tocco && s.tastiera && !trovato && (
                        <span className="album-tastiera" title="Serve una tastiera" aria-label="(serve una tastiera)">
                          {" "}⌨️
                        </span>
                      )}
                    </b>
                    <small>{s.indizio}</small>
                  </li>
                );
              })}
            </ul>

            <form className="album-codice" onSubmit={invia}>
              <label htmlFor="codice-segreto">Hai trovato un codice in giro?</label>
              <div>
                <input
                  id="codice-segreto"
                  value={codice}
                  onChange={(e) => setCodice(e.target.value)}
                  placeholder="CODICE-SEGRETO"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  maxLength={40}
                />
                <button type="submit">Riscatta</button>
              </div>
              {esito && <p role="status">{esito}</p>}
            </form>

            {chiedeSensore && !trovati.includes("scuoti") && (
              <p className="album-sensore">
                <button type="button" onClick={attivaSensore}>
                  📱 Attiva il sensore di movimento
                </button>{" "}
                {sensore}
              </p>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}

/** Comodità per gli altri componenti: registra il segreto e basta. */
export { scopri };
