import { connection, type NextRequest } from "next/server";
import { elencaFoto, leggiFoto, leggiFrasi } from "@/lib/foto";
import { erroreServer, json } from "@/lib/http";

/**
 * Foto dei docenti (ritagli del volto) usate negli scherzi e negli easter egg.
 *   GET /api/foto            → { foto: ["rossi", "bianchi"], frasi: { rossi: ["…"] } }
 *   GET /api/foto?nome=rossi → l'immagine
 *
 * Non sono un segreto come le attività (compaiono anche in un easter egg sempre
 * attivo), ma restano fuori dal repository: stanno nell'archivio privato e i
 * docenti possono sostituirle o eliminarle dalla console in qualsiasi momento.
 */
export async function GET(request: NextRequest) {
  await connection(); // mai pre-render: dipende da ciò che i docenti hanno caricato
  const nome = request.nextUrl.searchParams.get("nome");

  try {
    if (nome === null) {
      const foto = await elencaFoto();
      const tutte = await leggiFrasi();
      // solo le frasi dei prof che hanno una foto caricata
      const frasi = Object.fromEntries(foto.filter((n) => tutte[n]).map((n) => [n, tutte[n]]));
      return json({ foto, frasi });
    }

    const foto = await leggiFoto(nome);
    if (!foto) return json({ errore: "non-trovata", messaggio: "Foto non trovata." }, 404);

    return new Response(foto.dati as BodyInit, {
      headers: {
        "Content-Type": foto.tipo,
        "Cache-Control": "public, max-age=300",
        "Content-Disposition": "inline",
      },
    });
  } catch (e) {
    return erroreServer(e);
  }
}
