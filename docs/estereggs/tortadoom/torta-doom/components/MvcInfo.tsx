const parts = [
  {
    tag: 'Model',
    files: 'lib/doom/model.ts · level.ts',
    text: 'Stato e regole: mappa, giocatore, professori, torte, punteggio, voto in condotta. Non conosce canvas, DOM o React.',
  },
  {
    tag: 'View',
    files: 'lib/doom/renderer.ts · sprites.ts · sfx.ts',
    text: 'Disegna lo stato: raycasting dei muri, sprite dei professori con la foto sulla faccia, torta in mano, HUD, suoni.',
  },
  {
    tag: 'Controller',
    files: 'lib/doom/controller.ts',
    text: 'Legge tastiera, mouse e tocco, li traduce in comandi per il Model e fa girare il ciclo di gioco.',
  },
];

export default function MvcInfo() {
  return (
    <section className="mvc" aria-labelledby="mvc-title">
      <h2 id="mvc-title">Come è fatto</h2>
      <div className="mvc-grid">
        {parts.map((p) => (
          <article key={p.tag}>
            <h3>{p.tag}</h3>
            <code>{p.files}</code>
            <p>{p.text}</p>
          </article>
        ))}
      </div>
      <p className="note">
        Il componente React <code>components/DoomGame.tsx</code> è solo un guscio: crea il canvas, carica le foto e chiama{' '}
        <code>createGame()</code>. Per inserirlo nel calendario basta importarlo al posto dei due elfi del 25 dicembre
        (con <code>next/dynamic</code> e <code>ssr: false</code>) e passargli le foto dei docenti già caricate nell’area admin.
      </p>
    </section>
  );
}
