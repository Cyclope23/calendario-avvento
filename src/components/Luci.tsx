"use client";

import { useState } from "react";
import { avvisa } from "@/lib/cliente";
import { scopri } from "@/lib/segreti";

const MODI = ["Lampeggio classico", "Luci fisse", "Modalità discoteca del Polo Nord", "Arcobaleno"];

/** Filo di luci in cima alla pagina. Toccando una lampadina cambia il programma. */
export default function Luci() {
  const [modo, setModo] = useState(0);

  const cambia = () => {
    const prossimo = (modo + 1) % MODI.length;
    setModo(prossimo);
    avvisa(`Centralina luci: ${MODI[prossimo]}`, "💡");
    scopri("luci");
  };

  return (
    <ul className="luci" data-modo={modo} aria-hidden="true" onClick={(e) => (e.target as Element).tagName === "LI" && cambia()}>
      {Array.from({ length: 44 }, (_, i) => (
        <li key={i} />
      ))}
    </ul>
  );
}
