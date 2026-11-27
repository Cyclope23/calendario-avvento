"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { emetti, suona } from "@/lib/cliente";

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
};

type Esito = string | Promise<string>;

function esegui(riga: string): Esito | null {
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
        "  neve | slitta | stella | jingle | prof",
        "  ping polo-nord     controlla la connessione",
        "  whoami | clear | exit",
      ].join("\n");
    case "ls":
      return Object.keys(FILE).join("   ");
    case "cat":
      if (!resto) return "cat: quale file?";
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
            return `HTTP 403 Forbidden\n${corpo.messaggio}`;
          }
          return `HTTP ${r.status} — la casella ${giorno} è già aperta: chiudi il terminale e cliccala.`;
        })
        .catch(() => "apri: server non raggiungibile");
    }
    case "sudo":
      suona("no");
      return (
        "[sudo] password di elfo-stagista: ********\n" +
        "elfo-stagista non è nel file sudoers. Questo incidente verrà segnalato a Babbo Natale."
      );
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
      return null;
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
    const esito = esegui(riga);
    if (esito === null) {
      onChiudi();
      return;
    }
    const prompt = `elfo@polo-nord:~$ ${riga}`;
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
