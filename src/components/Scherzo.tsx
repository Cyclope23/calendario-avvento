"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { suona, useMovimentoRidotto } from "@/lib/cliente";
import type { TipoScherzo } from "@/lib/config";
import { cannoni } from "@/lib/coriandoli";
import stili from "./Scherzo.module.css";

/**
 * Caselle scherzo: prima una finta "brutta notizia" animata (l'esca), poi il
 * colpo di scena con coriandoli: «Scherzetto! Giorno libero».
 */

interface PropsEsca {
  /** Da chiamare quando lo scherzo è finito e si può rivelare la verità. */
  onFine: () => void;
}

/* ============================ 1. finta verifica a sorpresa ============================ */

const FUGHE_MASSIME = 5;
const BATTUTE = ["Accetto", "Ehi, fermo!", "Quasi…", "Troppo lento!", "Riprova", "Va bene, hai vinto"];

function FintaVerifica({ onFine }: PropsEsca) {
  const [fughe, setFughe] = useState(0);
  const [posto, setPosto] = useState({ x: 0, y: 0 });
  const [secondi, setSecondi] = useState(15);
  const appenaScappato = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setSecondi((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (secondi === 0) onFine();
  }, [secondi, onFine]);

  // il pulsante "Accetto" scappa dal mouse (o dal dito) per qualche volta
  const scappa = () => {
    if (fughe >= FUGHE_MASSIME) return;
    const verso = fughe % 2 === 0 ? 1 : -1;
    setPosto({ x: verso * (60 + Math.random() * 70), y: (Math.random() - 0.5) * 90 });
    setFughe((n) => n + 1);
  };

  return (
    <div className={stili.verifica}>
      <p className={stili.allarme}>
        <span aria-hidden="true">🚨</span> Comunicazione urgente <span aria-hidden="true">🚨</span>
      </p>
      <ul>
        <li>
          <b>Quando:</b> domani, ore 8:00 in punto
        </li>
        <li>
          <b>Argomenti:</b> tutto il programma, dalla prima
        </li>
        <li>
          <b>Esercizi:</b> 47, più 12 domande aperte
        </li>
        <li>
          <b>Durata:</b> 6 ore, senza intervallo
        </li>
        <li>
          <b>Vietati:</b> PC, calcolatrice, appunti e speranza
        </li>
      </ul>
      <p className={stili.timer}>
        Conferma di presa visione entro <b>{secondi}</b> secondi
      </p>
      <div className={stili.bottoni}>
        <motion.button
          type="button"
          className={stili.accetto}
          animate={posto}
          transition={{ type: "spring", stiffness: 520, damping: 18 }}
          onPointerEnter={(e) => e.pointerType === "mouse" && scappa()}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" && fughe < FUGHE_MASSIME) {
              appenaScappato.current = true; // su touch: questo tocco fa scappare il pulsante, non lo preme
              scappa();
            }
          }}
          onClick={() => {
            if (appenaScappato.current) {
              appenaScappato.current = false;
              return;
            }
            if (fughe >= FUGHE_MASSIME) onFine();
          }}
        >
          {BATTUTE[fughe]}
        </motion.button>
        <button type="button" className={stili.rifiuto} onClick={onFine}>
          Mi rifiuto
        </button>
      </div>
    </div>
  );
}

/* ============================ 2. errore di sistema ============================ */

function ErroreDiSistema({ onFine }: PropsEsca) {
  const [percento, setPercento] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setPercento((p) => Math.min(100, p + 2 + Math.floor(Math.random() * 6))), 130);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (percento < 100) return;
    const t = setTimeout(onFine, 900);
    return () => clearTimeout(t);
  }, [percento, onFine]);

  return (
    <div className={stili.schermataBlu}>
      <p className={stili.faccina} aria-hidden="true">
        :(
      </p>
      <p>
        Le tue vacanze di Natale hanno riscontrato un problema e devono essere <b>annullate</b>.
      </p>
      <p>Stiamo raccogliendo tutti i compiti arretrati dell&rsquo;anno, poi te li assegneremo.</p>
      <p className={stili.percento}>{percento}% completato</p>
      <p className={stili.codice}>
        Codice di arresto: TROPPI_COMPITI_PER_LE_VACANZE
        <br />
        Cosa non ha funzionato: slitta.sys
      </p>
    </div>
  );
}

/* ============================ 3. compiti infiniti ============================ */

const COMPITI = [
  "Esercizi da pagina 12 a pagina 48",
  "Relazione di 10 pagine sul modello ISO/OSI",
  "Imparare a memoria i primi 500 numeri primi",
  "Riscrivere Windows in C++ (basta il kernel)",
  "Subnetting di tutta Internet, a mano",
  "200 slide sulla storia del punto e virgola",
  "Tradurre il manuale di Linux in latino",
  "Ordinare un milione di numeri con carta e penna",
  "Contare i pixel dello schermo, uno per uno",
  "Dimostrare che P = NP entro lunedì",
  "Correggere i bug di tutti i compagni",
  "Costruire un computer quantistico con i mattoncini",
  "Ripetere tutto dall'inizio, in binario",
  "…e portare i biscotti al prof",
];

function CompitiInfiniti({ onFine }: PropsEsca) {
  const [quanti, setQuanti] = useState(1);
  const elenco = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (quanti >= COMPITI.length) {
      const t = setTimeout(onFine, 1300);
      return () => clearTimeout(t);
    }
    // sempre più veloce
    const t = setTimeout(() => setQuanti((n) => n + 1), Math.max(170, 620 - quanti * 38));
    return () => clearTimeout(t);
  }, [quanti, onFine]);

  useEffect(() => {
    elenco.current?.scrollTo({ top: elenco.current.scrollHeight });
  }, [quanti]);

  return (
    <div className={stili.compiti} data-tanti={quanti > 6 || undefined} data-troppi={quanti > 10 || undefined}>
      <p className={stili.contatore}>
        Compiti assegnati per domani: <b>{quanti}</b>
      </p>
      <ol ref={elenco}>
        {COMPITI.slice(0, quanti).map((c, i) => (
          <motion.li
            key={c}
            initial={{ opacity: 0, x: -30, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
          >
            <span>{i + 1}.</span> {c}
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

/* ============================ 4. il Grinch ruba il compito ============================ */

function Grinch({ onFine }: PropsEsca) {
  const [fase, setFase] = useState(0); // 0 foglio fermo · 1 arriva il Grinch · 2 scappa col foglio

  useEffect(() => {
    const t1 = setTimeout(() => setFase(1), 1500);
    const t2 = setTimeout(() => setFase(2), 2900);
    const t3 = setTimeout(onFine, 4500);
    return () => [t1, t2, t3].forEach(clearTimeout);
  }, [onFine]);

  return (
    <div className={stili.grinch}>
      <motion.div
        className={stili.foglio}
        animate={
          fase === 2
            ? { x: "-130%", y: -40, rotate: -28, opacity: 0 }
            : fase === 1
              ? { rotate: [0, -3, 3, -2, 0], transition: { duration: 0.5, repeat: Infinity } }
              : { x: 0, rotate: 0 }
        }
        transition={{ duration: 0.9, ease: "easeIn" }}
      >
        <b>Attività del giorno</b>
        <span />
        <span />
        <span />
        <span />
      </motion.div>
      <motion.div
        className={stili.ladro}
        aria-hidden="true"
        initial={{ x: "160%", rotate: 12 }}
        animate={fase === 0 ? { x: "160%" } : fase === 1 ? { x: "20%", rotate: -6 } : { x: "-260%", rotate: -18 }}
        transition={fase === 2 ? { duration: 0.9, ease: "easeIn" } : { type: "spring", stiffness: 130, damping: 14 }}
      >
        😈
      </motion.div>
      <p className={stili.didascalia} aria-live="polite">
        {fase === 0 ? "Ecco l'attività di oggi…" : fase === 1 ? "Ehi! E quello chi è?!" : "Il Grinch ha rubato il compito!"}
      </p>
    </div>
  );
}

/* ============================ 5. aggiornamento obbligatorio ============================ */

function Aggiornamento({ onFine }: PropsEsca) {
  const [percento, setPercento] = useState(0);
  const [annullato, setAnnullato] = useState(false);

  useEffect(() => {
    const t = setInterval(() => {
      setPercento((p) => (annullato ? Math.max(0, p - 9) : Math.min(99, p + 1 + Math.floor(Math.random() * 5))));
    }, 110);
    return () => clearInterval(t);
  }, [annullato]);

  useEffect(() => {
    if (!annullato && percento >= 99) {
      const t = setTimeout(() => setAnnullato(true), 1100);
      return () => clearTimeout(t);
    }
    if (annullato && percento === 0) {
      const t = setTimeout(onFine, 500);
      return () => clearTimeout(t);
    }
  }, [percento, annullato, onFine]);

  const numero = Math.max(1, Math.round((percento / 100) * 2048));

  return (
    <div className={stili.aggiornamento}>
      <div className={stili.rotella} aria-hidden="true" data-fermo={annullato || undefined} />
      <p className={stili.grande}>
        {annullato ? "Annullamento delle modifiche…" : `Installazione dei compiti delle vacanze: ${numero} di 2048`}
      </p>
      <div className={stili.barraAggiornamento} role="progressbar" aria-valuenow={percento} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${percento}%` }} />
      </div>
      <p>
        {annullato ? (
          <>
            <b>Errore:</b> spazio insufficiente nello zaino.
          </>
        ) : (
          <>
            {percento}% — <b>non spegnere lo studente</b>
          </>
        )}
      </p>
    </div>
  );
}

/* ============================ volti dei docenti ============================ */

function CappelloBabbo() {
  return (
    <svg className={stili.cappello} viewBox="0 0 120 90" aria-hidden="true">
      <path d="M14 70 Q38 4 92 22 Q112 30 108 62 Q96 40 78 40 Q62 52 60 70 Z" fill="#c41e3a" />
      <path d="M92 22 Q112 30 108 62 Q104 44 92 36 Z" fill="#8a1226" />
      <rect x="4" y="62" width="76" height="20" rx="10" fill="#fff" />
      <circle cx="108" cy="64" r="11" fill="#fff" />
    </svg>
  );
}

const FRASI_SPIONE = ["Vi vedo.", "Avete studiato, vero?", "Niente scuse.", "Tutti attenti!"];

/** Durante lo scherzo i prof sbucano dai lati a controllare la situazione. */
function Spioni({ foto }: { foto: string[] }) {
  return (
    <>
      {foto.slice(0, 2).map((src, i) => (
        <motion.div
          key={src}
          className={stili.spione}
          data-lato={i === 0 ? "destra" : "sinistra"}
          aria-hidden="true"
          initial={{ x: i === 0 ? "280%" : "-280%" }}
          animate={{ x: i === 0 ? ["280%", "20%", "20%", "280%"] : ["-280%", "-20%", "-20%", "-280%"] }}
          transition={{ duration: 4.2, times: [0, 0.16, 0.82, 1], repeat: Infinity, repeatDelay: 2.4, delay: 0.9 + i * 3.1 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- foto servita da un'API protetta */}
          <img src={src} alt="" />
          <span>{FRASI_SPIONE[i % FRASI_SPIONE.length]}</span>
        </motion.div>
      ))}
    </>
  );
}

const INCLINAZIONI = [-9, 7, -4, 10, -7, 5];

/** Nel finale i prof compaiono col cappello di Babbo Natale, mentre piovono faccine. */
function ProfInFesta({ foto, pioggia }: { foto: string[]; pioggia: boolean }) {
  return (
    <>
      {pioggia && (
        <div className={stili.pioggia} aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <motion.img
              key={i}
              src={foto[i % foto.length]}
              alt=""
              style={{ left: `${(i * 37 + 6) % 92}%`, width: 34 + ((i * 13) % 26) }}
              initial={{ y: -90, rotate: 0, opacity: 0 }}
              animate={{ y: 560, rotate: i % 2 ? 300 : -300, opacity: [0, 1, 1, 0] }}
              transition={{ duration: 2.3 + (i % 5) * 0.32, delay: 0.25 + i * 0.13, ease: "easeIn" }}
            />
          ))}
        </div>
      )}
      <div className={stili.prof}>
        {foto.slice(0, 6).map((src, i) => (
          <motion.div
            key={src}
            className={stili.volto}
            initial={{ y: 90, scale: 0.2, rotate: 0, opacity: 0 }}
            animate={{ y: 0, scale: 1, rotate: INCLINAZIONI[i % INCLINAZIONI.length], opacity: 1 }}
            transition={{ type: "spring", stiffness: 240, damping: 11, delay: 0.25 + i * 0.16 }}
          >
            <CappelloBabbo />
            {/* eslint-disable-next-line @next/next/no-img-element -- foto servita da un'API protetta */}
            <img src={src} alt="" />
          </motion.div>
        ))}
      </div>
      <p className={stili.firma}>…e buon riposo dai vostri prof!</p>
    </>
  );
}

/* ============================ rivelazione ============================ */

const ESCHE: Record<TipoScherzo, (p: PropsEsca) => ReactNode> = {
  "finta-verifica": FintaVerifica,
  "errore-di-sistema": ErroreDiSistema,
  "compiti-infiniti": CompitiInfiniti,
  grinch: Grinch,
  aggiornamento: Aggiornamento,
};

interface Props {
  variante: TipoScherzo;
  /** Messaggio facoltativo del docente (HTML già sicuro, generato dal server). */
  messaggioHtml: string;
  /** Indirizzi delle foto dei docenti (ritagli del volto); può essere vuoto. */
  foto: string[];
  /** Vero se lo studente ha già visto questo scherzo: si mostra subito la rivelazione. */
  giaVisto: boolean;
  onRivelato: () => void;
}

export default function Scherzo({ variante, messaggioHtml, foto, giaVisto, onRivelato }: Props) {
  const fermo = useMovimentoRidotto();
  const [rivelato, setRivelato] = useState(giaVisto || Boolean(fermo));
  const [giro, setGiro] = useState(0); // cambia per rivedere lo scherzo da capo
  const festeggiato = useRef(false);
  const avvisato = useRef(onRivelato);

  useEffect(() => {
    avvisato.current = onRivelato;
  }, [onRivelato]);

  useEffect(() => {
    if (!rivelato) {
      suona("no");
      return;
    }
    avvisato.current();
    if (!festeggiato.current && !giaVisto) {
      festeggiato.current = true;
      cannoni();
      suona("jingle");
    }
  }, [rivelato, giaVisto]);

  // funzione stabile: i timer degli scherzi non devono ripartire a ogni ridisegno
  const fine = useCallback(() => setRivelato(true), []);
  const Esca = ESCHE[variante];

  return (
    <div className={stili.scherzo}>
      {!rivelato && foto.length > 0 && <Spioni key={giro} foto={foto} />}
      <AnimatePresence mode="wait" initial={false}>
        {!rivelato ? (
          <motion.div
            key={`esca-${giro}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.08, filter: "blur(6px)", transition: { duration: 0.22 } }}
          >
            <Esca onFine={fine} />
          </motion.div>
        ) : (
          <motion.div key="verita" className={stili.verita} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.p
              className={stili.timbro}
              initial={{ scale: 3.2, rotate: -24, opacity: 0 }}
              animate={{ scale: 1, rotate: -7, opacity: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 13 }}
            >
              Scherzetto!
            </motion.p>
            {foto.length > 0 ? (
              <ProfInFesta foto={foto} pioggia={!fermo} />
            ) : (
              <span className={stili.festa} aria-hidden="true">
                <span>🎉</span>
                {/* eslint-disable-next-line @next/next/no-img-element -- WebP animata */}
                <img src="/emoji/1f389.webp" alt="" width={128} height={128} decoding="async" />
              </span>
            )}
            <p className={stili.libero}>
              Oggi niente compiti: <b>giorno libero!</b>
            </p>
            {messaggioHtml && <div className="prosa" dangerouslySetInnerHTML={{ __html: messaggioHtml }} />}
            {!fermo && (
              <button
                type="button"
                className={stili.rivedi}
                onClick={() => {
                  setGiro((n) => n + 1);
                  setRivelato(false);
                }}
              >
                <span aria-hidden="true">↺</span> Rivedi lo scherzo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
