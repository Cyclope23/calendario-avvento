import Link from "next/link";

export default function NonTrovata() {
  return (
    <main
      style={{
        display: "grid",
        justifyItems: "center",
        gap: 10,
        padding: "8vh 20px 40vh",
        textAlign: "center",
      }}
    >
      <p style={{ margin: 0, fontSize: "4.5rem", lineHeight: 1 }} aria-hidden="true">
        ⛄
      </p>
      <h1
        style={{
          margin: 0,
          fontFamily: "var(--font-titolo)",
          fontWeight: 400,
          fontSize: "clamp(2.2rem, 7vw, 4rem)",
          color: "var(--oro)",
        }}
      >
        Ti sei perso nella neve
      </h1>
      <p style={{ margin: 0, maxWidth: "46ch", color: "var(--ghiaccio)" }}>
        Errore 404: questa pagina non esiste (o le renne hanno sbagliato strada). Torna all&rsquo;inizio e scegli la tua
        classe.
      </p>
      <Link
        href="/"
        style={{
          marginTop: 12,
          padding: "12px 26px",
          borderRadius: 999,
          border: "2px solid var(--oro)",
          background: "var(--rosso)",
          color: "#fff",
          fontWeight: 800,
          textDecoration: "none",
        }}
      >
        Torna al calendario
      </Link>
    </main>
  );
}
