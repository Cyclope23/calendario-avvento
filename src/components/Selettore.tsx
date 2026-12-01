"use client";

import { motion, type Variants } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AUTORI,
  CLASSI,
  classeValida,
  disciplinaValida,
  INFO_CLASSI,
  INFO_DISCIPLINE,
  percorsoCalendario,
  type Disciplina,
} from "@/lib/config";
import { scriviMemoria, suona, useMemoria } from "@/lib/cliente";
import stili from "./Selettore.module.css";

type Disponibili = Record<string, Disciplina[]>;

/** I pacchi delle discipline compaiono uno dopo l'altro, con un rimbalzo. */
const PACCHI: Variants = { nascosti: {}, visibili: { transition: { staggerChildren: 0.09 } } };
const PACCO: Variants = {
  nascosti: { opacity: 0, y: 34, scale: 0.78, rotate: -5 },
  visibili: { opacity: 1, y: 0, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 320, damping: 18 } },
};

/**
 * Pagina iniziale: lo studente sceglie la classe (3ª, 4ª, 5ª) e poi una delle
 * discipline per cui i docenti hanno caricato attività in quella classe.
 */
export default function Selettore() {
  const router = useRouter();
  const [classe, setClasse] = useState<string | null>(null);
  const [scelta, setScelta] = useState<Disciplina | null>(null);
  const [disponibili, setDisponibili] = useState<Disponibili | null>(null);
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    const controllo = new AbortController();
    fetch("/api/discipline", { cache: "no-store", signal: controllo.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error("risposta non valida");
        const dati = (await r.json()) as { discipline: Disponibili };
        setDisponibili(dati.discipline);
        setErrore(false);
      })
      .catch((e: unknown) => {
        if ((e as Error)?.name !== "AbortError") setErrore(true);
      });
    return () => controllo.abort();
  }, []);

  const discipline = classe && disponibili ? (disponibili[classe] ?? []) : [];
  // la disciplina scelta vale solo se esiste per la classe selezionata
  const disciplina = scelta && discipline.includes(scelta) ? scelta : null;

  // ultima scelta fatta su questo dispositivo, es. "3|INFORMATICA"
  const ricordo = useMemoria("avvento:scelta");
  const [classeRicordata = "", disciplinaRicordata = ""] = (ricordo ?? "").split("|");
  const haRicordo =
    classeValida(classeRicordata) &&
    disciplinaValida(disciplinaRicordata) &&
    Boolean(disponibili?.[classeRicordata]?.includes(disciplinaRicordata));

  const completo = classe && disciplina;
  const manca = !classe ? "Scegli la classe" : "Scegli la disciplina";

  const apri = (e: FormEvent) => {
    e.preventDefault();
    if (!completo) return;
    scriviMemoria("avvento:scelta", `${classe}|${disciplina}`);
    suona("apri");
    router.push(percorsoCalendario(classe, disciplina));
  };

  return (
    <main className={stili.pagina}>
      <header className={stili.testata}>
        <p className={stili.nastro}>Indirizzo Informatico</p>
        <h1 className={stili.titolo}>
          <span>Calendario</span>
          <span className={stili.riga2}>dell&rsquo;Avvento</span>
        </h1>
        <p className={stili.sottotitolo}>
          24 caselle, 24 sfide. <strong>Una al giorno</strong>, fino a Natale.
        </p>
      </header>

      {haRicordo && (
        <Link className={stili.bentornato} href={percorsoCalendario(classeRicordata, disciplinaRicordata)}>
          <span aria-hidden="true">🎁</span>
          <span>
            Bentornato! Continua con{" "}
            <strong>
              {INFO_CLASSI[classeRicordata].ordinale} · {INFO_DISCIPLINE[disciplinaRicordata as Disciplina].nome}
            </strong>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <form className={stili.scelta} onSubmit={apri}>
        <fieldset className={stili.passo} style={{ "--i": 0 } as React.CSSProperties}>
          <legend>
            <span className={stili.numero}>1</span> La tua classe
          </legend>
          <div className={stili.palline}>
            {CLASSI.map((c, i) => (
              <motion.label key={c} className={stili.pallina} data-colore={i} whileTap={{ scale: 0.9 }}>
                <input type="radio" name="classe" value={c} checked={classe === c} onChange={() => setClasse(c)} />
                <span className={stili.sfera}>
                  <b>{INFO_CLASSI[c].ordinale}</b>
                  <small>{INFO_CLASSI[c].nome}</small>
                </span>
              </motion.label>
            ))}
          </div>
        </fieldset>

        <fieldset className={stili.passo} style={{ "--i": 1 } as React.CSSProperties}>
          <legend>
            <span className={stili.numero}>2</span> La disciplina
          </legend>

          {!classe ? (
            <p className={stili.attesa}>
              <span aria-hidden="true">🎁</span> Scegli prima la classe: compariranno le discipline disponibili.
            </p>
          ) : errore ? (
            <p className={stili.attesa} role="alert">
              <span aria-hidden="true">📡</span> Non riesco a contattare il Polo Nord. Ricarica la pagina.
            </p>
          ) : !disponibili ? (
            <p className={stili.attesa} role="status">
              <span aria-hidden="true">🧝</span> Gli elfi controllano i pacchi…
            </p>
          ) : discipline.length === 0 ? (
            <p className={stili.attesa} role="status">
              <span aria-hidden="true">⛄</span> Per la {INFO_CLASSI[classe].nome.toLowerCase()} non ci sono ancora
              attività. Torna a trovarci presto!
            </p>
          ) : (
            <motion.div
              key={classe}
              className={stili.pacchi}
              data-quanti={discipline.length}
              variants={PACCHI}
              initial="nascosti"
              animate="visibili"
            >
              {discipline.map((d) => (
                <motion.label key={d} className={stili.pacco} data-disciplina={d} variants={PACCO} whileTap={{ scale: 0.96 }}>
                  <input
                    type="radio"
                    name="disciplina"
                    value={d}
                    checked={disciplina === d}
                    onChange={() => setScelta(d)}
                  />
                  <span className={stili.scatola}>
                    <span className={stili.icona} aria-hidden="true">
                      {INFO_DISCIPLINE[d].icona}
                    </span>
                    <b>{INFO_DISCIPLINE[d].nome}</b>
                    <small>{INFO_DISCIPLINE[d].motto}</small>
                  </span>
                </motion.label>
              ))}
            </motion.div>
          )}
        </fieldset>

        <div className={stili.azione}>
          <button type="submit" className={stili.apri} disabled={!completo}>
            {completo ? (
              <>
                Apri il calendario della {INFO_CLASSI[classe].nome.toLowerCase()} <span aria-hidden="true">🎄</span>
              </>
            ) : (
              manca
            )}
          </button>
        </div>
      </form>

      <footer className={stili.piede}>
        <p>Le caselle si aprono a mezzanotte, una al giorno. L&rsquo;orologio che conta è quello del Polo Nord.</p>
        <p className={stili.soloTelefono}>
          <span aria-hidden="true">🧝</span> Gli elfi più bravi aprono il calendario da un computer: certe sorprese
          lì si vedono meglio.
        </p>
        <p className={stili.firma}>
          <span aria-hidden="true">🎄</span> Tanti auguri dal {AUTORI.join(" e dal ")}, che hanno ideato e sviluppato
          questo calendario
        </p>
        <p>
          <Link href="/hall-of-fame">
            <span aria-hidden="true">🏆</span> Hall of Fame
          </Link>
        </p>
        <Link href="/admin">Area docenti</Link>
      </footer>
    </main>
  );
}
