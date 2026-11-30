# Torta in faccia · MVP

Mini FPS in stile Doom (raycasting su canvas) in cui lo studente lancia torte in faccia ai professori.
I volti dei professori sono le foto caricate. Stack: **Next.js 15 + React 19 + TypeScript**, come il Calendario dell'Avvento.

## Avvio

```bash
npm install
npm run dev          # http://localhost:3000
```

Versione in un solo file HTML (si apre con doppio clic, senza server né installazione):

```bash
npm run standalone   # crea standalone/dist/torta-doom.html
```

## Come si gioca

| Azione | Comando |
| --- | --- |
| Muoversi | `W A S D` o frecce su/giù |
| Girarsi | mouse (dopo il primo click) oppure `←` `→` / `Q` `E` |
| Lanciare la torta | `Spazio` o click sinistro |
| Iniziare / ricominciare | `Invio` o click |
| Mostrare/nascondere la mappa | `M` |

Su telefono compaiono pulsanti a schermo (frecce e "Lancia").

Regole: ogni professore regge 3 torte. Se ti raggiunge perdi 1 punto di condotta (si parte da 10).
Sotto il 6 hai perso. Se infarini tutti, "Buon Natale!".

## Architettura MVC

```
lib/doom/
  level.ts        MODEL  mappa del livello (stringhe) e posizioni dei professori
  model.ts        MODEL  stato e regole: movimento, torte, colpi, IA dei professori, punteggio
  renderer.ts     VIEW   raycasting dei muri, sprite, torta in mano, HUD, minimappa
  sprites.ts      VIEW   sprite procedurali: professore con foto sul volto, torta, crema
  sfx.ts          VIEW   suoni sintetizzati (WebAudio), nessun file audio
  controller.ts   CONTROLLER  tastiera, mouse, tocco → comandi al Model; ciclo di gioco
  index.ts        createGame(canvas, roster) collega i tre pezzi
components/DoomGame.tsx   guscio React: canvas, caricamento foto, elenco professori
app/page.tsx              pagina dimostrativa
standalone/               stessa logica senza React, per il file HTML unico
```

Il Model non usa DOM, canvas o React: si può testare da solo. La View legge il Model e non lo modifica.

## Inserirlo nel calendario (25 dicembre)

```tsx
import dynamic from 'next/dynamic';
const DoomGame = dynamic(() => import('@/components/DoomGame'), { ssr: false });
// ... al posto dei due elfi che ballano
<DoomGame />
```

Per usare le foto già caricate dai docenti nell'area admin, al posto del caricamento manuale basta
passare gli URL a `loadFace(url)` e costruire il roster per `createGame(canvas, roster)`.
Le immagini devono essere dello stesso dominio (o servite con CORS) per essere disegnate sul canvas.

## Da fare / idee

- Livelli diversi (basta cambiare `LEVEL_ROWS` in `level.ts`) e più tipi di torta.
- Foto con ritaglio del volto manuale (ora: ritaglio centrato verso l'alto).
- Classifica o tempo migliore salvato per classe.
- Suoni e musica natalizia più curati.
