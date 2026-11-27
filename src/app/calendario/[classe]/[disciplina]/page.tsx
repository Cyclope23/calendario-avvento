import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Calendario from "@/components/Calendario";
import { CLASSI, classeValida, DISCIPLINE, disciplinaValida, INFO_CLASSI, INFO_DISCIPLINE } from "@/lib/config";

type Parametri = { params: Promise<{ classe: string; disciplina: string }> };

/**
 * La pagina è un guscio statico: NON contiene date né attività.
 * Tutto ciò che dipende dal giorno arriva dalle API, calcolato dal server
 * a ogni richiesta (vedi /api/stato e /api/attivita).
 */
export function generateStaticParams() {
  return CLASSI.flatMap((classe) =>
    DISCIPLINE.map((disciplina) => ({
      classe,
      disciplina: disciplina.toLowerCase(),
    })),
  );
}

export async function generateMetadata({ params }: Parametri): Promise<Metadata> {
  const { classe, disciplina } = await params;
  const d = disciplina.toUpperCase();
  if (!classeValida(classe) || !disciplinaValida(d)) return { title: "Pagina non trovata" };
  return { title: `${INFO_CLASSI[classe].ordinale} · ${INFO_DISCIPLINE[d].nome}` };
}

/** Legge classe e disciplina dall'indirizzo (dentro <Suspense>, così la navigazione resta immediata). */
async function Contenuto({ params }: Parametri) {
  const { classe, disciplina } = await params;
  const d = disciplina.toUpperCase();
  if (!classeValida(classe) || !disciplinaValida(d)) notFound();
  return <Calendario classe={classe} disciplina={d} />;
}

export default function PaginaCalendario({ params }: Parametri) {
  return (
    <Suspense
      fallback={
        <p style={{ textAlign: "center", padding: "12vh 20px", color: "var(--ghiaccio)" }} role="status">
          Apro il calendario…
        </p>
      }
    >
      <Contenuto params={params} />
    </Suspense>
  );
}
