"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import {
  CLASSI,
  DISCIPLINE,
  GIORNI,
  INFO_CLASSI,
  INFO_DISCIPLINE,
  percorsoCalendario,
  SCHERZI,
  TIPI,
  type Disciplina,
  type TipoAttivita,
  type TipoScherzo,
} from "@/lib/config";
import stili from "./ConsoleAdmin.module.css";

interface Sessione {
  autenticato: boolean;
  configurazione: "ok" | "assente" | "corta";
  lunghezzaMinima: number;
}

interface VoceElenco {
  classe: string;
  disciplina: Disciplina;
  giorno: number;
  titolo: string;
  tipo: TipoAttivita;
  scherzo?: string | null;
}

/** Nome leggibile della variante di scherzo ("casuale" = scelta automatica). */
function nomeScherzo(v: string | null | undefined): string {
  return v && v in SCHERZI ? SCHERZI[v as TipoScherzo].nome : "scelta casuale";
}

interface Dati {
  archivio: "file" | "blob" | "redis";
  scrivibile: boolean;
  aggiornato: string | null;
  totale: number;
  voci: VoceElenco[];
  tempo: {
    oraServer: number;
    anno: number;
    annoForzato: boolean;
    iniziato: boolean;
    sbloccati: number;
    oggi: number | null;
    inizio: number;
    simulato: boolean;
  };
}

interface Problema {
  voce: number | null;
  campo?: string;
  messaggio: string;
}

interface VoceAnteprima {
  indice: number;
  giorno: number;
  disciplina: Disciplina;
  classi: string[];
  titolo: string;
  tipo: TipoAttivita;
  consegna: string | null;
  link: string | null;
  scherzo?: string | null;
  descrizioneHtml: string;
}

interface Esito {
  ok: boolean;
  errori: Problema[];
  avvisi: Problema[];
  caselle?: number;
  voci: VoceAnteprima[];
}

const dataOra = new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Rome" });

async function chiama<T>(url: string, opzioni?: RequestInit): Promise<{ ok: boolean; stato: number; dati: T }> {
  const r = await fetch(url, { cache: "no-store", ...opzioni });
  let dati: unknown = null;
  try {
    dati = await r.json();
  } catch {
    /* risposta senza corpo JSON */
  }
  return { ok: r.ok, stato: r.status, dati: dati as T };
}

const invioJson = (metodo: string, corpo: unknown): RequestInit => ({
  method: metodo,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(corpo),
});

/* ================================= radice ================================= */

export default function ConsoleAdmin() {
  const [sessione, setSessione] = useState<Sessione | null>(null);

  const verifica = useCallback(async () => {
    const r = await chiama<Sessione>("/api/admin/sessione");
    setSessione(r.dati ?? { autenticato: false, configurazione: "ok", lunghezzaMinima: 8 });
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void verifica(), 0);
    return () => clearTimeout(t);
  }, [verifica]);

  return (
    <main className={stili.pagina}>
      <header className={stili.testata}>
        <p className={stili.sopra}>Console docenti</p>
        <h1>Officina degli Elfi</h1>
        <Link href="/">← Torna al calendario</Link>
      </header>

      {!sessione ? (
        <p className={stili.attesa}>Controllo l&rsquo;accesso…</p>
      ) : sessione.autenticato ? (
        <Pannello onUscita={verifica} />
      ) : (
        <Accesso sessione={sessione} onEntrato={verifica} />
      )}
    </main>
  );
}

/* ================================= accesso ================================= */

function Accesso({ sessione, onEntrato }: { sessione: Sessione; onEntrato: () => void }) {
  const [password, setPassword] = useState("");
  const [errore, setErrore] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);

  const entra = async (e: FormEvent) => {
    e.preventDefault();
    setAttesa(true);
    setErrore(null);
    const r = await chiama<{ messaggio?: string }>("/api/admin/sessione", invioJson("POST", { password }));
    setAttesa(false);
    if (r.ok) onEntrato();
    else setErrore(r.dati?.messaggio ?? "Accesso non riuscito.");
  };

  if (sessione.configurazione !== "ok") {
    return (
      <section className={stili.scheda}>
        <h2>Console non ancora attiva</h2>
        <p>
          {sessione.configurazione === "assente"
            ? "Manca la password di amministrazione."
            : `La password di amministrazione è troppo corta (minimo ${sessione.lunghezzaMinima} caratteri).`}
        </p>
        <p>
          Imposta la variabile d&rsquo;ambiente <code>ADMIN_PASSWORD</code> (in locale: file <code>.env.local</code>; su
          Vercel: Settings → Environment Variables) e riavvia l&rsquo;applicazione.
        </p>
      </section>
    );
  }

  return (
    <form className={`${stili.scheda} ${stili.accesso}`} onSubmit={entra}>
      <h2>Accesso riservato</h2>
      <label htmlFor="password">Password docenti</label>
      <input
        id="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        autoFocus
        required
      />
      {errore && (
        <p className={stili.errore} role="alert">
          {errore}
        </p>
      )}
      <button type="submit" className={stili.primario} disabled={attesa || !password}>
        {attesa ? "Verifico…" : "Entra"}
      </button>
    </form>
  );
}

/* ================================= pannello ================================= */

function Pannello({ onUscita }: { onUscita: () => void }) {
  const [dati, setDati] = useState<Dati | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [messaggio, setMessaggio] = useState<string | null>(null);
  const [cella, setCella] = useState<VoceElenco | null>(null);

  const aggiorna = useCallback(async () => {
    const r = await chiama<Dati & { messaggio?: string }>("/api/admin/attivita");
    if (r.stato === 401) {
      onUscita();
      return;
    }
    if (!r.ok) {
      setErrore(r.dati?.messaggio ?? "Impossibile leggere l'archivio.");
      return;
    }
    setErrore(null);
    setDati(r.dati);
  }, [onUscita]);

  useEffect(() => {
    const t = setTimeout(() => void aggiorna(), 0);
    return () => clearTimeout(t);
  }, [aggiorna]);

  const esci = async () => {
    await chiama("/api/admin/sessione", { method: "DELETE" });
    onUscita();
  };

  const svuota = async () => {
    if (!window.confirm("Eliminare TUTTE le attività caricate? L'operazione non si può annullare.")) return;
    const r = await chiama<{ rimosse?: number; messaggio?: string }>("/api/admin/attivita", invioJson("DELETE", { tutto: true }));
    setMessaggio(r.ok ? `Archivio svuotato (${r.dati.rimosse} caselle eliminate).` : (r.dati?.messaggio ?? "Errore."));
    void aggiorna();
  };

  return (
    <>
      {errore && (
        <p className={stili.errore} role="alert">
          {errore}
        </p>
      )}
      {messaggio && (
        <p className={stili.successo} role="status">
          {messaggio}{" "}
          <button type="button" onClick={() => setMessaggio(null)} aria-label="Chiudi il messaggio">
            ✕
          </button>
        </p>
      )}

      {dati && <Stato dati={dati} />}

      <Caricamento
        scrivibile={dati?.scrivibile ?? true}
        onPubblicato={(testo) => {
          setMessaggio(testo);
          void aggiorna();
        }}
      />

      {dati && <Copertura dati={dati} onCella={setCella} />}
      {dati && <Anteprima />}
      <FotoDocenti scrivibile={dati?.scrivibile ?? true} />
      <ModeraFama />

      <section className={stili.scheda}>
        <h2>Copie e pulizia</h2>
        <div className={stili.azioni}>
          <a className={stili.secondario} href="/api/admin/esporta">
            ⬇ Scarica tutte le attività (JSON)
          </a>
          <a className={stili.secondario} href="/esempio-attivita.json" download>
            ⬇ Scarica un file di esempio
          </a>
          <button type="button" className={stili.pericolo} onClick={svuota} disabled={!dati?.totale}>
            🗑 Svuota tutto
          </button>
          <button type="button" className={stili.secondario} onClick={esci}>
            Esci
          </button>
        </div>
      </section>

      <Guida />

      {cella && (
        <DettaglioCella
          voce={cella}
          onChiudi={() => setCella(null)}
          onEliminata={() => {
            setCella(null);
            setMessaggio(`Attività eliminata: classe ${cella.classe} · ${cella.disciplina} · giorno ${cella.giorno}.`);
            void aggiorna();
          }}
        />
      )}
    </>
  );
}

/* ================================= stato ================================= */

function Stato({ dati }: { dati: Dati }) {
  const t = dati.tempo;
  return (
    <section className={stili.stato} aria-label="Stato del server">
      <div>
        <span>Ora del server</span>
        <b>{dataOra.format(new Date(t.oraServer))}</b>
        {t.simulato && <em>orologio simulato (solo sviluppo)</em>}
      </div>
      <div>
        <span>Edizione</span>
        <b>Dicembre {t.anno}</b>
        <em>{t.annoForzato ? "fissata con ANNO_CALENDARIO" : "calcolata in automatico"}</em>
      </div>
      <div>
        <span>Caselle sbloccate</span>
        <b>
          {t.sbloccati} / {GIORNI}
        </b>
        <em>{t.iniziato ? (t.oggi ? `oggi: casella ${t.oggi}` : "calendario completo") : `si parte il 1° dicembre ${t.anno}`}</em>
      </div>
      <div>
        <span>Attività caricate</span>
        <b>{dati.totale}</b>
        <em>{dati.aggiornato ? `ultimo salvataggio: ${dataOra.format(new Date(dati.aggiornato))}` : "nessuna"}</em>
      </div>
      <div data-allarme={!dati.scrivibile || undefined}>
        <span>Archivio</span>
        <b>{dati.archivio === "redis" ? "Redis (Upstash)" : dati.archivio === "blob" ? "Vercel Blob" : "File sul server"}</b>
        <em>{dati.scrivibile ? "pronto" : "NON scrivibile: serve un database Redis"}</em>
      </div>
    </section>
  );
}

/* ================================= caricamento ================================= */

function Caricamento({ scrivibile, onPubblicato }: { scrivibile: boolean; onPubblicato: (messaggio: string) => void }) {
  const [file, setFile] = useState<{ nome: string; testo: string } | null>(null);
  const [esito, setEsito] = useState<Esito | null>(null);
  const [modo, setModo] = useState<"unisci" | "sostituisci">("unisci");
  const [attesa, setAttesa] = useState(false);
  const [errore, setErrore] = useState<string | null>(null);
  const [sopra, setSopra] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  const controlla = async (f: File) => {
    setErrore(null);
    setEsito(null);
    if (f.size > 2 * 1024 * 1024) {
      setErrore("Il file supera i 2 MB.");
      return;
    }
    const testo = await f.text();
    setFile({ nome: f.name, testo });
    setAttesa(true);
    const r = await chiama<Esito & { messaggio?: string }>(
      "/api/admin/carica",
      invioJson("POST", { testo, modo: "unisci", pubblica: false }),
    );
    setAttesa(false);
    if (!r.ok || !r.dati) setErrore(r.dati?.messaggio ?? "Controllo non riuscito.");
    else setEsito(r.dati);
  };

  const pubblica = async () => {
    if (!file) return;
    if (
      modo === "sostituisci" &&
      !window.confirm("Sostituire TUTTE le attività esistenti con quelle di questo file?")
    ) {
      return;
    }
    setAttesa(true);
    setErrore(null);
    const r = await chiama<{
      ok?: boolean;
      pubblicato?: boolean;
      nuove?: number;
      aggiornate?: number;
      rimosse?: number;
      totale?: number;
      messaggio?: string;
      errori?: Problema[];
    }>("/api/admin/carica", invioJson("POST", { testo: file.testo, modo, pubblica: true }));
    setAttesa(false);
    if (r.ok && r.dati?.pubblicato) {
      const d = r.dati;
      onPubblicato(
        `Pubblicato “${file.nome}”: ${d.nuove} nuove, ${d.aggiornate} aggiornate` +
          (d.rimosse ? `, ${d.rimosse} rimosse` : "") +
          `. Totale in archivio: ${d.totale} caselle.`,
      );
      setFile(null);
      setEsito(null);
      if (campo.current) campo.current.value = "";
    } else {
      setErrore(r.dati?.messaggio ?? "Pubblicazione non riuscita: ricontrolla il file.");
    }
  };

  const alRilascio = (e: DragEvent) => {
    e.preventDefault();
    setSopra(false);
    const f = e.dataTransfer.files?.[0];
    if (f) void controlla(f);
  };

  return (
    <section className={stili.scheda}>
      <h2>Carica le attività</h2>
      <p className={stili.nota}>
        Scegli un file <code>.json</code>: viene prima <b>controllato</b> e mostrato in anteprima; nulla è pubblicato
        finché non premi «Pubblica». Gli studenti vedranno ogni attività solo dal giorno indicato.
      </p>

      <label
        className={stili.zona}
        data-sopra={sopra || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setSopra(true);
        }}
        onDragLeave={() => setSopra(false)}
        onDrop={alRilascio}
      >
        <input
          ref={campo}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void controlla(f);
          }}
        />
        <span aria-hidden="true">📂</span>
        <b>{file ? file.nome : "Trascina qui il file JSON"}</b>
        <small>{file ? "clicca per sceglierne un altro" : "oppure clicca per sceglierlo"}</small>
      </label>

      {attesa && <p className={stili.attesa}>Un attimo…</p>}
      {errore && (
        <p className={stili.errore} role="alert">
          {errore}
        </p>
      )}

      {esito && !esito.ok && (
        <div className={stili.rapporto} data-esito="errore" role="alert">
          <h3>
            ✋ {esito.errori.length} {esito.errori.length === 1 ? "errore" : "errori"}: il file non può essere pubblicato
          </h3>
          <ul>
            {esito.errori.map((p, i) => (
              <li key={i}>
                {p.voce !== null && <b>Attività n. {p.voce} — </b>}
                {p.messaggio}
              </li>
            ))}
          </ul>
        </div>
      )}

      {esito?.ok && (
        <div className={stili.rapporto} data-esito="ok">
          <h3>
            ✅ File corretto: {esito.voci.length} attività → {esito.caselle} caselle
          </h3>

          {esito.avvisi.length > 0 && (
            <ul className={stili.avvisi}>
              {esito.avvisi.map((p, i) => (
                <li key={i}>
                  ⚠️ {p.voce !== null && <b>Attività n. {p.voce} — </b>}
                  {p.messaggio}
                </li>
              ))}
            </ul>
          )}

          <div className={stili.anteprime}>
            {esito.voci.map((v) => (
              <details key={v.indice}>
                <summary>
                  <span className={stili.giorno}>{v.giorno}</span>
                  <span>
                    <b>{v.titolo || `Casella scherzo: ${nomeScherzo(v.scherzo)}`}</b>
                    <small>
                      {INFO_DISCIPLINE[v.disciplina].nome} · {v.classi.map((c) => INFO_CLASSI[c].ordinale).join(", ")} ·{" "}
                      {TIPI[v.tipo].icona}{" "}
                      {TIPI[v.tipo].etichetta}
                    </small>
                  </span>
                </summary>
                <div className={stili.carta}>
                  {v.tipo === "scherzo" && (
                    <p className={stili.notaScherzo}>
                      🃏 <b>Casella scherzo — {nomeScherzo(v.scherzo)}.</b> Lo studente vede prima la finta notizia
                      {v.titolo ? <> («{v.titolo}»)</> : null}, poi «Scherzetto! Giorno libero»
                      {v.descrizioneHtml ? " seguito dal messaggio qui sotto." : "."} Provala dall&rsquo;anteprima del calendario.
                    </p>
                  )}
                  <div className="prosa" dangerouslySetInnerHTML={{ __html: v.descrizioneHtml }} />
                  <p className={stili.consegna}>
                    <b>Cosa consegnare:</b> {v.consegna ?? TIPI[v.tipo].output}
                    {v.link && (
                      <>
                        {" · "}
                        <a href={v.link} target="_blank" rel="noopener noreferrer">
                          link di consegna
                        </a>
                      </>
                    )}
                  </p>
                </div>
              </details>
            ))}
          </div>

          <fieldset className={stili.modo}>
            <legend>Come pubblicare</legend>
            <label>
              <input type="radio" name="modo" checked={modo === "unisci"} onChange={() => setModo("unisci")} />
              <span>
                <b>Aggiungi / aggiorna</b>
                <small>Tocca solo le caselle presenti nel file. Le attività dei colleghi restano dove sono.</small>
              </span>
            </label>
            <label>
              <input type="radio" name="modo" checked={modo === "sostituisci"} onChange={() => setModo("sostituisci")} />
              <span>
                <b>Sostituisci tutto</b>
                <small>Cancella ogni attività esistente e tiene solo questo file.</small>
              </span>
            </label>
          </fieldset>

          <button type="button" className={stili.primario} onClick={pubblica} disabled={attesa || !scrivibile}>
            {scrivibile ? "Pubblica" : "Archivio non configurato"}
          </button>
        </div>
      )}
    </section>
  );
}

/* ================================= copertura ================================= */

function Copertura({ dati, onCella }: { dati: Dati; onCella: (v: VoceElenco) => void }) {
  const mappa = useMemo(() => {
    const m = new Map<string, VoceElenco>();
    for (const v of dati.voci) m.set(`${v.classe}|${v.disciplina}|${v.giorno}`, v);
    return m;
  }, [dati.voci]);

  const giorni = Array.from({ length: GIORNI }, (_, i) => i + 1);

  return (
    <section className={stili.scheda}>
      <h2>Cosa è stato caricato</h2>
      <p className={stili.nota}>
        Ogni pallino è un&rsquo;attività: cliccalo per vederla com&rsquo;è impaginata (o eliminarla). Le colonne dorate
        sono i giorni già visibili agli studenti. Una disciplina compare tra le scelte degli studenti solo se ha almeno
        un&rsquo;attività per quella classe.
      </p>
      <div className={stili.scorri}>
        <table className={stili.griglia}>
          <thead>
            <tr>
              <th scope="col">Classe</th>
              <th scope="col">Disciplina</th>
              {giorni.map((g) => (
                <th key={g} scope="col" data-sbloccato={g <= dati.tempo.sbloccati || undefined}>
                  {g}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CLASSI.flatMap((classe) =>
              DISCIPLINE.map((disciplina, i) => (
                <tr key={`${classe}-${disciplina}`} data-primo={i === 0 || undefined}>
                  {i === 0 && (
                    <th scope="rowgroup" rowSpan={DISCIPLINE.length} className={stili.classe}>
                      {INFO_CLASSI[classe].ordinale}
                    </th>
                  )}
                  <th scope="row">{INFO_DISCIPLINE[disciplina].nome}</th>
                  {giorni.map((g) => {
                    const v = mappa.get(`${classe}|${disciplina}|${g}`);
                    return (
                      <td key={g} data-sbloccato={g <= dati.tempo.sbloccati || undefined}>
                        {v ? (
                          <button
                            type="button"
                            data-scherzo={v.tipo === "scherzo" || undefined}
                            title={`${g} dicembre — ${v.tipo === "scherzo" ? "🃏 scherzo: " + nomeScherzo(v.scherzo) : v.titolo}`}
                            aria-label={`Classe ${classe}, ${disciplina}, giorno ${g}: ${v.titolo}`}
                            onClick={() => onCella(v)}
                          />
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ================================= dettaglio cella ================================= */

function DettaglioCella({
  voce,
  onChiudi,
  onEliminata,
}: {
  voce: VoceElenco;
  onChiudi: () => void;
  onEliminata: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [consegna, setConsegna] = useState<string | null>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    const q = new URLSearchParams({
      classe: voce.classe,
      disciplina: voce.disciplina,
      giorno: String(voce.giorno),
      anteprima: "tutto",
    });
    let vivo = true;
    void chiama<{ attivita: { descrizioneHtml: string; consegna: string | null } | null }>(`/api/attivita?${q}`).then(
      (r) => {
        if (!vivo) return;
        setHtml(r.dati?.attivita?.descrizioneHtml ?? "<p>Attività non trovata.</p>");
        setConsegna(r.dati?.attivita?.consegna ?? null);
      },
    );
    return () => {
      vivo = false;
      if (d?.open) d.close();
    };
  }, [voce]);

  const elimina = async () => {
    if (!window.confirm(`Eliminare l'attività del giorno ${voce.giorno} per la classe ${voce.classe} · ${voce.disciplina}?`)) return;
    const r = await chiama("/api/admin/attivita", invioJson("DELETE", voce));
    if (r.ok) onEliminata();
  };

  return (
    <dialog
      ref={dialogo}
      className={stili.dettaglio}
      onClose={(e) => {
        if (!e.currentTarget.open) onChiudi();
      }}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <article className={stili.carta}>
        <p className={stili.consegna}>
          {voce.giorno} dicembre · classe {INFO_CLASSI[voce.classe].ordinale} · {INFO_DISCIPLINE[voce.disciplina].nome} · {TIPI[voce.tipo].icona}{" "}
          {TIPI[voce.tipo].etichetta}
        </p>
        <h2>{voce.titolo}</h2>
        {voce.tipo === "scherzo" && (
          <p className={stili.notaScherzo}>
            🃏 <b>Casella scherzo — {nomeScherzo(voce.scherzo)}.</b> Per vederla in azione apri l&rsquo;anteprima del
            calendario e clicca la casella del giorno {voce.giorno}.
          </p>
        )}
        {html === null ? <p>Carico…</p> : <div className="prosa" dangerouslySetInnerHTML={{ __html: html }} />}
        <p className={stili.consegna}>
          <b>Cosa consegnare:</b> {consegna ?? TIPI[voce.tipo].output}
        </p>
        <div className={stili.azioni}>
          <button type="button" className={stili.pericolo} onClick={elimina}>
            🗑 Elimina questa attività
          </button>
          <button type="button" className={stili.secondario} onClick={() => dialogo.current?.close()}>
            Chiudi
          </button>
        </div>
      </article>
    </dialog>
  );
}

/* ================================= anteprima calendario ================================= */

function Anteprima() {
  const [classe, setClasse] = useState(CLASSI[0]);
  const [disciplina, setDisciplina] = useState<Disciplina>(DISCIPLINE[0]);
  const [quando, setQuando] = useState("tutto");

  return (
    <section className={stili.scheda}>
      <h2>Guarda il calendario come uno studente</h2>
      <p className={stili.nota}>
        Simula un giorno qualsiasi per controllare l&rsquo;aspetto delle attività prima che escano. L&rsquo;anteprima
        funziona solo con il tuo accesso da docente: per gli studenti quel parametro non ha alcun effetto.
      </p>
      <div className={stili.azioni}>
        <label>
          Classe
          <select value={classe} onChange={(e) => setClasse(e.target.value)}>
            {CLASSI.map((c) => (
              <option key={c} value={c}>
                {INFO_CLASSI[c].nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Disciplina
          <select value={disciplina} onChange={(e) => setDisciplina(e.target.value as Disciplina)}>
            {DISCIPLINE.map((d) => (
              <option key={d} value={d}>
                {INFO_DISCIPLINE[d].nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Simula
          <select value={quando} onChange={(e) => setQuando(e.target.value)}>
            <option value="tutto">Tutte le caselle aperte</option>
            <option value="prima">Prima dell&rsquo;inizio (conto alla rovescia)</option>
            {Array.from({ length: GIORNI }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                {i + 1} dicembre
              </option>
            ))}
            <option value="natale">Giorno di Natale</option>
          </select>
        </label>
        <a
          className={stili.primario}
          href={`${percorsoCalendario(classe, disciplina)}?anteprima=${quando}`}
          target="_blank"
          rel="noopener"
        >
          Apri l&rsquo;anteprima ↗
        </a>
      </div>
    </section>
  );
}

/* ================================= foto dei docenti ================================= */

function FotoDocenti({ scrivibile }: { scrivibile: boolean }) {
  const [foto, setFoto] = useState<string[] | null>(null);
  const [frasi, setFrasi] = useState<Record<string, string>>({});
  const [salvate, setSalvate] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [attesa, setAttesa] = useState(false);
  const [versione, setVersione] = useState(0); // per ricaricare le miniature dopo una sostituzione
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    void chiama<{ foto?: string[]; frasi?: Record<string, string[]> }>("/api/admin/foto").then((r) => {
      if (!vivo) return;
      setFoto(r.dati?.foto ?? []);
      setFrasi(Object.fromEntries(Object.entries(r.dati?.frasi ?? {}).map(([n, f]) => [n, f.join("\n")])));
    });
    return () => {
      vivo = false;
    };
  }, []);

  const carica = async (elenco: FileList | null) => {
    if (!elenco?.length) return;
    setErrore(null);
    setAttesa(true);
    for (const file of Array.from(elenco)) {
      if (file.size > 1_500_000) {
        setErrore(`«${file.name}» supera 1,5 MB: riducila e riprova.`);
        continue;
      }
      const byte = new Uint8Array(await file.arrayBuffer());
      let binario = "";
      for (let i = 0; i < byte.length; i += 0x8000) binario += String.fromCharCode(...byte.subarray(i, i + 0x8000));
      const r = await chiama<{ foto?: string[]; messaggio?: string }>(
        "/api/admin/foto",
        invioJson("POST", { nome: file.name, dati: btoa(binario) }),
      );
      if (r.ok && r.dati?.foto) setFoto(r.dati.foto);
      else setErrore(`«${file.name}»: ${r.dati?.messaggio ?? "caricamento non riuscito."}`);
    }
    setVersione((v) => v + 1);
    setAttesa(false);
    if (campo.current) campo.current.value = "";
  };

  const elimina = async (nome: string) => {
    if (!window.confirm(`Eliminare la foto «${nome}»?`)) return;
    const r = await chiama<{ foto?: string[] }>("/api/admin/foto", invioJson("DELETE", { nome }));
    if (r.dati?.foto) setFoto(r.dati.foto);
  };

  const salvaFrasi = async (nome: string) => {
    const r = await chiama<{ frasi?: Record<string, string[]> }>(
      "/api/admin/foto",
      invioJson("PUT", { nome, frasi: (frasi[nome] ?? "").split("\n") }),
    );
    setSalvate(r.ok ? nome : null);
    if (!r.ok) setErrore(`Frasi di «${nome}» non salvate.`);
  };

  return (
    <section className={stili.scheda}>
      <h2>Foto dei docenti per le caselle scherzo</h2>
      <p className={stili.nota}>
        Ritagli del volto (meglio in PNG con sfondo trasparente, massimo 1,5 MB): negli scherzi i prof «sbucano» a
        controllare e nel finale compaiono col cappello di Babbo Natale. Il nome del file diventa il nome della foto
        (<code>rossi.png</code> → <code>rossi</code>). Compaiono anche in un easter egg sempre
        attivo (digitando <code>prof</code>): non caricare foto che non vuoi mostrare agli studenti. Le <b>frasi
        celebri</b> compaiono quando uno studente digita il nome della foto sul calendario: il prof sbuca e ne dice una.
      </p>

      {foto && foto.length > 0 && (
        <ul className={stili.foto}>
          {foto.map((nome) => (
            <li key={nome}>
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura servita dall'API docenti */}
              <img src={`/api/admin/foto?nome=${encodeURIComponent(nome)}&v=${versione}`} alt={`Foto ${nome}`} />
              <code>{nome}</code>
              <button type="button" onClick={() => void elimina(nome)} aria-label={`Elimina la foto ${nome}`}>
                ✕
              </button>
              <label>
                Frasi celebri (una per riga)
                <textarea
                  rows={4}
                  maxLength={1300}
                  value={frasi[nome] ?? ""}
                  placeholder={"Avete consegnato su Teams?\nSalvate. Spesso."}
                  onChange={(e) => {
                    setSalvate(null);
                    setFrasi((f) => ({ ...f, [nome]: e.target.value }));
                  }}
                  onBlur={() => void salvaFrasi(nome)}
                />
              </label>
              <small role="status">{salvate === nome ? "✓ salvate" : "\u00a0"}</small>
            </li>
          ))}
        </ul>
      )}
      {foto?.length === 0 && <p className={stili.nota}>Nessuna foto caricata: gli scherzi funzionano lo stesso, senza volti.</p>}

      {errore && (
        <p className={stili.errore} role="alert">
          {errore}
        </p>
      )}

      <label className={stili.secondario}>
        <input
          ref={campo}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          disabled={attesa || !scrivibile}
          onChange={(e) => void carica(e.target.files)}
        />
        {attesa ? "Carico…" : "＋ Aggiungi foto"}
      </label>
    </section>
  );
}

/* ============================== hall of fame ============================== */

interface VoceFama {
  id: string;
  nome: string;
  iniziale: string;
  classe: string;
  quando: number;
  stato: "attesa" | "approvata";
}

function ModeraFama() {
  const [voci, setVoci] = useState<VoceFama[] | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    void chiama<{ voci?: VoceFama[] }>("/api/admin/fama").then((r) => vivo && setVoci(r.dati?.voci ?? []));
    return () => {
      vivo = false;
    };
  }, []);

  const cambia = async (voce: VoceFama, metodo: "PATCH" | "DELETE") => {
    const chi = voce.classe === "docente" ? `Prof. ${voce.nome}` : `${voce.nome} ${voce.iniziale}.`;
    if (metodo === "DELETE" && !window.confirm(`Togliere «${chi}» dalla Hall of Fame?`)) return;
    setErrore(null);
    const r = await chiama<{ voci?: VoceFama[]; messaggio?: string }>("/api/admin/fama", invioJson(metodo, { id: voce.id }));
    if (r.ok && r.dati?.voci) setVoci(r.dati.voci);
    else setErrore(r.dati?.messaggio ?? "Modifica non riuscita.");
  };

  const inAttesa = voci?.filter((v) => v.stato === "attesa") ?? [];
  const approvate = voci?.filter((v) => v.stato === "approvata") ?? [];

  const riga = (v: VoceFama) => (
    <li key={v.id}>
      <b>{v.classe === "docente" ? `Prof. ${v.nome}` : `${v.nome} ${v.iniziale}.`}</b>{" "}
      <span>{v.classe === "docente" ? "docente" : `${v.classe}ª`}</span> <small>{dataOra.format(new Date(v.quando))}</small>
      <span className={stili.famaAzioni}>
        {v.stato === "attesa" && (
          <button type="button" className={stili.primario} onClick={() => void cambia(v, "PATCH")}>
            ✓ Approva
          </button>
        )}
        <button type="button" className={stili.pericolo} onClick={() => void cambia(v, "DELETE")}>
          {v.stato === "attesa" ? "✕ Rifiuta" : "✕ Togli"}
        </button>
      </span>
    </li>
  );

  return (
    <section className={stili.scheda}>
      <h2>Hall of Fame</h2>
      <p className={stili.nota}>
        Chi completa l&rsquo;album dei segreti (con le prove verificate dal server: forno acceso con la ricetta e codice
        del tesoro riscattato) può lasciare nome, iniziale del cognome e classe. Il nome compare su{" "}
        <a href="/hall-of-fame" target="_blank">
          /hall-of-fame
        </a>{" "}
        solo dopo la vostra approvazione.
      </p>
      {errore && (
        <p className={stili.errore} role="alert">
          {errore}
        </p>
      )}
      {voci === null && <p className={stili.nota}>Carico…</p>}
      {voci && (
        <>
          <h3>In attesa ({inAttesa.length})</h3>
          {inAttesa.length ? <ul className={stili.fama}>{inAttesa.map(riga)}</ul> : <p className={stili.nota}>Nessuna iscrizione da approvare.</p>}
          <h3>Approvati ({approvate.length})</h3>
          {approvate.length ? <ul className={stili.fama}>{approvate.map(riga)}</ul> : <p className={stili.nota}>Ancora nessuno.</p>}
        </>
      )}
    </section>
  );
}

/* ================================= guida ================================= */

const ESEMPIO = `{
  "disciplina": "INFORMATICA",
  "classi": ["3"],
  "attivita": [
    {
      "giorno": 1,
      "titolo": "Il contatore di regali",
      "tipo": "esercizio-pratico",
      "descrizione": [
        "## Obiettivo",
        "Scrivi un programma **C++** che conti i regali.",
        "",
        "\`\`\`cpp",
        "int main() { return 0; }",
        "\`\`\`"
      ],
      "consegna": "File .cpp + schermata dell'esecuzione"
    },
    {
      "giorno": 2,
      "classi": ["4", "5"],
      "disciplina": "TPSIT",
      "titolo": "Storia di Internet",
      "tipo": "ricerca-presentazione",
      "descrizione": "Prepara **5 slide** su ARPANET."
    }
  ]
}`;

function Guida() {
  return (
    <section className={stili.scheda}>
      <details className={stili.guida}>
        <summary>
          <h2>Com&rsquo;è fatto il file JSON</h2>
        </summary>
        <pre>{ESEMPIO}</pre>
        <table>
          <tbody>
            <tr>
              <th>giorno</th>
              <td>Numero da 1 a 24: il giorno di dicembre in cui la casella si apre.</td>
            </tr>
            <tr>
              <th>classi</th>
              <td>
                Una o più classi: <code>&quot;3&quot;</code>, <code>&quot;4&quot;</code>, <code>&quot;5&quot;</code>{" "}
                (terze, quarte, quinte). Scorciatoia: <code>&quot;tutte&quot;</code>.
              </td>
            </tr>
            <tr>
              <th>disciplina</th>
              <td>
                <code>INFORMATICA</code>, <code>SISTEMI</code> oppure <code>TPSIT</code>. Gli studenti vedono solo
                le discipline che hanno attività per la loro classe.
              </td>
            </tr>
            <tr>
              <th>titolo</th>
              <td>Titolo dell&rsquo;attività.</td>
            </tr>
            <tr>
              <th>tipo</th>
              <td>
                {(Object.keys(TIPI) as TipoAttivita[]).map((t, i) => (
                  <span key={t}>
                    {i > 0 && ", "}
                    <code>{t}</code>
                  </span>
                ))}
                .
              </td>
            </tr>
            <tr>
              <th>descrizione</th>
              <td>
                Testo in <b>Markdown</b> (titoli <code>##</code>, <code>**grassetto**</code>, elenchi, tabelle, blocchi
                di codice). Può essere un testo unico oppure un elenco di righe, più comodo da scrivere.
              </td>
            </tr>
            <tr>
              <th>scherzo</th>
              <td>
                Solo con <code>&quot;tipo&quot;: &quot;scherzo&quot;</code> (casella scherzo: finta brutta notizia, poi
                «Giorno libero»). Valori: <code>casuale</code>
                {(Object.keys(SCHERZI) as TipoScherzo[]).map((s) => (
                  <span key={s}>
                    , <code>{s}</code>
                  </span>
                ))}
                . In queste caselle <code>titolo</code> (la finta notizia) e <code>descrizione</code> (messaggio finale)
                sono facoltativi.
              </td>
            </tr>
            <tr>
              <th>foto</th>
              <td>
                Solo per le caselle scherzo, facoltativo: quali foto dei docenti far comparire, es.{" "}
                <code>[&quot;rossi&quot;, &quot;bianchi&quot;]</code>. Se manca, compaiono tutte quelle caricate.
              </td>
            </tr>
            <tr>
              <th>consegna</th>
              <td>Facoltativo: cosa deve consegnare lo studente.</td>
            </tr>
            <tr>
              <th>link</th>
              <td>Facoltativo: indirizzo del compito su Teams (compare il pulsante «Apri la consegna»).</td>
            </tr>
          </tbody>
        </table>
        <p className={stili.nota}>
          <code>disciplina</code> e <code>classi</code> scritti in cima al file valgono per tutte le attività che non li
          ripetono. Per la stessa classe, disciplina e giorno può esistere una sola attività.
        </p>
      </details>
    </section>
  );
}
