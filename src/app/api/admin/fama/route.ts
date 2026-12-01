import { connection } from "next/server";
import { archivioScrivibile } from "@/lib/archivio";
import { leggiFama, modificaFama } from "@/lib/fama";
import { erroreServer, json, soloAdmin } from "@/lib/http";

/**
 * Moderazione della Hall of Fame (solo docenti).
 *   GET                       → { voci }  tutte, comprese quelle in attesa
 *   PATCH  { id }             → approva
 *   DELETE { id }             → elimina (rifiuta oppure toglie un nome già approvato)
 */
export async function GET(request: Request) {
  await connection();
  const negato = await soloAdmin(request);
  if (negato) return negato;
  try {
    return json({ voci: (await leggiFama()).sort((a, b) => b.quando - a.quando) });
  } catch (e) {
    return erroreServer(e);
  }
}

async function leggiId(request: Request): Promise<string | null> {
  try {
    const { id } = (await request.json()) as { id?: unknown };
    return typeof id === "string" && id.length <= 64 ? id : null;
  } catch {
    return null;
  }
}

async function cambia(request: Request, azione: "approva" | "elimina") {
  const negato = await soloAdmin(request, true);
  if (negato) return negato;
  if (!archivioScrivibile()) return json({ messaggio: "Archivio in sola lettura." }, 503);
  const id = await leggiId(request);
  if (!id) return json({ messaggio: "Richiesta non valida." }, 400);
  try {
    const voci = await modificaFama((tutte) => {
      const nuove =
        azione === "elimina"
          ? tutte.filter((v) => v.id !== id)
          : tutte.map((v) => (v.id === id ? { ...v, stato: "approvata" as const } : v));
      return { voci: nuove, risultato: nuove };
    });
    return json({ voci: voci.sort((a, b) => b.quando - a.quando) });
  } catch (e) {
    return erroreServer(e);
  }
}

export async function PATCH(request: Request) {
  return cambia(request, "approva");
}

export async function DELETE(request: Request) {
  return cambia(request, "elimina");
}
