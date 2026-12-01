"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { emetti } from "@/lib/cliente";
import { OBBLIGATORI, obbligatoriTrovati, useSegretiTrovati } from "@/lib/segreti";
import stili from "./Calendario.module.css";

/** Invito alla caccia ai segreti: quanti sono già nella Hall of Fame e a che punto è l'album di chi guarda. */
export default function InvitoFama() {
  const trovati = obbligatoriTrovati(useSegretiTrovati());
  const totale = OBBLIGATORI.length;
  const [iscritti, setIscritti] = useState<number | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/api/fama", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { voci?: unknown[] } | null) => vivo && d?.voci && setIscritti(d.voci.length))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <section className={stili.invito} aria-labelledby="titolo-invito">
      <p className={stili.invitoCoppa} aria-hidden="true">
        🏆
      </p>
      <div>
        <h2 id="titolo-invito">Entra nella Hall of Fame</h2>
        <p>
          {iscritti === null || iscritti === 0 ? (
            <>
              Per ora è vuota: <b>il primo nome potrebbe essere il tuo.</b>{" "}
            </>
          ) : (
            <>
              Ci sono già <b>{iscritti === 1 ? "un Capo Elfo Hacker" : `${iscritti} Capi Elfi Hacker`}</b>.{" "}
            </>
          )}
          Trova tutti i {totale} segreti nascosti nel calendario, accendi il forno della casella 25 e lascia il tuo nome
          tra i migliori dell&rsquo;indirizzo.
        </p>
        <p className={stili.invitoStato}>
          {trovati === 0 ? (
            <>Non hai ancora trovato nessun segreto. Guardati intorno: anche la luna ha qualcosa da dire… 🌙</>
          ) : trovati < totale ? (
            <>
              Sei a <b>{trovati}</b> su {totale}:{" "}
              {totale - trovati === 1 ? "te ne manca solo uno!" : `te ne mancano ${totale - trovati}.`}{" "}
              <button type="button" onClick={() => emetti("album")}>
                Apri l&rsquo;album
              </button>
            </>
          ) : (
            <>
              Album completo! 🎉{" "}
              <button type="button" onClick={() => emetti("album")}>
                Apri l&rsquo;album e lascia il tuo nome
              </button>
            </>
          )}
        </p>
        <Link href="/hall-of-fame">Guarda la Hall of Fame →</Link>
      </div>
    </section>
  );
}
