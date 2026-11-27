"use client";

import { useEffect, useRef } from "react";
import { ascolta, leggiMemoria, movimentoRidotto } from "@/lib/cliente";

interface Fiocco {
  x: number;
  y: number;
  r: number;
  vy: number;
  fase: number;
  ampiezza: number;
  alfa: number;
  extra: boolean; // fiocchi aggiunti dalla bufera
}

/** Neve su canvas: tre profondità, vento che cambia, fiocchi che scansano il mouse. */
export default function Neve() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const riduci = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let fiocchi: Fiocco[] = [];
    let quadro = 0;
    let ultimo = 0;
    let vento = 0;
    let ventoMeta = 0;
    let cambioVento = 0;
    let fineBufera = 0;
    let fineMatrix = 0;
    const mouse = { x: -9999, y: -9999 };

    // fiocco pre-disegnato (più veloce di tanti gradienti)
    const stampo = document.createElement("canvas");
    stampo.width = stampo.height = 32;
    const sc = stampo.getContext("2d");
    if (sc) {
      const g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(255,255,255,.85)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      sc.fillStyle = g;
      sc.fillRect(0, 0, 32, 32);
    }

    const nuovo = (extra: boolean, inAlto = false): Fiocco => {
      const profondita = Math.random();
      return {
        x: Math.random() * w,
        y: inAlto ? -10 - Math.random() * h * 0.3 : Math.random() * h,
        r: 1.2 + profondita * 3.6,
        vy: 18 + profondita * 62,
        fase: Math.random() * Math.PI * 2,
        ampiezza: 8 + Math.random() * 26,
        alfa: 0.35 + profondita * 0.6,
        extra,
      };
    };

    const quanti = () => Math.round(Math.max(40, Math.min(210, (w * h) / 10500)));

    const ridimensiona = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = fiocchi.filter((f) => !f.extra);
      const meta = quanti();
      while (base.length < meta) base.push(nuovo(false));
      fiocchi = base.slice(0, meta).concat(fiocchi.filter((f) => f.extra));
    };

    const attiva = () => leggiMemoria("avvento:neve") !== "off" && !movimentoRidotto() && !document.hidden;

    const disegna = (t: number) => {
      const dt = Math.min(0.05, (t - ultimo) / 1000 || 0);
      ultimo = t;
      const inBufera = t < fineBufera;

      if (t > cambioVento) {
        ventoMeta = (Math.random() - 0.5) * (inBufera ? 420 : 70);
        cambioVento = t + 3000 + Math.random() * 5000;
      }
      vento += (ventoMeta - vento) * Math.min(1, dt * 0.6);

      ctx.clearRect(0, 0, w, h);
      const velocita = inBufera ? 2.6 : 1;

      for (let i = fiocchi.length - 1; i >= 0; i--) {
        const f = fiocchi[i];
        f.fase += dt * (0.6 + f.r * 0.12);
        f.y += f.vy * velocita * dt;
        f.x += (vento * (f.r / 4.8) + Math.sin(f.fase) * f.ampiezza) * dt;

        // i fiocchi scansano il puntatore
        const dx = f.x - mouse.x;
        const dy = f.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 8100 && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const spinta = ((90 - d) / 90) * 160 * dt;
          f.x += (dx / d) * spinta;
          f.y += (dy / d) * spinta;
        }

        if (f.y > h + 10) {
          if (f.extra && !inBufera) {
            fiocchi.splice(i, 1);
            continue;
          }
          f.y = -10;
          f.x = Math.random() * w;
        }
        if (f.x > w + 12) f.x = -12;
        else if (f.x < -12) f.x = w + 12;

        ctx.globalAlpha = f.alfa;
        if (t < fineMatrix) {
          // pillola rossa: i fiocchi diventano cifre binarie verdi
          ctx.fillStyle = "#4dff88";
          ctx.font = `${Math.round(7 + f.r * 3)}px monospace`;
          ctx.fillText(f.ampiezza > 21 ? "1" : "0", f.x, f.y);
        } else {
          ctx.drawImage(stampo, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
        }
      }
      ctx.globalAlpha = 1;
      quadro = requestAnimationFrame(disegna);
    };

    const avvia = () => {
      cancelAnimationFrame(quadro);
      if (attiva()) {
        ultimo = performance.now();
        quadro = requestAnimationFrame(disegna);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    const bufera = () => {
      fineBufera = performance.now() + 14000;
      cambioVento = 0;
      const aggiunta = Math.min(520, quanti() * 3);
      for (let i = 0; i < aggiunta; i++) fiocchi.push(nuovo(true, true));
      avvia();
    };

    const alMouse = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    ridimensiona();
    avvia();

    window.addEventListener("resize", ridimensiona);
    window.addEventListener("pointermove", alMouse, { passive: true });
    document.addEventListener("visibilitychange", avvia);
    riduci.addEventListener("change", avvia);
    const via0 = ascolta("matrix", () => {
      fineMatrix = performance.now() + 14000;
      avvia();
    });
    const via1 = ascolta("bufera", bufera);
    const via2 = ascolta("memoria", avvia);

    return () => {
      cancelAnimationFrame(quadro);
      window.removeEventListener("resize", ridimensiona);
      window.removeEventListener("pointermove", alMouse);
      document.removeEventListener("visibilitychange", avvia);
      riduci.removeEventListener("change", avvia);
      via0();
      via1();
      via2();
    };
  }, []);

  return <canvas ref={ref} className="neve" aria-hidden="true" />;
}
