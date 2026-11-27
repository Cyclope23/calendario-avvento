import { connection, type NextRequest } from "next/server";
import { archivioScrivibile } from "@/lib/archivio";
import {
  elencaFoto,
  eliminaFoto,
  formatoImmagine,
  leggiFoto,
  leggiFrasi,
  normalizzaNomeFoto,
  PESO_MASSIMO_FOTO,
  pulisciFrasi,
  salvaFoto,
  salvaFrasi,
} from "@/lib/foto";
import { erroreServer, json, soloAdmin } from "@/lib/http";

/** Elenco delle foto caricate; con ?nome=… restituisce l'immagine (miniatura in console). */
export async function GET(request: NextRequest) {
  await connection(); // mai pre-render: si calcola a ogni richiesta
  const negato = await soloAdmin(request);
  if (negato) return negato;

  try {
    const nome = request.nextUrl.searchParams.get("nome");
    if (nome === null) return json({ foto: await elencaFoto(), frasi: await leggiFrasi() });

    const foto = await leggiFoto(nome);
    if (!foto) return json({ errore: "non-trovata", messaggio: "Foto non trovata." }, 404);
    return new Response(foto.dati as BodyInit, {
      headers: { "Content-Type": foto.tipo, "Cache-Control": "no-store, max-age=0" },
    });
  } catch (e) {
    return erroreServer(e);
  }
}

/** Carica una foto. Corpo: { nome: "rossi", dati: "<file in base64>" } */
export async function POST(request: Request) {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;

  let corpo: { nome?: unknown; dati?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ errore: "richiesta-non-valida", messaggio: "Richiesta non valida." }, 400);
  }

  const nome = typeof corpo.nome === "string" ? normalizzaNomeFoto(corpo.nome) : null;
  if (!nome) {
    return json(
      { errore: "nome-non-valido", messaggio: "Nome non valido: usa lettere, cifre e trattini (es. rossi)." },
      400,
    );
  }
  if (typeof corpo.dati !== "string" || corpo.dati.length > PESO_MASSIMO_FOTO * 1.4) {
    return json({ errore: "file-troppo-grande", messaggio: "La foto supera 1,5 MB." }, 413);
  }

  const dati = new Uint8Array(Buffer.from(corpo.dati, "base64"));
  if (dati.length > PESO_MASSIMO_FOTO) {
    return json({ errore: "file-troppo-grande", messaggio: "La foto supera 1,5 MB." }, 413);
  }
  if (!formatoImmagine(dati)) {
    return json({ errore: "formato", messaggio: "Formato non riconosciuto: usa PNG, JPG o WebP." }, 400);
  }
  if (!archivioScrivibile()) {
    return json({ errore: "archivio", messaggio: "Archivio non configurato: serve lo store Blob." }, 503);
  }

  try {
    await salvaFoto(nome, dati);
    return json({ nome, foto: await elencaFoto() });
  } catch (e) {
    return erroreServer(e);
  }
}

/** Salva le frasi celebri di un docente. Corpo: { nome: "rossi", frasi: ["…", "…"] } */
export async function PUT(request: Request) {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;

  let corpo: { nome?: unknown; frasi?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ errore: "richiesta-non-valida", messaggio: "Richiesta non valida." }, 400);
  }
  const nome = typeof corpo.nome === "string" ? normalizzaNomeFoto(corpo.nome) : null;
  if (!nome) return json({ errore: "nome-non-valido", messaggio: "Nome non valido." }, 400);
  if (!archivioScrivibile()) {
    return json({ errore: "archivio", messaggio: "Archivio non configurato: serve lo store Blob." }, 503);
  }

  try {
    return json({ frasi: await salvaFrasi(nome, pulisciFrasi(corpo.frasi)) });
  } catch (e) {
    return erroreServer(e);
  }
}

/** Elimina una foto. Corpo: { nome: "rossi" } */
export async function DELETE(request: Request) {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;

  let corpo: { nome?: unknown };
  try {
    corpo = await request.json();
  } catch {
    return json({ errore: "richiesta-non-valida", messaggio: "Richiesta non valida." }, 400);
  }

  try {
    const rimossa = typeof corpo.nome === "string" ? await eliminaFoto(corpo.nome) : false;
    return json({ rimossa, foto: await elencaFoto() });
  } catch (e) {
    return erroreServer(e);
  }
}
