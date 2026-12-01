"use client";

import { motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StatoCalendario } from "@/lib/calendario";
import { casuale } from "@/lib/casuale";
import {
  ascolta,
  avvisa,
  emetti,
  impostaMovimento,
  movimentoRidotto,
  scriviMemoria,
  soloTocco,
  suona,
  useMemoria,
  useMovimentoRidotto,
  useSistemaRiduceMovimento,
} from "@/lib/cliente";
import { AUTORI, INFO_CLASSI, INFO_DISCIPLINE, percorsoCalendario, SORPRESE, type Disciplina } from "@/lib/config";
import { cannoni, fuochi, scoppio } from "@/lib/coriandoli";
import { scopri } from "@/lib/segreti";
import stili from "./Calendario.module.css";
import Casella from "./Casella";
import ContoAllaRovescia from "./ContoAllaRovescia";
import FinestraAttivita from "./FinestraAttivita";
import InvitoFama from "./InvitoFama";

const GIORNO_MS = 24 * 60 * 60 * 1000;

/** Il gioco della casella 25 si scarica solo quando serve. */
const TortaInFaccia = dynamic(() => import("./TortaInFaccia"), { ssr: false });

/**
 * Cosa dice il forno chiuso, un tocco dopo l'altro: indizi sempre più precisi.
 * `dal` è il giorno di dicembre (secondo il server) da cui l'indizio è disponibile:
 * all'inizio ci arrivano solo i più bravi, avvicinandosi a Natale diventa più facile.
 */
const FORNO_CHIUSO: { dal: number; testo: string }[] = [
  { dal: 0, testo: "Il forno della casella 25 si accende il 25 dicembre. A meno che tu non conosca la ricetta…" },
  { dal: 0, testo: "Per accenderlo in anticipo servono due ingredienti. Gli elfi li hanno nascosti dove lavorano gli informatici." },
  { dal: 0, testo: "Psst: gli elfi scrivono le ricette in file di testo. E i file di testo si leggono in un terminale." },
  { dal: 8, testo: "Il terminale degli elfi si apre con quattro lettere che su Linux danno i superpoteri. Scrivile sulla pagina." },
  { dal: 14, testo: "Nel terminale degli elfi c'è un file con la ricetta. Un consiglio: non fidarti di un ls qualunque." },
  { dal: 18, testo: "Ultima infornata di indizi: digita sudo, poi cat ricetta.txt. Il resto tocca a te, chef." },
];

const SCUSE = [
  "Pazienza: anche le renne aspettano il loro turno.",
  "Gli elfi la stanno ancora incartando.",
  "Niente anteprime: lo dice il regolamento del Polo Nord, art. 25.",
  "L'attesa fa parte del regalo.",
];

/** Ora del server stimata: ultimo valore ricevuto + tempo trascorso sul cronometro del browser. */
function oraDelServer(o: { server: number; perf: number } | null, ripiego: number): number {
  return o ? o.server + (performance.now() - o.perf) : ripiego;
}

function mescola(seme: string): number[] {
  const r = casuale(seme);
  const giorni = Array.from({ length: 24 }, (_, i) => i + 1);
  for (let i = giorni.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [giorni[i], giorni[j]] = [giorni[j], giorni[i]];
  }
  return giorni;
}

export default function Calendario({ classe, disciplina }: { classe: string; disciplina: Disciplina }) {
  const anteprima = useSearchParams().get("anteprima");

  const [stato, setStato] = useState<StatoCalendario | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [oraStimata, setOraStimata] = useState<number | null>(null);
  const [selezionata, setSelezionata] = useState<number | null>(null);
  /** Da dove "esce" la lettera: distanza della casella cliccata dal centro dello schermo. */
  const [origine, setOrigine] = useState<{ dx: number; dy: number } | null>(null);
  const festeggiato = useRef(false);
  const [scossa, setScossa] = useState<{ giorno: number; n: number } | null>(null);
  const [torta, setTorta] = useState(false);
  const tocchiForno = useRef(0);

  /** Ora del server + cronometro monotòno del browser: l'orologio di sistema non viene mai usato. */
  const orologio = useRef<{ server: number; perf: number } | null>(null);
  const ultimoStato = useRef<StatoCalendario | null>(null);
  const inCorso = useRef(false);
  const insistenza = useRef(new Map<number, number>());
  const griglia = useRef<HTMLOListElement>(null);

  const carica = useCallback(async () => {
    if (inCorso.current) return;
    inCorso.current = true;
    try {
      const q = new URLSearchParams({ classe, disciplina });
      if (anteprima) q.set("anteprima", anteprima);
      const risposta = await fetch(`/api/stato?${q}`, { cache: "no-store" });
      const dati = await risposta.json();
      if (!risposta.ok) throw new Error(dati?.messaggio ?? "Errore");

      const nuovo = dati as StatoCalendario;
      const prima = ultimoStato.current;
      const aperteOra = nuovo.caselle.filter((c) => c.aperta).length;
      if (prima && aperteOra > prima.caselle.filter((c) => c.aperta).length && nuovo.oggi) {
        avvisa(`È mezzanotte: si è sbloccata la casella ${nuovo.oggi}!`, "🔔");
        suona("apri");
        cannoni();
      }

      orologio.current = { server: nuovo.oraServer, perf: performance.now() };
      ultimoStato.current = nuovo;
      setStato(nuovo);
      setOraStimata(nuovo.oraServer);
      if (nuovo.natale && !festeggiato.current) {
        festeggiato.current = true;
        fuochi(); // Buon Natale!
      }
      setErrore(null);
    } catch {
      setErrore("Non riesco a contattare il Polo Nord. Controlla la connessione: riprovo tra poco.");
    } finally {
      inCorso.current = false;
    }
  }, [classe, disciplina, anteprima]);

  useEffect(() => {
    // Primo caricamento subito, poi: ogni secondo si aggiorna il conto alla
    // rovescia e, quando scatta la mezzanotte del server, si richiede lo stato.
    const primo = setTimeout(() => void carica(), 0);

    const ogniSecondo = setInterval(() => {
      const o = orologio.current;
      const s = ultimoStato.current;
      if (!o || !s) return;
      const ora = oraDelServer(o, s.oraServer);
      if (!s.iniziato) setOraStimata(ora);
      if (!s.anteprima && s.prossimoSblocco !== null && ora >= s.prossimoSblocco + 700) void carica();
    }, 1000);

    const ogniTanto = setInterval(() => {
      if (!document.hidden) void carica();
    }, 5 * 60 * 1000);

    const alRitorno = () => {
      if (!document.hidden) void carica();
    };
    document.addEventListener("visibilitychange", alRitorno);
    window.addEventListener("online", alRitorno);

    return () => {
      clearTimeout(primo);
      clearInterval(ogniSecondo);
      clearInterval(ogniTanto);
      document.removeEventListener("visibilitychange", alRitorno);
      window.removeEventListener("online", alRitorno);
    };
  }, [carica]);

  /* --- caselle già aperte da questo studente (solo estetica, salvata nel browser) --- */
  const chiaveAperte = stato
    ? `avvento:aperte:${stato.anno}:${classe}:${disciplina}${stato.anteprima ? ":anteprima" : ""}`
    : "avvento:aperte:-";
  const memoriaAperte = useMemoria(chiaveAperte);
  const aperte = useMemo(() => {
    try {
      const v: unknown = JSON.parse(memoriaAperte ?? "[]");
      return new Set(Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : []);
    } catch {
      return new Set<number>();
    }
  }, [memoriaAperte]);

  const segna = useCallback(
    (giorno: number, aperta: boolean) => {
      const nuovo = new Set(aperte);
      if (aperta) nuovo.add(giorno);
      else nuovo.delete(giorno);
      scriviMemoria(chiaveAperte, JSON.stringify([...nuovo].sort((a, b) => a - b)));
    },
    [aperte, chiaveAperte],
  );

  const suono = useMemoria("avvento:suono") === "on";
  const neve = useMemoria("avvento:neve") !== "off";
  const sistemaRiduce = useSistemaRiduceMovimento();
  const animazioniSpente = useMovimentoRidotto();

  const ordine = useMemo(() => mescola(`${classe}-${disciplina}`), [classe, disciplina]);
  const perGiorno = useMemo(() => new Map(stato?.caselle.map((c) => [c.giorno, c])), [stato]);

  const rifiuta = (giorno: number) => {
    if (!stato) return;
    const n = (insistenza.current.get(giorno) ?? 0) + 1;
    insistenza.current.set(giorno, n);
    setScossa({ giorno, n });
    suona("no");

    if (n === 5) {
      avvisa("Cinque tentativi sulla stessa casella? Il Grinch approva. La casella no.", "😈");
      scopri("testardo");
      return;
    }
    const sblocco = stato.inizio + (giorno - 1) * GIORNO_MS;
    const ora = oraDelServer(orologio.current, stato.oraServer);
    const giorni = Math.max(1, Math.ceil((sblocco - ora) / GIORNO_MS));
    const quando = giorni === 1 ? "manca meno di un giorno" : `mancano ${giorni} giorni`;
    avvisa(`La casella ${giorno} si apre il ${giorno} dicembre: ${quando}. ${SCUSE[(n + giorno) % SCUSE.length]}`, "🔒");
  };

  const clicca = (giorno: number, bottone: HTMLElement) => {
    const casella = perGiorno.get(giorno);
    if (!casella) return;
    if (!casella.aperta) {
      rifiuta(giorno);
      return;
    }
    const b = bottone.getBoundingClientRect();
    setOrigine({
      dx: b.left + b.width / 2 - window.innerWidth / 2,
      dy: b.top + b.height / 2 - window.innerHeight / 2,
    });
    if (aperte.has(giorno) || movimentoRidotto()) {
      if (!aperte.has(giorno)) segna(giorno, true);
      setSelezionata(giorno);
      return;
    }
    // prima apertura: l'anta si spalanca, scoppio di coriandoli e fiocchi, poi esce la lettera
    segna(giorno, true);
    suona("apri");
    scoppio(bottone);
    if (stato && aperte.size + 1 === stato.caselle.length) {
      window.setTimeout(() => {
        cannoni();
        avvisa("Tutte e 24 le caselle aperte: calendario completato!", "🏆");
      }, 500);
    }
    window.setTimeout(() => setSelezionata(giorno), 720);
  };

  // ricetta giusta nel terminale: il server ha acceso il forno, si ricarica lo stato
  useEffect(
    () =>
      ascolta("forno", () => {
        void carica();
        cannoni();
      }),
    [carica],
  );

  const apriForno = (bottone: HTMLElement) => {
    if (!stato) return;
    if (stato.forno) {
      suona("apri");
      scoppio(bottone);
      window.setTimeout(() => setTorta(true), movimentoRidotto() ? 0 : 500);
      return;
    }
    suona("no");
    setScossa({ giorno: 25, n: tocchiForno.current });
    const giorno = stato.oggi ?? (stato.iniziato ? 24 : 0);
    const disponibili = FORNO_CHIUSO.filter((f) => giorno >= f.dal);
    const frase = disponibili[tocchiForno.current++ % disponibili.length].testo;
    avvisa(soloTocco() ? `${frase} (Da telefono però non ci arrivi: serve un computer.)` : frase, "🥧");
  };

  const vaiAOggi = () => {
    const el = griglia.current?.querySelector<HTMLElement>(`[data-giorno="${stato?.oggi}"]`);
    el?.scrollIntoView({ behavior: movimentoRidotto() ? "auto" : "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };

  const disponibili = stato?.caselle.filter((c) => c.aperta).length ?? 0;
  const scoperte = stato?.caselle.filter((c) => c.aperta && aperte.has(c.giorno)).length ?? 0;
  const coda = anteprima ? `?anteprima=${encodeURIComponent(anteprima)}` : "";
  // si possono scegliere solo le discipline per cui i docenti hanno caricato attività
  const discipline = stato?.discipline ?? [disciplina];
  const senzaAttivita = stato !== null && !stato.discipline.includes(disciplina);

  return (
    <main className={stili.pagina}>
      <header className={stili.testata}>
        <Link href="/" className={stili.indietro}>
          <span aria-hidden="true">←</span> Cambia classe
        </Link>

        <div className={stili.strumenti}>
          <button
            type="button"
            aria-pressed={suono}
            title={suono ? "Spegni i suoni" : "Accendi i suoni"}
            onClick={() => {
              scriviMemoria("avvento:suono", suono ? "off" : "on");
              if (!suono) suona("apri", true);
            }}
          >
            <span aria-hidden="true">{suono ? "🔔" : "🔕"}</span>
            <span className="solo-lettori">Suoni</span>
          </button>
          <button
            type="button"
            aria-pressed={neve}
            title={neve ? "Ferma la neve" : "Fai nevicare"}
            onClick={() => scriviMemoria("avvento:neve", neve ? "off" : "on")}
          >
            <span aria-hidden="true" style={{ opacity: neve ? 1 : 0.4 }}>
              ❄️
            </span>
            <span className="solo-lettori">Neve</span>
          </button>
          {sistemaRiduce && (
            <button
              type="button"
              aria-pressed={!animazioniSpente}
              title={animazioniSpente ? "Accendi le animazioni" : "Spegni le animazioni"}
              onClick={() => impostaMovimento(animazioniSpente ? "on" : "off")}
            >
              <span aria-hidden="true" style={{ opacity: animazioniSpente ? 0.4 : 1 }}>
                ✨
              </span>
              <span className="solo-lettori">Animazioni</span>
            </button>
          )}
        </div>

        <h1 className={stili.titolo}>Calendario dell&rsquo;Avvento</h1>

        <div className={stili.chi}>
          <span className={stili.classe}>
            Classe <b>{INFO_CLASSI[classe]?.ordinale ?? classe}</b>
          </span>
          <nav className={stili.discipline} aria-label="Disciplina">
            {discipline.map((d) => (
              <Link
                key={d}
                href={`${percorsoCalendario(classe, d)}${coda}`}
                aria-current={d === disciplina ? "page" : undefined}
              >
                <span aria-hidden="true">{INFO_DISCIPLINE[d].icona}</span> {INFO_DISCIPLINE[d].nome}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      {stato?.anteprima && (
        <p className={stili.anteprima} role="status">
          <b>Anteprima docenti</b> — simulazione:{" "}
          {stato.anteprima === "tutto"
            ? "tutte le caselle aperte"
            : stato.anteprima === "prima"
              ? "prima dell'inizio"
              : stato.anteprima === "natale"
                ? "giorno di Natale"
                : `${stato.anteprima} dicembre`}
          . Gli studenti non vedono questa versione.
        </p>
      )}

      {errore && (
        <p className={stili.errore} role="alert">
          <span aria-hidden="true">📡</span> {errore}
        </p>
      )}

      {senzaAttivita && (
        <p className={stili.errore} role="status">
          <span aria-hidden="true">⛄</span> Per questa classe non ci sono attività di{" "}
          {INFO_DISCIPLINE[disciplina].nome}.{" "}
          {discipline.length > 0 ? "Scegli una delle discipline qui sopra." : "Torna a trovarci presto!"}
        </p>
      )}

      {stato && !stato.iniziato && oraStimata !== null && (
        <ContoAllaRovescia traguardo={stato.inizio} adesso={oraStimata} />
      )}

      {stato?.iniziato && (
        <section className={stili.oggi} aria-live="polite">
          {stato.oggi ? (
            <>
              <p>
                Oggi è il <b>{stato.oggi} dicembre</b>
                {aperte.has(stato.oggi) ? ": casella già aperta, ottimo!" : ": la casella di oggi ti aspetta."}
              </p>
              <button type="button" onClick={vaiAOggi}>
                Trova la casella {stato.oggi} <span aria-hidden="true">✨</span>
              </button>
            </>
          ) : stato.natale ? (
            <p className={stili.auguri}>
              <span aria-hidden="true">🎄</span> Buon Natale! <span aria-hidden="true">🎄</span>
            </p>
          ) : (
            <p>Il calendario è completo: tutte le caselle restano aperte.</p>
          )}
          <p className={stili.progresso}>
            Caselle aperte da te: <b>{scoperte}</b> su {disponibili}
            <span className={stili.barra} aria-hidden="true">
              <span style={{ width: `${disponibili ? (scoperte / disponibili) * 100 : 0}%` }} />
            </span>
          </p>
        </section>
      )}

      <div className={stili.contenitore}>
        <motion.ol
          className={stili.griglia}
          ref={griglia}
          initial="nascosta"
          animate="mostra"
          variants={{ nascosta: {}, mostra: { transition: { staggerChildren: 0.032, delayChildren: 0.1 } } }}
        >
          {ordine.map((giorno, indice) => {
            const casella = perGiorno.get(giorno);
            const sbloccata = casella?.aperta === true;
            const aperta = sbloccata && aperte.has(giorno);
            const oggi = stato?.oggi === giorno;
            const etichetta = !stato
              ? `Casella ${giorno}`
              : !sbloccata
                ? `Casella ${giorno}: chiusa fino al ${giorno} dicembre`
                : aperta
                  ? `Casella ${giorno}, già aperta${casella?.titolo ? `: ${casella.titolo}` : ""}`
                  : `Casella ${giorno}${oggi ? ", è quella di oggi" : ""}: apri`;

            return (
              <Casella
                key={giorno}
                giorno={giorno}
                indice={indice}
                stato={!stato ? "attesa" : !sbloccata ? "chiusa" : aperta ? "aperta" : "pronta"}
                oggi={oggi}
                emoji={SORPRESE[giorno - 1].emoji}
                titoletto={sbloccata ? (casella?.vuota ? "Giorno libero" : (casella?.titolo ?? null)) : null}
                scossa={scossa?.giorno === giorno ? scossa.n % 2 : undefined}
                etichetta={etichetta}
                onApri={(bottone) => clicca(giorno, bottone)}
              />
            );
          })}
        </motion.ol>

        {stato && (
          <button
            type="button"
            className={stili.forno}
            data-aperto={stato.forno || undefined}
            data-scossa={scossa?.giorno === 25 ? scossa.n % 2 : undefined}
            aria-label={
              stato.forno
                ? "Casella 25, Torta in faccia: gioca"
                : "Casella 25: chiusa fino al 25 dicembre"
            }
            onClick={(e) => apriForno(e.currentTarget)}
          >
            <span className={stili.fornoNumero} aria-hidden="true">25</span>
            <span className={stili.fornoTesto}>
              {stato.forno ? (
                <>
                  <b>Torta in faccia</b>
                  <small>Il forno è acceso: entra e lancia!</small>
                </>
              ) : (
                <>
                  <b>Il forno di Natale</b>
                  <small>Si accende il 25 dicembre… o prima, per chi conosce la ricetta.</small>
                </>
              )}
            </span>
            <span className={stili.fornoIcona} aria-hidden="true">
              {stato.forno ? "🥧" : "🔒"}
            </span>
          </button>
        )}
      </div>

      <InvitoFama />

      <footer className={stili.piede}>
        <p>
          Le attività si consegnano su <b>Teams</b>, nel compito del giorno.
        </p>
        <p className={stili.firma}>
          <span aria-hidden="true">🎄</span> Tanti auguri dal {AUTORI.join(" e dal ")}, che hanno ideato e sviluppato
          questo calendario
        </p>
        <p>
          <Link href="/hall-of-fame" className={stili.fama}>
            <span aria-hidden="true">🏆</span> Hall of Fame
          </Link>
        </p>
        <p className={stili.sussurro}>
          <span className={stili.soloComputer}>
            Psst… questo calendario nasconde qualche sorpresa. Chi studia informatica sa dove cercare.
          </span>
          <span className={stili.soloTelefono}>
            Psst… molte sorprese si nascondono sotto i tasti di una tastiera vera. Riprova da un computer{" "}
            <span aria-hidden="true">💻</span>
          </span>{" "}
          <button type="button" onClick={() => emetti("stella")} aria-label="Lancia una stella cadente">
            ✦
          </button>
        </p>
      </footer>

      {torta && <TortaInFaccia onChiudi={() => setTorta(false)} />}

      {selezionata !== null && stato && (
        <FinestraAttivita
          key={selezionata}
          classe={classe}
          disciplina={disciplina}
          giorno={selezionata}
          anteprima={stato.anteprima}
          origine={origine}
          onChiudi={() => setSelezionata(null)}
          onRifiuto={(messaggio) => {
            // il server dice che la casella è chiusa: la richiudiamo anche qui
            segna(selezionata, false);
            setSelezionata(null);
            avvisa(messaggio, "🎅");
            void carica();
          }}
        />
      )}
    </main>
  );
}
