"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { INFO_CLASSI } from "@/lib/config";
import { OBBLIGATORI } from "@/lib/elenco-segreti";
import stili from "./HallOfFame.module.css";

interface Voce {
  nome: string;
  iniziale: string;
  classe: string;
  quando: number;
}

const data = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "Europe/Rome" });
const MEDAGLIE = ["🥇", "🥈", "🥉"];

/** Hall of Fame: chi ha completato l'album dei segreti (nomi approvati dai docenti). */
export default function HallOfFame() {
  const [voci, setVoci] = useState<Voce[] | null>(null);
  const [errore, setErrore] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch("/api/fama", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { voci: Voce[] }) => vivo && setVoci(d.voci))
      .catch(() => vivo && setErrore(true));
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <main className={stili.pagina}>
      <p className={stili.coppa} aria-hidden="true">
        🏆
      </p>
      <h1>Hall of Fame</h1>
      <p className={stili.sottotitolo}>
        Capi Elfi Hacker: hanno trovato tutti i {OBBLIGATORI.length} segreti del calendario, compresi il forno della casella
        25 e il tesoro alla fine della caccia.
      </p>

      {errore && <p className={stili.vuota}>Il Polo Nord non risponde: riprova tra poco.</p>}
      {!errore && voci === null && <p className={stili.vuota}>Srotolo la pergamena…</p>}
      {voci?.length === 0 && (
        <p className={stili.vuota}>
          Ancora nessun nome. Il primo posto è libero: <b>potrebbe essere il tuo</b>.
        </p>
      )}
      {voci && voci.length > 0 && (
        <ol className={stili.elenco}>
          {voci.map((v, i) => (
            <li key={`${v.nome}-${v.iniziale}-${v.classe}-${v.quando}`}>
              <span className={stili.posto} aria-hidden="true">
                {MEDAGLIE[i] ?? `${i + 1}.`}
              </span>
              <b>{v.classe === "docente" ? `Prof. ${v.nome}` : `${v.nome} ${v.iniziale}.`}</b>
              <span className={stili.classe} data-docente={v.classe === "docente" || undefined}>
                {v.classe === "docente" ? "Docente" : (INFO_CLASSI[v.classe]?.ordinale ?? v.classe)}
              </span>
              <small>{data.format(new Date(v.quando))}</small>
            </li>
          ))}
        </ol>
      )}

      <p className={stili.nota}>
        Come si entra? Completa l&rsquo;album dei segreti: quando hai tutte le medaglie, l&rsquo;album ti chiede il nome.
      </p>
      <Link href="/" className={stili.torna}>
        ← Torna al calendario
      </Link>
    </main>
  );
}
