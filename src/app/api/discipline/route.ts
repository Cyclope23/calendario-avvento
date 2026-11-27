import { connection } from "next/server";
import { leggiArchivio } from "@/lib/archivio";
import { disciplineConfigurate } from "@/lib/attivita";
import { erroreServer, json } from "@/lib/http";

/**
 * Per ogni classe, le discipline che hanno attività caricate: es.
 *   { "3": ["INFORMATICA"], "4": ["INFORMATICA", "SISTEMI"], "5": [] }
 * La pagina iniziale mostra allo studente solo queste.
 * (Dice soltanto QUALI discipline esistono, mai il contenuto delle attività.)
 */
export async function GET() {
  await connection(); // mai pre-render: dipende da ciò che i docenti hanno caricato
  try {
    return json({ discipline: disciplineConfigurate(await leggiArchivio()) });
  } catch (e) {
    return erroreServer(e);
  }
}
