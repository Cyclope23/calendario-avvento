"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { emetti, suona } from "@/lib/cliente";
import { OBBLIGATORI, obbligatoriTrovati, riscatta, scopri, segretiTrovati } from "@/lib/segreti";

const BENVENUTO = [
  "ElfOS 25.12 (kernel renna-6.1) — Officina di Babbo Natale",
  "Accesso come: elfo-stagista",
  'Digita "help" per i comandi, "exit" per uscire.',
  "",
];

const FILE: Record<string, string> = {
  "leggimi.txt":
    "Le caselle si aprono un giorno alla volta.\nL'orario lo decide il server del Polo Nord: il tuo orologio qui non conta.",
  "lista_buoni.txt": "Tutti gli studenti che consegnano su Teams in tempo.\n(La lista è ancora in aggiornamento…)",
  "lista_cattivi.txt": "1. Chi cambia la data di Windows\n2. Chi chiama /api/attivita?giorno=24 con curl\n3. Il Grinch",
  "soluzioni.zip": "Errore: archivio cifrato con chiave RSA-4096 custodita dalla Befana.",
  "ricetta.txt":
    "TORTA DI NATALE — ricetta segreta del forno della casella 25\n" +
    "Ingredienti: 2. Il forno si accende il 25 dicembre… oppure prima, per chi li trova entrambi.\n" +
    "  1. È qui, ma chi lo ha nascosto conosceva bene ls. I file che iniziano con un punto non si vedono.\n" +
    "  2. Lo custodisce la console del browser. Chiedi prima a babbo(): lui sa chi chiamare.\n" +
    "Quando li hai: inforna PRIMO-SECONDO",
};

/** File nascosti: compaiono solo con «ls -a». */
const NASCOSTI = [".", "..", ".ingrediente"];

async function inforna(ricetta: string): Promise<string> {
  try {
    const r = await fetch("/api/forno", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ricetta }),
    });
    const dati = (await r.json()) as { ok?: boolean; messaggio?: string };
    if (!dati.ok) {
      suona("no");
      return `inforna: ${dati.messaggio ?? "qualcosa è andato storto"}`;
    }
    scopri("pasticcere");
    emetti("forno");
    suona("jingle");
    return [
      "Preriscaldamento… 180 °C… 200 °C… 🔥",
      "    (  )   (   )  )",
      "     ) (    )  (  (",
      "   _____________________",
      "  |  🥧 🥧 🥧 🥧 🥧 🥧 🥧  |",
      "  |_____________________|",
      dati.messaggio ?? "Il forno è acceso!",
      "Chiudi il terminale (exit) e cerca la casella 25. Shh: non dirlo a tutti.",
    ].join("\n");
  } catch {
    return "inforna: server non raggiungibile";
  }
}

type Esito = string | Promise<string>;

/** Valori speciali: chiudere il terminale, oppure mostrare la cronologia (la conosce solo il componente). */
const USCITA = Symbol("uscita");

function esegui(riga: string): Esito | null | typeof USCITA {
  const [comando, ...argomenti] = riga.trim().split(/\s+/);
  const resto = argomenti.join(" ");

  switch (comando.toLowerCase()) {
    case "":
      return "";
    case "help":
    case "aiuto":
      return [
        "Comandi disponibili:",
        "  ls                 elenca i file",
        "  cat <file>         mostra un file",
        "  date               ora del server (l'unica che conta)",
        "  apri <giorno>      prova ad aprire una casella",
        "  sudo <comando>     …prova pure",
        "  riscatta <codice>  riscatta un codice segreto trovato in giro",
        "  segreti            apre l'album dei segreti",
        "  caccia             come comincia la caccia al tesoro",
        "  forno              com'è messo il forno della casella 25",
        "  xxd -r -p <hex>    trasforma byte esadecimali in testo",
        "  base64 -d <testo>  decodifica un testo in base64",
        "  git log | git remote -v | top | traceroute polo-nord | ssh babbo@polo-nord",
        "  neve | slitta | stella | jingle | prof | matrix | sl",
        "  ping polo-nord     controlla la connessione",
        "  whoami | history | clear | exit",
      ].join("\n");
    case "ls":
    case "dir":
      return [...(/^-\w*a/.test(resto) ? NASCOSTI : []), ...Object.keys(FILE)].join("   ");
    case "cat":
      if (!resto) return "cat: quale file?";
      if (resto === ".ingrediente" || resto === "./.ingrediente") {
        return fetch("/api/forno?ingrediente=1", { cache: "no-store" })
          .then((r) => r.json())
          .then((d: { testo: string; nota: string }) => `Ingrediente n. 1: ${d.testo}\n(${d.nota})`)
          .catch(() => "cat: .ingrediente: il server non risponde");
      }
      return FILE[resto] ?? `cat: ${resto}: file o directory non esistente`;
    case "whoami":
      return "elfo-stagista (gruppi: impacchettatori, non-sudoers)";
    case "date":
    case "data":
      return fetch("/api/stato?classe=3&disciplina=INFORMATICA", { cache: "no-store" })
        .then((r) => r.json())
        .then((s: { oraServer: number }) => {
          const server = new Date(s.oraServer);
          const formato = new Intl.DateTimeFormat("it-IT", {
            dateStyle: "full",
            timeStyle: "medium",
            timeZone: "Europe/Rome",
          });
          const scarto = Math.round((Date.now() - s.oraServer) / 1000);
          return (
            `Server (Polo Nord): ${formato.format(server)}\n` +
            `Il tuo dispositivo:  ${formato.format(new Date())}\n` +
            (Math.abs(scarto) > 90
              ? `Scarto di ${scarto} s: il tuo orologio racconta bugie. Non importa: vale quello del server.`
              : "Orologi allineati. Bravo/a.")
          );
        })
        .catch(() => "date: server non raggiungibile");
    case "apri":
    case "open": {
      const giorno = Number(argomenti[0]);
      if (!Number.isInteger(giorno) || giorno < 1 || giorno > 24) return "uso: apri <giorno da 1 a 24>";
      return fetch(`/api/attivita?classe=3&disciplina=INFORMATICA&giorno=${giorno}`, { cache: "no-store" })
        .then(async (r) => {
          if (r.status === 403) {
            const corpo = (await r.json()) as { messaggio: string };
            scopri("impaziente");
            return `HTTP 403 Forbidden\n${corpo.messaggio}`;
          }
          return `HTTP ${r.status} — la casella ${giorno} è già aperta: chiudi il terminale e cliccala.`;
        })
        .catch(() => "apri: server non raggiungibile");
    }
    case "inforna":
    case "inforno":
      if (!resto) return "uso: inforna PRIMO-SECONDO   (leggi ricetta.txt)";
      return inforna(resto);
    case "sudo":
      if (argomenti[0]?.toLowerCase() === "inforna") {
        return argomenti.length > 1 ? inforna(argomenti.slice(1).join(" ")) : "uso: sudo inforna PRIMO-SECONDO";
      }
      suona("no");
      return (
        "[sudo] password di elfo-stagista: ********\n" +
        "elfo-stagista non è nel file sudoers. Questo incidente verrà segnalato a Babbo Natale."
      );
    case "riscatta":
      if (!resto) return "uso: riscatta <codice>";
      return riscatta(resto);
    case "segreti":
    case "album":
      emetti("album");
      return `Hai trovato ${obbligatoriTrovati(segretiTrovati())} segreti su ${OBBLIGATORI.length}. Apro l'album…`;
    case "forno":
      return fetch("/api/forno", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { aperto: boolean }) =>
          d.aperto
            ? "Forno acceso 🔥: la casella 25 è aperta. Buon divertimento (e buona mira)."
            : "Forno spento 🔒. Si accende da solo il 25 dicembre.\nChi ha fretta trova la ricetta qui dentro: un file con un nome che sa di torta.",
        )
        .catch(() => "forno: server non raggiungibile");
    case "xxd": {
      const hex = argomenti.filter((a) => !a.startsWith("-")).join("").replace(/^0x/i, "");
      if (!argomenti.includes("-r") || !hex) return "uso: xxd -r -p <byte esadecimali>   (es. xxd -r -p 63 69 61 6f)";
      if (!/^([0-9a-f]{2})+$/i.test(hex)) return "xxd: servono coppie di cifre esadecimali (0-9, a-f)";
      return new TextDecoder().decode(Uint8Array.from(hex.match(/../g)!, (b) => parseInt(b, 16)));
    }
    case "caccia":
      return (
        "Caccia al tesoro in 5 tappe.\n" +
        "Tappa 1: il sorgente di questa pagina (Ctrl+U, oppure tasto destro → Visualizza sorgente).\n" +
        "Cerca un commento. Da lì in poi ti servono: scheda Rete, base64, una richiesta POST.\n" +
        "Qui dentro trovi un aiuto: base64 -d <testo>"
      );
    case "base64": {
      const testo = argomenti.filter((a) => a !== "-d" && a !== "--decode").join("");
      if (!testo) return "uso: base64 -d <testo>";
      try {
        const byte = Uint8Array.from(atob(testo), (c) => c.charCodeAt(0));
        return new TextDecoder().decode(byte);
      } catch {
        return "base64: input non valido";
      }
    }
    case "sl":
      emetti("slitta");
      scopri("treno");
      return (
        "      ====        ________                ___________\n" +
        "  _D _|  |_______/        \\__I_I_____===__|_________|\n" +
        "   |(_)---  |   H\\________/ |   |        =|___ ___|\n" +
        "   /     |  |   H  |  |     |   |         ||_| |_||\n" +
        "Volevi scrivere «ls»? Intanto è partita la slitta."
      );
    case "git":
      if (argomenti[0] === "remote") {
        return [
          "origin  https://github.com/█████████/calendario-avvento.git (fetch)",
          "origin  https://github.com/█████████/calendario-avvento.git (push)",
          "",
          "Il nome utente l'hanno oscurato gli elfi della sicurezza. Però si lasciano scappare un indovinello:",
          "ha un occhio solo, come i giganti dell'Odissea, e porta sulla maglia il numero 23.",
        ].join("\n");
      }
      if (argomenti[0] !== "log") return "git: prova «git log» oppure «git remote -v»";
      return [
        "commit 25122026 (HEAD -> natale)",
        "Author: Babbo Natale <babbo@polo-nord>",
        "    fix: le renne non partivano con la neve fresca",
        "",
        "commit 24122026",
        "Author: Elfo Stagista <stagista@polo-nord>",
        "    feat: aggiunti 2 miliardi di regali (non testato)",
        "",
        "commit 06122026",
        "Author: Il Grinch <grinch@monte-briciolaio>",
        "    revert: \"Natale\"   ← respinto in code review",
        "",
        "(Questo è il log degli elfi. Quello vero, con il codice del calendario, sta su un server remoto: git remote -v)",
      ].join("\n");
    case "top":
    case "ps":
      return [
        "  PID UTENTE     %CPU  COMANDO",
        "    1 babbo       2.0  lista-buoni --aggiorna",
        "   24 elfo-capo  87.5  impacchetta --tutto --subito",
        "   25 rudolph     0.3  naso --luminosita=max",
        "  404 grinch      0.0  [zombie]",
        " 1225 stagista   99.9  cerca-soluzioni-in-anticipo (inutile)",
      ].join("\n");
    case "traceroute":
    case "tracert":
      return [
        "traceroute verso polo-nord, 9 salti al massimo",
        " 1  casa-tua        1 ms",
        " 2  dasher          8 ms",
        " 3  dancer         12 ms",
        " 4  prancer        15 ms",
        " 5  vixen          19 ms",
        " 6  comet          21 ms",
        " 7  cupid          22 ms",
        " 8  donner-blitzen 24 ms",
        " 9  rudolph        25 ms  (naso rosso: destinazione raggiunta)",
      ].join("\n");
    case "ssh":
      return "babbo@polo-nord: Permission denied (publickey, biscotti). Hai provato a lasciare latte e biscotti?";
    case "matrix":
      emetti("matrix");
      scopri("matrix");
      return "Pillola rossa ingerita. Guarda la neve.";
    case "history":
      return null;
    case "man":
      return "NATALE(25)\n\nNOME\n    natale — festa annuale; vedi anche: riposo(1), panettone(8)\n\nBUG\n    Dura troppo poco.";
    case "rm":
      return "rm: impossibile rimuovere il Natale: operazione non permessa";
    case "ping":
      return (
        "PING polo-nord (90.0.0.0): 56 byte di dati\n" +
        "64 byte da polo-nord: icmp_seq=1 ttl=25 tempo=24.12 ms\n" +
        "64 byte da polo-nord: icmp_seq=2 ttl=25 tempo=25.12 ms\n" +
        "--- 2 pacchetti trasmessi, 2 ricevuti, 0% pacchetti (regalo) persi ---"
      );
    case "curl":
    case "wget":
      return 'Suggerimento: prova davvero  curl -i "' + window.location.origin + '/api/cioccolata"';
    case "neve":
    case "bufera":
      emetti("bufera");
      return "Bufera avviata. Copritevi.";
    case "slitta":
    case "hohoho":
      emetti("slitta");
      return "Ho ho ho! Slitta autorizzata al decollo.";
    case "prof":
    case "elfi":
      emetti("parata");
      return "Attenzione: docenti in transito sul fondo dello schermo.";
    case "stella":
      emetti("stella");
      return "Stella cadente lanciata. Esprimi un desiderio.";
    case "jingle":
      suona("jingle", true);
      return "♪ ♫ ♪";
    case "vim":
    case "nano":
    case "emacs":
      return `${comando}: per uscire servirebbe un miracolo di Natale. Meglio di no.`;
    case "exit":
    case "quit":
    case "logout":
      return USCITA;
    default:
      return `${comando}: comando non trovato. Prova "help".`;
  }
}

/** Terminale finto, per studenti di informatica curiosi. Si apre digitando "sudo". */
export default function Terminale({ onChiudi }: { onChiudi: () => void }) {
  const [righe, setRighe] = useState<string[]>(BENVENUTO);
  const [testo, setTesto] = useState("");
  const fine = useRef<HTMLPreElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const storia = useRef<string[]>([]);
  const posizione = useRef(0);

  useEffect(() => {
    campo.current?.focus();
  }, []);

  useEffect(() => {
    fine.current?.scrollTo({ top: fine.current.scrollHeight });
  }, [righe]);

  const invia = (e: FormEvent) => {
    e.preventDefault();
    const riga = testo;
    setTesto("");
    if (riga.trim()) storia.current.push(riga);
    posizione.current = storia.current.length;

    if (riga.trim().toLowerCase() === "clear") {
      setRighe([]);
      return;
    }
    const prompt = `elfo@polo-nord:~$ ${riga}`;
    let esito = esegui(riga);
    if (esito === USCITA) {
      onChiudi();
      return;
    }
    if (esito === null) esito = storia.current.map((c, i) => `${String(i + 1).padStart(3)}  ${c}`).join("\n"); // history
    if (typeof esito === "string") {
      setRighe((r) => [...r, prompt, ...(esito ? [esito] : [])].slice(-200));
    } else {
      setRighe((r) => [...r, prompt].slice(-200));
      void esito.then((t) => setRighe((r) => [...r, t].slice(-200)));
    }
  };

  return (
    <section
      className="terminale"
      role="dialog"
      aria-label="Terminale degli elfi"
      onKeyDown={(e) => {
        if (e.key === "Escape") onChiudi();
        if (e.key === "ArrowUp" && storia.current.length) {
          e.preventDefault();
          posizione.current = Math.max(0, posizione.current - 1);
          setTesto(storia.current[posizione.current] ?? "");
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          posizione.current = Math.min(storia.current.length, posizione.current + 1);
          setTesto(storia.current[posizione.current] ?? "");
        }
      }}
    >
      <header>
        <span>🎄 elfo@polo-nord: ~</span>
        <button type="button" onClick={onChiudi} aria-label="Chiudi il terminale">
          ✕
        </button>
      </header>
      <pre ref={fine} onClick={() => campo.current?.focus()}>
        {righe.join("\n")}
      </pre>
      <form onSubmit={invia}>
        <span aria-hidden="true">elfo@polo-nord:~$</span>
        <input
          ref={campo}
          value={testo}
          onChange={(e) => setTesto(e.target.value)}
          aria-label="Comando"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={120}
        />
      </form>
    </section>
  );
}
