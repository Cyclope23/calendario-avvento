import type { Metadata } from "next";
import ConsoleAdmin from "@/components/ConsoleAdmin";

export const metadata: Metadata = { title: "Console docenti" };

/**
 * Guscio statico: non contiene dati. Tutto passa dalle API /api/admin/*,
 * che verificano il cookie di sessione a ogni richiesta.
 */
export default function PaginaAdmin() {
  return <ConsoleAdmin />;
}
