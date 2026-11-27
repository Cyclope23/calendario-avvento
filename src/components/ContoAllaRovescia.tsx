"use client";

import { AnimatePresence, motion } from "motion/react";
import stili from "./Calendario.module.css";

const due = (n: number) => String(n).padStart(2, "0");

/** Cifre "a rullo": quando una cifra cambia, la vecchia scivola via e la nuova scende. */
function Rullo({ valore }: { valore: string }) {
  const cifre = valore.split("");
  return (
    <b className={stili.rullo}>
      {cifre.map((cifra, i) => (
        // la chiave conta da destra: le unità restano le unità anche se cambiano le cifre totali
        <span key={cifre.length - i} className={stili.tacca}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={cifra}
              initial={{ y: "-75%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "75%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
            >
              {cifra}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </b>
  );
}

/**
 * Conto alla rovescia fino all'apertura della prima casella.
 * `adesso` è l'ora del SERVER (stimata con un cronometro che non dipende
 * dall'orologio del dispositivo): cambiare data sul PC non lo sposta.
 */
export default function ContoAllaRovescia({ traguardo, adesso }: { traguardo: number; adesso: number }) {
  const resto = Math.max(0, traguardo - adesso);
  const secondiTotali = Math.floor(resto / 1000);
  const giorni = Math.floor(secondiTotali / 86400);
  const ore = Math.floor((secondiTotali % 86400) / 3600);
  const minuti = Math.floor((secondiTotali % 3600) / 60);
  const secondi = secondiTotali % 60;

  const parti: Array<[chiave: string, valore: string, nome: string]> = [
    ["g", String(giorni), giorni === 1 ? "giorno" : "giorni"],
    ["h", due(ore), ore === 1 ? "ora" : "ore"],
    ["m", due(minuti), "minuti"],
    ["s", due(secondi), "secondi"],
  ];

  return (
    <section className={stili.conto} aria-label="Conto alla rovescia">
      <p className={stili.contoTitolo}>
        {resto > 0 ? "La prima casella si apre tra" : "Ci siamo! Sto aprendo il calendario…"}
      </p>
      <div
        className={stili.cifre}
        role="timer"
        aria-label={`${giorni} giorni, ${ore} ore, ${minuti} minuti e ${secondi} secondi`}
      >
        {parti.map(([chiave, valore, nome]) => (
          <div key={chiave} className={stili.cifra} aria-hidden="true">
            <Rullo valore={valore} />
            <span>{nome}</span>
          </div>
        ))}
      </div>
      <p className={stili.contoNota}>
        Appuntamento a <b>mezzanotte del 1° dicembre</b>. Nel frattempo le caselle restano sigillate.
      </p>
    </section>
  );
}
