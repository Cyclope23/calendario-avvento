"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { leggiMemoria, scriviMemoria, useMovimentoRidotto } from "@/lib/cliente";
import {
  INFO_CLASSI,
  INFO_DISCIPLINE,
  SORPRESE,
  TIPI,
  type Disciplina,
  type TipoAttivita,
  type TipoScherzo,
} from "@/lib/config";
import stili from "./FinestraAttivita.module.css";
import Scherzo from "./Scherzo";

interface Attivita {
  titolo: string;
  tipo: TipoAttivita;
  descrizioneHtml: string;
  consegna: string | null;
  link: string | null;
  /** Presenti solo per le caselle scherzo. */
  scherzo?: TipoScherzo;
  foto?: string[];
}

type Fase =
  | { tipo: "attesa" }
  | { tipo: "pronta"; attivita: Attivita }
  | { tipo: "vuota" }
  | { tipo: "errore"; messaggio: string };

const GIORNI_LIBERI = [
  "Oggi nessuna attività per questa disciplina. Cioccolata calda e riposo: ordine del Polo Nord.",
  "Casella vuota! Gli elfi oggi sono in assemblea sindacale. Goditi la pausa.",
  "Niente compiti qui dentro. Dai un'occhiata alle altre discipline, però.",
  "Giorno libero: il miglior algoritmo, a volte, è non fare nulla.",
];

interface Props {
  classe: string;
  disciplina: Disciplina;
  giorno: number;
  anteprima: string | null;
  /** Distanza (in px) tra il centro della casella cliccata e il centro dello schermo. */
  origine: { dx: number; dy: number } | null;
  onChiudi: () => void;
  onRifiuto: (messaggio: string) => void;
}

const AL_CENTRO = { opacity: 1, scale: 1, x: 0, y: 0, rotate: 0 };

/** Scherzi già visti su questo dispositivo: alla riapertura si mostra subito il finale. */
function scherziVisti(): string[] {
  try {
    const v: unknown = JSON.parse(leggiMemoria("avvento:scherzi-visti") ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Emoji animata (Google Noto, CC BY 4.0); con "riduci movimento" resta quella statica. */
function Adesivo({ giorno, className }: { giorno: number; className: string }) {
  const sorpresa = SORPRESE[giorno - 1];
  return (
    <span className={className} aria-hidden="true">
      <span>{sorpresa.emoji}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- WebP animata: next/image la renderebbe statica */}
      <img src={`/emoji/${sorpresa.codice}.webp`} alt="" width={128} height={128} decoding="async" />
    </span>
  );
}

/**
 * Finestra con il dettaglio dell'attività del giorno: la lettera "esce" dalla
 * casella cliccata e ci rientra alla chiusura (libreria Motion).
 * Il contenuto arriva dal server solo se la casella è sbloccata.
 */
export default function FinestraAttivita({ classe, disciplina, giorno, anteprima, origine, onChiudi, onRifiuto }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [fase, setFase] = useState<Fase>({ tipo: "attesa" });
  const [chiudendo, setChiudendo] = useState(false);
  /** Per le caselle scherzo: diventa vero dopo il colpo di scena. */
  const [rivelato, setRivelato] = useState(false);
  const chiaveScherzo = `${classe}|${disciplina}|${giorno}`;
  const [giaVisto] = useState(() => scherziVisti().includes(chiaveScherzo));
  const fermo = useMovimentoRidotto();
  const rifiuto = useRef(onRifiuto);

  useEffect(() => {
    rifiuto.current = onRifiuto;
  }, [onRifiuto]);

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
    };
  }, []);

  // rete di sicurezza: se l'animazione di uscita non finisse (scheda in secondo piano), si chiude comunque
  useEffect(() => {
    if (!chiudendo) return;
    const t = setTimeout(() => dialogo.current?.close(), 420);
    return () => clearTimeout(t);
  }, [chiudendo]);

  useEffect(() => {
    const controllo = new AbortController();
    const q = new URLSearchParams({ classe, disciplina, giorno: String(giorno) });
    if (anteprima) q.set("anteprima", anteprima);

    fetch(`/api/attivita?${q}`, { cache: "no-store", signal: controllo.signal })
      .then(async (r) => {
        const dati = await r.json();
        if (r.status === 403) {
          rifiuto.current(dati?.messaggio ?? "Questa casella è ancora chiusa.");
          return;
        }
        if (!r.ok) throw new Error(dati?.messaggio ?? "Errore");
        setFase(dati.attivita ? { tipo: "pronta", attivita: dati.attivita as Attivita } : { tipo: "vuota" });
      })
      .catch((e: unknown) => {
        if ((e as Error)?.name === "AbortError") return;
        setFase({ tipo: "errore", messaggio: "Non riesco a recuperare l'attività. Controlla la connessione e riprova." });
      });

    return () => controllo.abort();
  }, [classe, disciplina, giorno, anteprima]);

  const chiudi = () => {
    if (fermo) dialogo.current?.close();
    else setChiudendo(true);
  };

  const partenza =
    origine && !fermo
      ? { opacity: 0, scale: 0.1, x: origine.dx, y: origine.dy, rotate: -12 }
      : { opacity: 0, scale: 0.94, x: 0, y: 26, rotate: 0 };

  const info = fase.tipo === "pronta" ? TIPI[fase.attivita.tipo] : null;
  const scherzo = fase.tipo === "pronta" && fase.attivita.tipo === "scherzo" ? (fase.attivita.scherzo ?? "grinch") : null;
  const inganno = scherzo !== null && !rivelato; // lo scherzo è ancora in corso: non svelare nulla
  const foto =
    fase.tipo === "pronta"
      ? (fase.attivita.foto ?? []).map((nome) => `/api/foto?nome=${encodeURIComponent(nome)}`)
      : [];

  const alRivelato = () => {
    setRivelato(true);
    const visti = scherziVisti();
    if (!visti.includes(chiaveScherzo)) scriviMemoria("avvento:scherzi-visti", JSON.stringify([...visti, chiaveScherzo].slice(-200)));
  };

  return (
    <dialog
      ref={dialogo}
      className={stili.finestra}
      data-chiudendo={chiudendo || undefined}
      aria-labelledby="titolo-attivita"
      onCancel={(e) => {
        e.preventDefault(); // tasto Esc: prima l'animazione di uscita
        chiudi();
      }}
      onClose={(e) => {
        // ignora gli eventi "close" arrivati in ritardo, quando la finestra è già stata riaperta
        if (!e.currentTarget.open) onChiudi();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) chiudi(); // clic sullo sfondo
      }}
    >
      <motion.article
        className={stili.lettera}
        initial={partenza}
        animate={chiudendo ? partenza : AL_CENTRO}
        transition={
          chiudendo ? { duration: 0.24, ease: "easeIn" } : { type: "spring", stiffness: 230, damping: 23, mass: 0.9 }
        }
        onAnimationComplete={() => {
          if (chiudendo) dialogo.current?.close();
        }}
      >
        <button type="button" className={stili.chiudi} onClick={chiudi} aria-label="Chiudi">
          ✕
        </button>

        <header className={stili.intestazione}>
          <div className={stili.sigillo} aria-hidden="true">
            <b>{giorno}</b>
            <span>dicembre</span>
          </div>
          <div className={stili.titoli}>
            <p className={stili.etichette}>
              <span className={stili.materia}>
                {INFO_DISCIPLINE[disciplina].icona} {INFO_CLASSI[classe]?.ordinale ?? classe} ·{" "}
                {INFO_DISCIPLINE[disciplina].nome}
              </span>
              {info && (
                <span className={stili.tipo}>{inganno ? "⚠️ Urgente" : `${info.icona} ${info.etichetta}`}</span>
              )}
            </p>
            <h2 id="titolo-attivita">
              {fase.tipo === "pronta"
                ? scherzo && !inganno
                  ? "Giorno libero!"
                  : fase.attivita.titolo
                : fase.tipo === "vuota"
                  ? "Giorno libero!"
                  : fase.tipo === "errore"
                    ? "Ops…"
                    : `Casella ${giorno}`}
            </h2>
          </div>
          {fase.tipo === "pronta" && !scherzo && <Adesivo giorno={giorno} className={stili.adesivo} />}
        </header>

        {fase.tipo === "attesa" && (
          <div className={stili.attesa} role="status">
            <Adesivo giorno={giorno} className={stili.adesivoGrande} />
            <p>Gli elfi stanno scartando l&rsquo;attività…</p>
          </div>
        )}

        {fase.tipo === "errore" && (
          <div className={stili.attesa} role="alert">
            <span className={stili.simbolo} aria-hidden="true">
              📡
            </span>
            <p>{fase.messaggio}</p>
          </div>
        )}

        {fase.tipo === "vuota" && (
          <div className={stili.attesa}>
            <Adesivo giorno={giorno} className={stili.adesivoGrande} />
            <p>{GIORNI_LIBERI[giorno % GIORNI_LIBERI.length]}</p>
          </div>
        )}

        {fase.tipo === "pronta" && scherzo && (
          <Scherzo
            variante={scherzo}
            messaggioHtml={fase.attivita.descrizioneHtml}
            foto={foto}
            giaVisto={giaVisto}
            onRivelato={alRivelato}
          />
        )}

        {fase.tipo === "pronta" && info && !scherzo && (
          <>
            {/* HTML generato dal server a partire dal Markdown, con l'HTML grezzo disattivato */}
            <div className="prosa" dangerouslySetInnerHTML={{ __html: fase.attivita.descrizioneHtml }} />

            <footer className={stili.consegna}>
              <div>
                <h3>
                  <span aria-hidden="true">📦</span> Cosa consegnare
                </h3>
                <p>{fase.attivita.consegna ?? info.output}</p>
              </div>
              <div>
                <h3>
                  <span aria-hidden="true">📮</span> Dove
                </h3>
                <p>
                  Su <b>Teams</b>, nell&rsquo;attività del {giorno} dicembre.
                </p>
                {fase.attivita.link && (
                  <a className={stili.bottoneTeams} href={fase.attivita.link} target="_blank" rel="noopener noreferrer">
                    Apri la consegna <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            </footer>
          </>
        )}
      </motion.article>
    </dialog>
  );
}
