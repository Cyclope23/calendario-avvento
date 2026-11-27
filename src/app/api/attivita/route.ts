import { connection, type NextRequest } from "next/server";
import { leggiArchivio } from "@/lib/archivio";
import { trova } from "@/lib/attivita";
import { rifiutoCasuale, risolviTempo } from "@/lib/calendario";
import { classeValida, disciplinaValida, SCHERZI, scegliScherzo } from "@/lib/config";
import { elencaFoto } from "@/lib/foto";
import { erroreServer, json } from "@/lib/http";
import { markdownInHtml } from "@/lib/markdown";
import { giornoSbloccato, giornoValido, istanteSblocco } from "@/lib/tempo";

/**
 * Contenuto di una casella. È QUI che avviene il vero controllo:
 * se per il server il giorno non è ancora arrivato, la risposta è 403 e
 * l'attività non lascia mai il server — qualunque cosa faccia il browser.
 */
export async function GET(request: NextRequest) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const p = request.nextUrl.searchParams;
  const classe = (p.get("classe") ?? "").toUpperCase();
  const disciplina = (p.get("disciplina") ?? "").toUpperCase();
  const testoGiorno = p.get("giorno") ?? "";
  const giorno = /^\d{1,2}$/.test(testoGiorno) ? Number(testoGiorno) : NaN;

  if (!classeValida(classe) || !disciplinaValida(disciplina) || !giornoValido(giorno)) {
    return json({ errore: "parametri-non-validi", messaggio: "Classe, disciplina o giorno non validi." }, 400);
  }

  try {
    const { tempo } = await risolviTempo(p.get("anteprima"));

    if (!giornoSbloccato(giorno, tempo.adesso, tempo.anno)) {
      return json(
        {
          errore: "casella-chiusa",
          messaggio: rifiutoCasuale(),
          giorno,
          sbloccoIl: new Date(istanteSblocco(tempo.anno, giorno)).toISOString(),
          suggerimento: "Hai sete? Prova GET /api/cioccolata",
        },
        403,
      );
    }

    const voce = trova(await leggiArchivio(), classe, disciplina, giorno);
    if (!voce) return json({ giorno, attivita: null });

    if (voce.tipo === "scherzo") {
      const scherzo = scegliScherzo(voce.scherzo, classe, disciplina, giorno);
      // foto dei docenti: quelle indicate nell'attività (se esistono), altrimenti tutte quelle caricate
      const caricate = await elencaFoto();
      const foto = voce.foto ? voce.foto.filter((n) => caricate.includes(n)) : caricate;
      return json({
        giorno,
        attivita: {
          titolo: voce.titolo || SCHERZI[scherzo].esca,
          tipo: voce.tipo,
          scherzo,
          foto,
          descrizioneHtml: voce.descrizione ? markdownInHtml(voce.descrizione) : "",
          consegna: null,
          link: null,
        },
      });
    }

    return json({
      giorno,
      attivita: {
        titolo: voce.titolo,
        tipo: voce.tipo,
        descrizioneHtml: markdownInHtml(voce.descrizione),
        consegna: voce.consegna ?? null,
        link: voce.link ?? null,
      },
    });
  } catch (e) {
    return erroreServer(e);
  }
}
