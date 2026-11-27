"use client";

import { motion, useMotionTemplate, useMotionValue, useSpring, type Variants } from "motion/react";
import type { PointerEvent } from "react";
import { useMovimentoRidotto } from "@/lib/cliente";
import stili from "./Calendario.module.css";

export type StatoCasella = "attesa" | "chiusa" | "pronta" | "aperta";

interface Props {
  giorno: number;
  indice: number;
  stato: StatoCasella;
  oggi: boolean;
  emoji: string;
  /** Titolo mostrato dentro la casella (solo se sbloccata). */
  titoletto: string | null;
  /** Cambia valore a ogni tentativo rifiutato, per far ripartire la scossa. */
  scossa: number | undefined;
  etichetta: string;
  onApri: (bottone: HTMLElement) => void;
}

/** Ingresso a cascata: ogni casella "cade" al suo posto con una molla. */
export const VARIANTI_CASELLA: Variants = {
  nascosta: { opacity: 0, y: -52, rotate: -6, scale: 0.82 },
  mostra: {
    opacity: 1,
    y: 0,
    rotate: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 300, damping: 19, mass: 0.7 },
  },
};

const MOLLA = { stiffness: 240, damping: 18, mass: 0.5 };

/**
 * Una casella del calendario. Con il mouse si inclina in 3D seguendo il
 * puntatore e riflette la luce (libreria Motion); al tocco si comprime.
 */
export default function Casella({ giorno, indice, stato, oggi, emoji, titoletto, scossa, etichetta, onApri }: Props) {
  const fermo = useMovimentoRidotto();
  const inclinaX = useMotionValue(0);
  const inclinaY = useMotionValue(0);
  const rotateX = useSpring(inclinaX, MOLLA);
  const rotateY = useSpring(inclinaY, MOLLA);
  const luceX = useMotionValue(50);
  const luceY = useMotionValue(50);
  const riflesso = useMotionTemplate`radial-gradient(circle at ${luceX}% ${luceY}%, rgba(255, 255, 255, 0.5), transparent 58%)`;

  const segui = (e: PointerEvent<HTMLButtonElement>) => {
    if (fermo || e.pointerType !== "mouse") return; // niente inclinazione su touch
    const b = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - b.left) / b.width;
    const py = (e.clientY - b.top) / b.height;
    inclinaY.set((px - 0.5) * 18);
    inclinaX.set((0.5 - py) * 16);
    luceX.set(px * 100);
    luceY.set(py * 100);
  };

  const rilascia = () => {
    inclinaX.set(0);
    inclinaY.set(0);
  };

  return (
    <motion.li className={stili.cella} variants={VARIANTI_CASELLA}>
      <motion.button
        type="button"
        className={stili.casella}
        style={{ rotateX, rotateY, transformPerspective: 900 }}
        whileTap={fermo ? undefined : { scale: 0.94 }}
        data-giorno={giorno}
        data-stato={stato}
        data-oggi={oggi || undefined}
        data-stile={indice % 5}
        data-forma={giorno % 3}
        data-scossa={scossa}
        aria-label={etichetta}
        onPointerMove={segui}
        onPointerLeave={rilascia}
        onClick={(e) => onApri(e.currentTarget)}
      >
        <span className={stili.interno} aria-hidden="true">
          <span className={stili.sorpresa}>{emoji}</span>
          {titoletto && <span className={stili.titoletto}>{titoletto}</span>}
        </span>
        <span className={stili.anta} aria-hidden="true">
          <span className={stili.fronte}>
            <span className={stili.numero}>{giorno}</span>
            {stato === "chiusa" && <span className={stili.lucchetto}>🔒</span>}
            <motion.span className={stili.riflesso} style={{ background: riflesso }} />
          </span>
          <span className={stili.retro} />
        </span>
        {oggi && stato !== "aperta" && (
          <span className={stili.fiocco} aria-hidden="true">
            Oggi
          </span>
        )}
      </motion.button>
    </motion.li>
  );
}
