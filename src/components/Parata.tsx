"use client";

import { useEffect, useRef, useState } from "react";
import { ascolta, movimentoRidotto } from "@/lib/cliente";
import { scopri } from "@/lib/segreti";

/**
 * Easter egg con le facce dei prof (se non ci sono foto caricate non succede nulla):
 *  - PARATA: Babbo Natale e un elfo attraversano lo schermo. Parte digitando "prof",
 *    dal terminale degli elfi, col codice Konami e, ogni tanto, da sola.
 *  - SBIRCIATA: digitando il cognome di un prof, lui sbuca dal bordo e dice una delle
 *    sue frasi celebri (si scrivono dalla console docenti).
 */

function CorpoBabbo() {
  return (
    <svg className="parata-corpo" viewBox="0 0 120 170" aria-hidden="true">
      {/* sacco */}
      <ellipse cx="24" cy="92" rx="20" ry="26" fill="#7a4a1e" />
      <path d="M30 70 Q44 60 52 72" stroke="#5a3312" strokeWidth="4" fill="none" />
      {/* gambe */}
      <g className="parata-gamba">
        <rect x="42" y="124" width="15" height="30" rx="5" fill="#a3142c" />
        <rect x="36" y="150" width="24" height="12" rx="6" fill="#1b1430" />
      </g>
      <g className="parata-gamba parata-gamba-b">
        <rect x="64" y="124" width="15" height="30" rx="5" fill="#a3142c" />
        <rect x="62" y="150" width="24" height="12" rx="6" fill="#1b1430" />
      </g>
      {/* giacca */}
      <path d="M32 72 Q60 58 88 72 L98 128 Q60 138 22 128 Z" fill="#c41e3a" />
      <rect x="55" y="68" width="10" height="62" fill="#fff" />
      <path d="M22 122 Q60 134 98 122 L99 132 Q60 144 21 132 Z" fill="#fff" />
      <rect x="27" y="100" width="66" height="11" fill="#1b1430" />
      <rect x="52" y="97" width="16" height="17" rx="3" fill="none" stroke="#f4c95d" strokeWidth="4" />
      {/* braccia */}
      <g className="parata-braccio">
        <rect x="84" y="74" width="14" height="38" rx="7" fill="#c41e3a" />
        <circle cx="91" cy="114" r="8" fill="#fff" />
      </g>
      <rect x="22" y="74" width="14" height="34" rx="7" fill="#c41e3a" />
      {/* collo di pelliccia */}
      <ellipse cx="60" cy="70" rx="26" ry="9" fill="#fff" />
    </svg>
  );
}

function CorpoElfo() {
  return (
    <svg className="parata-corpo" viewBox="0 0 120 170" aria-hidden="true">
      {/* gambe a righe e scarpe a punta */}
      <g className="parata-gamba">
        <rect x="44" y="118" width="12" height="34" rx="4" fill="#fff" />
        <path d="M44 124 h12 M44 134 h12 M44 144 h12" stroke="#c41e3a" strokeWidth="4" />
        <path d="M40 152 h18 q14 0 16 -10 q4 14 -10 18 h-24 z" fill="#0f5132" />
      </g>
      <g className="parata-gamba parata-gamba-b">
        <rect x="64" y="118" width="12" height="34" rx="4" fill="#fff" />
        <path d="M64 124 h12 M64 134 h12 M64 144 h12" stroke="#c41e3a" strokeWidth="4" />
        <path d="M60 152 h18 q14 0 16 -10 q4 14 -10 18 h-24 z" fill="#0f5132" />
      </g>
      {/* tunica con orlo a punte */}
      <path d="M36 72 Q60 60 84 72 L94 120 L84 112 L74 124 L60 112 L46 124 L36 112 L26 120 Z" fill="#1c8a57" />
      <rect x="32" y="96" width="56" height="9" fill="#7a4a1e" />
      <rect x="54" y="94" width="12" height="13" rx="2" fill="none" stroke="#f4c95d" strokeWidth="3" />
      {/* braccia */}
      <g className="parata-braccio">
        <rect x="82" y="74" width="12" height="34" rx="6" fill="#1c8a57" />
        <circle cx="88" cy="110" r="7" fill="#f0c9a0" />
      </g>
      <rect x="26" y="74" width="12" height="32" rx="6" fill="#1c8a57" />
      {/* colletto a punte rosso */}
      <path d="M36 70 L46 82 L54 70 L60 84 L66 70 L74 82 L84 70 Q60 60 36 70 Z" fill="#c41e3a" />
    </svg>
  );
}

function CappelloBabbo() {
  return (
    <svg className="parata-cappello" viewBox="0 0 120 90" aria-hidden="true">
      <path d="M14 70 Q38 4 92 22 Q112 30 108 62 Q96 40 78 40 Q62 52 60 70 Z" fill="#c41e3a" />
      <rect x="4" y="62" width="76" height="20" rx="10" fill="#fff" />
      <circle cx="108" cy="64" r="11" fill="#fff" />
    </svg>
  );
}

function CappelloElfo() {
  return (
    <svg className="parata-cappello" viewBox="0 0 120 90" aria-hidden="true">
      <path d="M12 74 Q30 20 104 8 Q84 34 80 74 Z" fill="#1c8a57" />
      <path d="M8 72 L20 84 L32 72 L44 84 L56 72 L68 84 L80 72 L84 78 L8 80 Z" fill="#c41e3a" />
      <circle cx="106" cy="8" r="8" fill="#f4c95d" />
    </svg>
  );
}

const BATTUTE = ["Ho ho ho!", "Al lavoro, elfi!", "Buon Natale!", "Consegnate su Teams!"];

/** Frasi usate quando un prof non ne ha ancora scritte di sue. */
const FRASI_DI_RISERVA = [
  "Avete consegnato su Teams?",
  "Questa la chiedo all'interrogazione.",
  "Commentate il codice!",
  "Salvate. Spesso.",
  "Chi ha toccato il mio PC?",
];

interface Archivio {
  foto: string[];
  frasi: Record<string, string[]>;
}

const indirizzo = (nome: string) => `/api/foto?nome=${encodeURIComponent(nome)}`;

export default function Parata() {
  const [giro, setGiro] = useState(0);
  const [foto, setFoto] = useState<string[]>([]);
  const [sbirciata, setSbirciata] = useState<{ n: number; src: string; frase: string } | null>(null);
  const inCorso = useRef(false);
  const archivio = useRef<Archivio | null>(null);

  useEffect(() => {
    let vivo = true;
    const timer: Array<ReturnType<typeof setTimeout>> = [];

    const carica = async (): Promise<Archivio | null> => {
      if (archivio.current) return archivio.current;
      try {
        const r = await fetch("/api/foto", { cache: "no-store" });
        if (!r.ok) return null;
        const dati = (await r.json()) as Partial<Archivio>;
        archivio.current = { foto: dati.foto ?? [], frasi: dati.frasi ?? {} };
        return archivio.current;
      } catch {
        return null;
      }
    };

    const parti = async (voluta: boolean) => {
      if (inCorso.current || movimentoRidotto() || document.hidden) return;
      inCorso.current = true;
      const dati = await carica();
      if (!vivo || !dati?.foto.length) {
        inCorso.current = false;
        return;
      }
      if (voluta) scopri("prof");
      setFoto(dati.foto.slice(0, 4).map(indirizzo));
      setGiro((g) => g + 1);
      timer.push(
        setTimeout(() => {
          inCorso.current = false;
          if (vivo) setFoto([]);
        }, 13000),
      );
    };

    const sbircia = async (e: Event) => {
      const nome = (e as CustomEvent<string>).detail;
      const dati = await carica();
      if (!vivo || !dati?.foto.includes(nome)) return;
      const frasi = dati.frasi[nome]?.length ? dati.frasi[nome] : FRASI_DI_RISERVA;
      scopri("frase");
      setSbirciata((s) => ({ n: (s?.n ?? 0) + 1, src: indirizzo(nome), frase: frasi[Math.floor(Math.random() * frasi.length)] }));
      timer.push(setTimeout(() => vivo && setSbirciata(null), 5600));
    };

    const via1 = ascolta("parata", () => void parti(true));
    const via2 = ascolta("sbircia", (e) => void sbircia(e));
    // ogni tanto passano da soli: la prima volta dopo un minuto e mezzo, poi ogni sei minuti
    timer.push(setTimeout(() => void parti(false), 90_000));
    const ogniTanto = setInterval(() => void parti(false), 6 * 60_000);

    return () => {
      vivo = false;
      via1();
      via2();
      timer.forEach(clearTimeout);
      clearInterval(ogniTanto);
    };
  }, []);

  return (
    <>
      {foto.length > 0 && (
        <div key={giro} className="parata" aria-hidden="true">
          {foto.map((src, i) => (
            <div key={src} className="parata-personaggio" style={{ animationDelay: `${-0.17 * i}s` }}>
              <span className="parata-fumetto">{BATTUTE[i % BATTUTE.length]}</span>
              {i % 2 === 0 ? <CorpoBabbo /> : <CorpoElfo />}
              {/* eslint-disable-next-line @next/next/no-img-element -- foto servita dall'API */}
              <img className="parata-faccia" src={src} alt="" />
              {i % 2 === 0 ? <CappelloBabbo /> : <CappelloElfo />}
            </div>
          ))}
        </div>
      )}

      {sbirciata && (
        <div key={sbirciata.n} className="sbirciata" role="status">
          <p>{sbirciata.frase}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto servita dall'API */}
          <img src={sbirciata.src} alt="" />
        </div>
      )}
    </>
  );
}
