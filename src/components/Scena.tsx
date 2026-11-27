import { casuale } from "@/lib/casuale";
import CieloVivo from "./CieloVivo";

/** Sfondo fisso: cielo notturno, aurora, stelle, luna, slitta, colline innevate e villaggio. */

function Albero({ x, y, s = 1, colore = "#0b3325" }: { x: number; y: number; s?: number; colore?: string }) {
  const p = (dx: number, dy: number) => `${x + dx * s},${y + dy * s}`;
  return (
    <g>
      <rect x={x - 3 * s} y={y - 2 * s} width={6 * s} height={10 * s} fill="#24150d" />
      <polygon points={`${p(0, -30)} ${p(-27, 0)} ${p(27, 0)}`} fill={colore} />
      <polygon points={`${p(0, -48)} ${p(-21, -18)} ${p(21, -18)}`} fill={colore} />
      <polygon points={`${p(0, -64)} ${p(-15, -38)} ${p(15, -38)}`} fill={colore} />
      {/* neve sui rami */}
      <polygon points={`${p(0, -64)} ${p(-7, -52)} ${p(-2, -55)} ${p(3, -51)} ${p(7, -52)}`} fill="#f4f8ff" />
      <polygon points={`${p(-12, -31)} ${p(0, -48)} ${p(12, -31)} ${p(6, -34)} ${p(0, -30)} ${p(-6, -34)}`} fill="#f4f8ff" opacity="0.85" />
      <polygon points={`${p(-17, -11)} ${p(0, -30)} ${p(17, -11)} ${p(9, -15)} ${p(0, -10)} ${p(-9, -15)}`} fill="#f4f8ff" opacity="0.7" />
    </g>
  );
}

function Casa({ x, y, l, h, muro = "#2b2148" }: { x: number; y: number; l: number; h: number; muro?: string }) {
  return (
    <g>
      <rect x={x} y={y - h} width={l} height={h} fill={muro} />
      <polygon points={`${x - 5},${y - h} ${x + l / 2},${y - h - l * 0.58} ${x + l + 5},${y - h}`} fill="#eef4ff" />
      <rect className="finestrella" x={x + l * 0.16} y={y - h * 0.72} width={l * 0.24} height={h * 0.3} rx="1" />
      <rect className="finestrella" x={x + l * 0.6} y={y - h * 0.72} width={l * 0.24} height={h * 0.3} rx="1" />
      <rect x={x + l * 0.74} y={y - h - l * 0.5} width={l * 0.12} height={l * 0.3} fill={muro} />
    </g>
  );
}

export default function Scena() {
  const r = casuale("cielo-di-dicembre");
  const stelle = Array.from({ length: 110 }, (_, i) => ({
    i,
    x: (r() * 100).toFixed(2),
    y: (r() * 68).toFixed(2),
    raggio: (0.5 + r() * 1.3).toFixed(2),
    ritardo: (-r() * 7).toFixed(2),
  }));

  return (
    <div className="scena" aria-hidden="true">
      <div className="aurora" />

      <svg className="stelle">
        {stelle.map((s) => (
          <circle key={s.i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.raggio} style={{ animationDelay: `${s.ritardo}s` }} />
        ))}
      </svg>

      <CieloVivo />

      <svg className="colline" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="neve-lontana" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#304c8e" />
            <stop offset="1" stopColor="#1a2b59" />
          </linearGradient>
          <linearGradient id="neve-media" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7d9bd6" />
            <stop offset="1" stopColor="#40609f" />
          </linearGradient>
          <linearGradient id="neve-vicina" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f7faff" />
            <stop offset="1" stopColor="#b4c9ec" />
          </linearGradient>
        </defs>

        {/* colline lontane */}
        <path d="M0 170 C 180 110 360 190 600 140 S 1060 70 1440 150 V360 H0 Z" fill="url(#neve-lontana)" />
        {[70, 120, 300, 345, 520, 760, 800, 1330, 1380].map((x, i) => (
          <Albero key={x} x={x} y={150 + (i % 3) * 6} s={0.5} colore="#12284a" />
        ))}

        {/* villaggio */}
        <g>
          <circle className="fumo" cx="967" cy="150" r="4" />
          <circle className="fumo" cx="967" cy="150" r="4" />
          <circle className="fumo" cx="967" cy="150" r="4" />
          <circle className="fumo" cx="1147" cy="155" r="3.6" />
          <circle className="fumo" cx="1147" cy="155" r="3.6" />
          <Casa x={930} y={206} l={46} h={30} />
          <Casa x={986} y={202} l={38} h={36} muro="#33244f" />
          {/* chiesetta */}
          <rect x={1036} y={150} width={22} height={52} fill="#241c3f" />
          <polygon points="1032,150 1047,112 1062,150" fill="#eef4ff" />
          <rect x={1046} y={100} width={2} height={14} fill="#f4c95d" />
          <rect x={1042} y={104} width={10} height={2} fill="#f4c95d" />
          <rect className="finestrella" x={1043} y={160} width={8} height={14} rx="4" />
          <rect x={1058} y={172} width={40} height={30} fill="#2b2148" />
          <polygon points="1054,172 1078,152 1102,172" fill="#eef4ff" />
          <rect className="finestrella" x={1070} y={180} width={10} height={12} rx="1" />
          <Casa x={1112} y={200} l={44} h={28} muro="#30224a" />
          <Casa x={1168} y={198} l={34} h={34} />
          <Casa x={1214} y={204} l={48} h={26} muro="#33244f" />
        </g>

        {/* colline di mezzo */}
        <path d="M0 240 C 220 180 420 250 700 205 S 1180 170 1440 225 V360 H0 Z" fill="url(#neve-media)" />
        {[40, 180, 230, 430, 610, 660, 860, 1290, 1410].map((x, i) => (
          <Albero key={x} x={x} y={232 - (i % 4) * 5} s={0.78} colore="#0d2f33" />
        ))}

        {/* neve in primo piano */}
        <path d="M0 300 C 260 250 520 320 800 285 S 1240 260 1440 300 V360 H0 Z" fill="url(#neve-vicina)" />
        <Albero x={96} y={300} s={1.5} />
        <Albero x={176} y={308} s={1.05} colore="#0e3d2c" />
        <Albero x={1300} y={292} s={1.35} />
        <Albero x={1384} y={304} s={1.7} colore="#0e3d2c" />

        {/* pupazzo di neve */}
        <g transform="translate(560 286)">
          <circle cx="0" cy="18" r="20" fill="#fff" />
          <circle cx="0" cy="-10" r="14" fill="#fff" />
          <circle cx="0" cy="-32" r="10" fill="#fff" />
          <rect x="-9" y="-48" width="18" height="10" fill="#1b1430" />
          <rect x="-13" y="-39" width="26" height="3" fill="#1b1430" />
          <circle cx="-3.5" cy="-34" r="1.4" fill="#1b1430" />
          <circle cx="3.5" cy="-34" r="1.4" fill="#1b1430" />
          <polygon points="0,-31 12,-29 0,-27" fill="#f08a24" />
          <rect x="-11" y="-24" width="22" height="5" rx="2" fill="#c41e3a" />
          <rect x="5" y="-22" width="5" height="16" rx="2" fill="#c41e3a" />
          <circle cx="0" cy="-12" r="1.6" fill="#1b1430" />
          <circle cx="0" cy="-4" r="1.6" fill="#1b1430" />
          <path d="M-13 -12 L-30 -24 M13 -12 L30 -26" stroke="#3a2416" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}
