import DoomGame from '@/components/DoomGame';
import MvcInfo from '@/components/MvcInfo';

export default function Home() {
  return (
    <main className="page">
      <header className="hero">
        <p className="eyebrow">Calendario dell’Avvento · Sorpresa del 25 dicembre</p>
        <h1>Torta in faccia</h1>
        <p className="lead">
          Un mini sparatutto in prima persona in stile Doom. Lo studente non spara: lancia torte in faccia ai professori, che
          hanno il volto delle loro foto.
        </p>
      </header>
      <DoomGame />
      <MvcInfo />
      <footer className="foot">Prototipo (MVP) · Next.js + React + Canvas · le foto restano nel browser e non vengono inviate a nessun server</footer>
    </main>
  );
}
