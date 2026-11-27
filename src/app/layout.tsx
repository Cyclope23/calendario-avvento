import type { Metadata, Viewport } from "next";
import { Berkshire_Swash, Fraunces, JetBrains_Mono, Nunito } from "next/font/google";
import Album from "@/components/Album";
import Avvisi from "@/components/Avvisi";
import AvvisoMovimento from "@/components/AvvisoMovimento";
import Luci from "@/components/Luci";
import Neve from "@/components/Neve";
import Parata from "@/components/Parata";
import Scena from "@/components/Scena";
import UovaDiPasqua from "@/components/UovaDiPasqua";
import { TAPPA_1 } from "@/lib/caccia";
import "./globals.css";
import "./prosa.css";

const titolo = Berkshire_Swash({ weight: "400", subsets: ["latin"], variable: "--f-titolo", display: "swap" });
const numeri = Fraunces({ subsets: ["latin"], variable: "--f-numeri", display: "swap", axes: ["SOFT", "opsz"] });
const testo = Nunito({ subsets: ["latin"], variable: "--f-testo", display: "swap" });
const codice = JetBrains_Mono({ subsets: ["latin"], variable: "--f-codice", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Calendario dell'Avvento · Indirizzo Informatico",
    template: "%s · Calendario dell'Avvento",
  },
  description:
    "24 caselle, 24 attività: una al giorno fino a Natale per le classi terze, quarte e quinte dell'indirizzo informatico.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#060a1c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="it"
      className={`${titolo.variable} ${numeri.variable} ${testo.variable} ${codice.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* Chi ha scelto «Accendi le animazioni» le ritrova accese subito, senza attendere React */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(localStorage.getItem('avvento:movimento')==='on')document.documentElement.dataset.movimento='on'}catch(e){}",
          }}
        />
        {/* Tappa 1 della caccia al tesoro: un commento visibile solo nel sorgente della pagina */}
        <div hidden dangerouslySetInnerHTML={{ __html: `<!-- 🎄 ${TAPPA_1} -->` }} />
        <Scena />
        <Neve />
        <div className="contenuto">
          <Luci />
          {children}
        </div>
        <Parata />
        <Album />
        <AvvisoMovimento />
        <Avvisi />
        <UovaDiPasqua />
      </body>
    </html>
  );
}
