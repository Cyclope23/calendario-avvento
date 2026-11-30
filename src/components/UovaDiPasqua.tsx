"use client";

import { useEffect, useState } from "react";
import { ascolta, avvisa, emetti, suona } from "@/lib/cliente";
import { cannoni } from "@/lib/coriandoli";
import { scopri } from "@/lib/segreti";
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

let salutato = false;

/**
 * Sorprese nascoste (uova di Pasqua… a Natale). Ognuna vale una medaglia nell'album dei segreti.
 *  - codice Konami → bufera, slitta, coriandoli
 *  - digitare "sudo" → terminale degli elfi
 *  - digitare "hohoho" → passa la slitta · "neve" → bufera
 *  - digitare "matrix" → la neve diventa codice binario · "grinch" → il Grinch ruba le luci
 *  - digitare "prof" → Babbo Natale e l'elfo sfilano con le facce dei docenti
 *  - digitare il cognome di un prof → sbuca e dice una sua frase celebre
 *  - agitare il telefono → bufera
 *  - babbo() nella console del browser
 */
export default function UovaDiPasqua() {
  const [terminale, setTerminale] = useState(false);

  useEffect(() => {
    if (!salutato) {
      salutato = true;
      console.log(
        `%c${ALBERO}%c\n  Ciao, curioso/a! 🎄\n` +
          "  Le caselle le apre il SERVER, non il tuo orologio:\n" +
          "  cambiare la data del PC o modificare la pagina non serve.\n" +
          "  Però qui ci sono parecchi segreti da collezionare.\n" +
          "  Per cominciare, scrivi qui sotto:  babbo()\n" +
          "  (Senti anche tu profumo di torta? Il forno della casella 25 ha una ricetta segreta…)\n",
        "color:#36a873;font-family:monospace;font-size:13px;line-height:1.1",
        "color:#f4c95d;font-family:monospace;font-size:13px",
      );
    }

    // funzione richiamabile dalla console del browser
    const finestra = window as unknown as { babbo?: () => string; forno?: () => string };
    finestra.babbo = () => {
      scopri("console");
      return (
        "Ho ho ho! Medaglia «Ispettore» assegnata. Altri indizi: digita sudo sul calendario, e dai un'occhiata a /robots.txt\n" +
        "P.S. Cerchi il secondo ingrediente della torta? Chiedilo a forno()."
      );
    };
    finestra.forno = () => {
      fetch("/api/forno?ingrediente=2", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { esadecimale: string; nota: string }) =>
          console.log(
            `%c🥧 Ingrediente n. 2 (cifrato):%c ${d.esadecimale}\n   ${d.nota}`,
            "color:#f4c95d;font-weight:bold",
            "color:inherit;font-family:monospace",
          ),
        )
        .catch(() => console.log("Il forno non risponde: riprova tra poco."));
      return "Il forno sta scaldando l'ingrediente… guarda qui sotto.";
    };

    // nomi delle foto dei prof: digitandone uno, quel prof sbuca con una frase
    let nomiProf: string[] = [];
    fetch("/api/foto", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((dati: { foto?: string[] } | null) => {
        nomiProf = (dati?.foto ?? []).filter((n) => n.length >= 3);
      })
      .catch(() => undefined);

    let konami = 0;
    let digitato = "";
    let grinchFinoA: ReturnType<typeof setTimeout> | null = null;

    const alTasto = (e: KeyboardEvent) => {
      const dove = e.target;
      if (dove instanceof Element && dove.closest("input, textarea, select, [contenteditable]")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.documentElement.dataset.gioco) return; // durante «Torta in faccia» i tasti servono al gioco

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
          scopri("konami");
        }
      } else {
        konami = e.key === KONAMI[0] ? 1 : 0;
      }

      // parole magiche
      if (e.key.length !== 1) return;
      digitato = (digitato + e.key.toLowerCase()).slice(-24);
      const finisceCon = (parola: string) => digitato.endsWith(parola);

      const prof = nomiProf.find((n) => finisceCon(n));
      if (prof) {
        digitato = "";
        window.dispatchEvent(new CustomEvent("avvento:sbircia", { detail: prof }));
      } else if (finisceCon("sudo")) {
        digitato = "";
        setTerminale(true);
        scopri("terminale");
      } else if (finisceCon("hohoho")) {
        digitato = "";
        emetti("slitta");
        suona("jingle");
        avvisa("Ho ho ho! Slitta in decollo dalla pista 25.", "🎅");
        scopri("hohoho");
      } else if (finisceCon("prof")) {
        digitato = "";
        emetti("parata");
      } else if (finisceCon("matrix")) {
        digitato = "";
        emetti("matrix");
        avvisa("Segui il coniglio bianco… anzi, la renna.", "🟩");
        scopri("matrix");
      } else if (finisceCon("grinch")) {
        digitato = "";
        emetti("grinch");
      } else if (finisceCon("neve")) {
        digitato = "";
        emetti("bufera");
        avvisa("Allerta meteo: bufera in arrivo dal Polo Nord.", "🌨️");
        scopri("neve");
      }
    };

    // il Grinch ruba le luci per qualche secondo
    const grinch = () => {
      document.documentElement.dataset.grinch = "si";
      avvisa("Il Grinch ha rubato le luci! Tornano tra poco…", "😈");
      scopri("grinch");
      if (grinchFinoA) clearTimeout(grinchFinoA);
      grinchFinoA = setTimeout(() => delete document.documentElement.dataset.grinch, 10_000);
    };

    // agitare il telefono scatena una bufera
    let ultimo: { x: number; y: number; z: number } | null = null;
    let scosse = 0;
    let primaScossa = 0;
    let riposo = 0;
    const alMovimento = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      const adesso = performance.now();
      if (ultimo && adesso > riposo) {
        const scarto = Math.abs(a.x - ultimo.x) + Math.abs(a.y - ultimo.y) + Math.abs(a.z - ultimo.z);
        if (scarto > 24) {
          if (adesso - primaScossa > 1200) {
            scosse = 0;
            primaScossa = adesso;
          }
          if (++scosse >= 3) {
            scosse = 0;
            riposo = adesso + 8000;
            emetti("bufera");
            avvisa("Hai agitato la palla di neve!", "📱");
            scopri("scuoti");
          }
        }
      }
      ultimo = { x: a.x, y: a.y, z: a.z };
    };

    window.addEventListener("keydown", alTasto);
    window.addEventListener("devicemotion", alMovimento);
    const via1 = ascolta("terminale", () => setTerminale(true));
    const via2 = ascolta("grinch", grinch);
    return () => {
      window.removeEventListener("keydown", alTasto);
      window.removeEventListener("devicemotion", alMovimento);
      via1();
      via2();
      if (grinchFinoA) clearTimeout(grinchFinoA);
      delete document.documentElement.dataset.grinch;
      delete finestra.babbo;
      delete finestra.forno;
    };
  }, []);

  return terminale ? <Terminale onChiudi={() => setTerminale(false)} /> : null;
}
