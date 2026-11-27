"use client";

import { useEffect, useRef, useState } from "react";
import { ascolta, avvisa, emetti } from "@/lib/cliente";
import { scopri } from "@/lib/segreti";

const DESIDERI = [
  "Esprimi un desiderio… (no, le soluzioni in anticipo non valgono).",
  "Stella cadente avvistata! Desiderio registrato nel log degli elfi.",
  "Desiderio preso in carico. Tempo di consegna stimato: 25 dicembre.",
  "Hai trovato la luna magica. Ora prova a digitare: sudo",
];

/** Parte "viva" del cielo: luna cliccabile, stelle cadenti, slitta di Babbo Natale. */
export default function CieloVivo() {
  const luna = useRef<HTMLDivElement>(null);
  const [stella, setStella] = useState(0);
  const [volo, setVolo] = useState(0);
  const desideri = useRef(0);

  useEffect(() => {
    // La luna sta dietro al contenuto: intercettiamo il clic guardando le coordinate.
    const alClic = (e: MouseEvent) => {
      const el = luna.current;
      if (!el) return;
      const bersaglio = e.target;
      if (
        bersaglio instanceof Element &&
        bersaglio.closest("button, a, input, textarea, select, label, dialog, summary, .terminale")
      ) {
        return;
      }
      const b = el.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2);
      const dy = e.clientY - (b.top + b.height / 2);
      if (Math.hypot(dx, dy) <= b.width / 2 + 6) {
        emetti("stella");
        avvisa(DESIDERI[desideri.current++ % DESIDERI.length], "🌠");
        scopri("luna");
      }
    };
    window.addEventListener("click", alClic);

    // Parallasse: con il mouse la scena si sposta appena (stelle, luna e colline a velocità diverse).
    const scena = luna.current?.parentElement;
    const puoMuoversi =
      window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let metaX = 0;
    let metaY = 0;
    let x = 0;
    let y = 0;
    let quadro = 0;
    const passo = () => {
      x += (metaX - x) * 0.06;
      y += (metaY - y) * 0.06;
      scena?.style.setProperty("--px", x.toFixed(4));
      scena?.style.setProperty("--py", y.toFixed(4));
      quadro = Math.abs(metaX - x) + Math.abs(metaY - y) > 0.002 ? requestAnimationFrame(passo) : 0;
    };
    const alMovimento = (e: PointerEvent) => {
      metaX = (e.clientX / window.innerWidth) * 2 - 1;
      metaY = (e.clientY / window.innerHeight) * 2 - 1;
      if (!quadro) quadro = requestAnimationFrame(passo);
    };
    if (puoMuoversi) window.addEventListener("pointermove", alMovimento, { passive: true });
    const via1 = ascolta("stella", () => setStella((n) => n + 1));
    const via2 = ascolta("slitta", () => setVolo((n) => n + 1));
    return () => {
      window.removeEventListener("click", alClic);
      window.removeEventListener("pointermove", alMovimento);
      cancelAnimationFrame(quadro);
      via1();
      via2();
    };
  }, []);

  return (
    <>
      <div ref={luna} className="luna" />
      {stella > 0 && <div key={`stella-${stella}`} className="stella-cadente" />}

      <svg
        key={`slitta-${volo}`}
        className="slitta"
        data-subito={volo > 0 ? "true" : undefined}
        viewBox="0 0 300 84"
        fill="currentColor"
        stroke="currentColor"
      >
        {/* slitta */}
        <path d="M6 66 Q0 66 2 58 M6 66 H62 Q76 66 76 52" fill="none" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M12 62 V42 Q12 34 22 37 L42 42 Q54 44 58 32 L66 32 Q68 52 56 62 Z" stroke="none" />
        <path d="M20 66 V62 M50 66 V62" fill="none" strokeWidth="2" />
        {/* sacco e Babbo Natale */}
        <circle cx="19" cy="34" r="10" stroke="none" />
        <ellipse cx="38" cy="36" rx="9" ry="9" stroke="none" />
        <circle cx="40" cy="23" r="6" stroke="none" />
        <path d="M34 20 Q40 6 50 15 L46 20 Z" stroke="none" />
        <circle cx="51" cy="15" r="2.4" stroke="none" />
        {/* redini */}
        <path d="M46 32 Q150 20 262 36" fill="none" strokeWidth="0.9" opacity="0.8" />
        {/* renne */}
        {[98, 164, 230].map((cx, i) => (
          <g key={cx} transform={`translate(${cx} ${i % 2 ? 2 : 0})`}>
            <ellipse cx="0" cy="44" rx="17" ry="7" stroke="none" />
            <path d="M12 41 L23 28" fill="none" strokeWidth="5" strokeLinecap="round" />
            <ellipse cx="27" cy="26" rx="7" ry="4.2" stroke="none" />
            <path d="M24 22 L20 10 M22 16 L16 13 M21 12 L24 7 M27 22 L30 11 M29 16 L34 12" fill="none" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M10 48 L20 62 M6 49 L2 64 M-9 49 L-20 60 M-13 48 L-12 64" fill="none" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M-16 42 L-21 38" fill="none" strokeWidth="2.4" strokeLinecap="round" />
            {i === 2 && <circle className="naso" cx="34.5" cy="26" r="2.6" stroke="none" />}
          </g>
        ))}
      </svg>
    </>
  );
}
