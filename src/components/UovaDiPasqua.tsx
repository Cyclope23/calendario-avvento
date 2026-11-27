"use client";

import { useEffect, useState } from "react";
import { ascolta, avvisa, emetti, suona } from "@/lib/cliente";
import { cannoni } from "@/lib/coriandoli";
import Terminale from "./Terminale";

const KONAMI = [
  "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
  "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a",
];

const ALBERO = `
            *
           /_\\
          /o  \\
         /_   _\\
         /  o  \\
        /_  *  _\\
        /  o    \\
       /_________\\
           |_|
`;

/**
 * Sorprese nascoste (uova di Pasqua… a Natale):
 *  - codice Konami → bufera di neve
 *  - digitare "sudo" → terminale degli elfi
 *  - digitare "hohoho" → passa la slitta
 *  - digitare "neve" → bufera
 *  - digitare "prof" → Babbo Natale e l'elfo sfilano con le facce dei docenti
 *  - un saluto nella console del browser per chi apre gli strumenti di sviluppo
 */
let salutato = false;

export default function UovaDiPasqua() {
  const [terminale, setTerminale] = useState(false);

  useEffect(() => {
    if (!salutato) {
      salutato = true;
      console.log(
      `%c${ALBERO}%c\n  Ciao, curioso/a! 🎄\n` +
        "  Le caselle le apre il SERVER, non il tuo orologio:\n" +
        "  cambiare la data del PC o modificare la pagina non serve.\n" +
        "  Però… sul calendario prova a digitare:  sudo\n" +
        "  (e se hai sete: GET /api/cioccolata)\n",
      "color:#36a873;font-family:monospace;font-size:13px;line-height:1.1",
      "color:#f4c95d;font-family:monospace;font-size:13px",
      );
    }

    let konami = 0;
    let digitato = "";

    const alTasto = (e: KeyboardEvent) => {
      const dove = e.target;
      if (dove instanceof Element && dove.closest("input, textarea, select, [contenteditable]")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // codice Konami
      const atteso = KONAMI[konami];
      if (e.key === atteso || e.key.toLowerCase() === atteso) {
        konami++;
        if (konami === KONAMI.length) {
          konami = 0;
          emetti("bufera");
          emetti("slitta");
          emetti("parata");
          cannoni();
          suona("jingle");
          avvisa("Codice Konami! +30 vite e una bufera di neve.", "🎮");
        }
      } else {
        konami = e.key === KONAMI[0] ? 1 : 0;
      }

      // parole magiche
      if (e.key.length === 1) {
        digitato = (digitato + e.key.toLowerCase()).slice(-12);
        if (digitato.endsWith("sudo")) {
          digitato = "";
          setTerminale(true);
        } else if (digitato.endsWith("hohoho")) {
          digitato = "";
          emetti("slitta");
          suona("jingle");
          avvisa("Ho ho ho! Slitta in decollo dalla pista 25.", "🎅");
        } else if (digitato.endsWith("prof")) {
          digitato = "";
          emetti("parata");
        } else if (digitato.endsWith("neve")) {
          digitato = "";
          emetti("bufera");
          avvisa("Allerta meteo: bufera in arrivo dal Polo Nord.", "🌨️");
        }
      }
    };

    window.addEventListener("keydown", alTasto);
    const via = ascolta("terminale", () => setTerminale(true));
    return () => {
      window.removeEventListener("keydown", alTasto);
      via();
    };
  }, []);

  return terminale ? <Terminale onChiudi={() => setTerminale(false)} /> : null;
}
