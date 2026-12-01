"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ascolta, scriviMemoria, useMemoria, useSoloTocco } from "@/lib/cliente";
import { CLASSI, INFO_CLASSI } from "@/lib/config";
import { OBBLIGATORI, obbligatoriTrovati, riscatta, scopri, SEGRETI, SEGRETI_DA_TELEFONO, useSegretiTrovati } from "@/lib/segreti";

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
  const fatti = obbligatoriTrovati(trovati);
  const totale = OBBLIGATORI.length;
  const tutti = fatti === totale;

  return (
    <>
      <button type="button" className="album-bottone" onClick={() => setAperto(true)} aria-label="Apri l'album dei segreti">
        <span aria-hidden="true">{tutti ? "🏆" : "🏅"}</span> {fatti}/{totale}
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
                  Hai trovato <b>{fatti}</b> segreti su {totale}. Gli indizi sono vaghi apposta.
                  Completa l&rsquo;album per entrare nella <Link href="/hall-of-fame">Hall of Fame</Link> 🏆
                </>
              )}
            </p>
            <p className="album-nota-bonus">
              Le medaglie <b>bonus 📱</b> si trovano solo con il telefono in mano: non servono per completare
              l&rsquo;album né per la Hall of Fame.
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
                      {s.bonus && <span className="album-bonus"> bonus 📱</span>}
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

            {tutti && <IscrizioneFama medaglie={trovati} />}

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

const CHIAVE_FAMA = "avvento:fama";

/** Album completo: lo studente lascia nome, iniziale e classe. Il server controlla le prove e i docenti approvano. */
function IscrizioneFama({ medaglie }: { medaglie: string[] }) {
  const inviata = useMemoria(CHIAVE_FAMA);
  const [nome, setNome] = useState("");
  const [iniziale, setIniziale] = useState("");
  const [classe, setClasse] = useState("");
  const docente = classe === "docente";
  const [esito, setEsito] = useState<{ ok: boolean; testo: string } | null>(null);
  const [attesa, setAttesa] = useState(false);

  const invia = async (e: FormEvent) => {
    e.preventDefault();
    setAttesa(true);
    setEsito(null);
    try {
      const r = await fetch("/api/fama", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, iniziale, classe, medaglie }),
      });
      const dati = (await r.json()) as { ok?: boolean; messaggio?: string; firma?: string };
      setEsito({ ok: !!dati.ok, testo: dati.messaggio ?? "Qualcosa è andato storto: riprova." });
      if (dati.ok) scriviMemoria(CHIAVE_FAMA, dati.firma ?? nome);
    } catch {
      setEsito({ ok: false, testo: "Server non raggiungibile: riprova tra poco." });
    } finally {
      setAttesa(false);
    }
  };

  return (
    <section className="album-fama" aria-labelledby="titolo-fama">
      <h3 id="titolo-fama">
        <span aria-hidden="true">🏆</span> Entra nella Hall of Fame
      </h3>
      {inviata && !esito ? (
        <p>
          Iscrizione inviata come <b>{inviata}</b>: il nome compare appena un docente lo approva.{" "}
          <Link href="/hall-of-fame">Guarda la Hall of Fame</Link>
        </p>
      ) : (
        <>
          <p>
            Hai trovato tutto: lascia il tuo nome. Solo il nome di battesimo e l&rsquo;iniziale del cognome; compare dopo
            l&rsquo;approvazione di un docente.
          </p>
          <form onSubmit={invia}>
            <label>
              {docente ? "Cognome" : "Nome"}
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                maxLength={20}
                required
                autoComplete={docente ? "family-name" : "given-name"}
                placeholder={docente ? "Palma" : "Giulia"}
              />
            </label>
            {!docente && (
              <label>
                Iniziale del cognome
                <input value={iniziale} onChange={(e) => setIniziale(e.target.value.slice(0, 1))} maxLength={1} required placeholder="R" />
              </label>
            )}
            <label>
              Classe
              <select value={classe} onChange={(e) => setClasse(e.target.value)} required>
                <option value="">—</option>
                {CLASSI.map((c) => (
                  <option key={c} value={c}>
                    {INFO_CLASSI[c].ordinale}
                  </option>
                ))}
                <option value="docente">Docente</option>
              </select>
            </label>
            <button type="submit" disabled={attesa}>
              {attesa ? "Invio…" : "Iscrivimi"}
            </button>
          </form>
        </>
      )}
      {esito && (
        <p role="status" data-ok={esito.ok || undefined}>
          {esito.testo} {esito.ok && <Link href="/hall-of-fame">Guarda la Hall of Fame</Link>}
        </p>
      )}
    </section>
  );
}

/** Comodità per gli altri componenti: registra il segreto e basta. */
export { scopri };
