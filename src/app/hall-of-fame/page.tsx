import type { Metadata } from "next";
import HallOfFame from "@/components/HallOfFame";

export const metadata: Metadata = { title: "Hall of Fame" };

export default function PaginaHallOfFame() {
  return <HallOfFame />;
}
