"use client";

import { impostaMovimento, useMemoria, useSistemaRiduceMovimento } from "@/lib/cliente";

/**
 * Se il dispositivo chiede di ridurre il movimento (su iPhone: Impostazioni → Accessibilità →
 * Movimento → Riduci movimento), le animazioni partono spente. Invece di lasciare lo studente
 * a chiedersi perché non nevica, lo si dice e gli si lascia scegliere. La scelta resta salvata.
 */
export default function AvvisoMovimento() {
  const sistemaRiduce = useSistemaRiduceMovimento();
  const scelta = useMemoria("avvento:movimento");

  if (!sistemaRiduce || scelta === "on" || scelta === "off") return null;

  return (
    <aside className="avviso-movimento" role="region" aria-label="Animazioni">
      <p>
        <span aria-hidden="true">❄️</span> Sul tuo dispositivo è attivo <b>«Riduci movimento»</b>: neve, luci e
        animazioni sono spente.
      </p>
      <div>
        <button type="button" className="avviso-movimento-si" onClick={() => impostaMovimento("on")}>
          Accendi le animazioni
        </button>
        <button type="button" onClick={() => impostaMovimento("off")}>
          Lascia spente
        </button>
      </div>
    </aside>
  );
}
