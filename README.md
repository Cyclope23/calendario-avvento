# 🎄 Calendario dell'Avvento — Indirizzo Informatico

Un calendario dell'avvento per la scuola: **24 caselle, 24 attività**, una al giorno dal 1° al 24 dicembre,
per le classi **terze, quarte e quinte** dell'indirizzo informatico (Informatica, Sistemi e Reti, TPSIT).
Gli studenti aprono la casella del giorno, leggono l'attività e la consegnano su Teams.

Le caselle si aprono **solo quando lo decide il server**: cambiare la data del PC, modificare la pagina
o chiamare le API a mano non serve a nulla.

**Sito:** https://calendario-avvento-six.vercel.app

![Il calendario con alcune caselle aperte](docs/calendario.jpg)

| Scelta di classe e disciplina | Dettaglio dell'attività | Su telefono |
|---|---|---|
| ![Pagina iniziale](docs/scelta.jpg) | ![Finestra dell'attività](docs/attivita.jpg) | ![Vista da telefono](docs/telefono.jpg) |

## Cosa fa

- **Per gli studenti** — scelta della classe (3ª, 4ª, 5ª) e della disciplina; compaiono solo le discipline
  che hanno attività caricate per quella classe. Conto alla rovescia fino al 1° dicembre, caselle che si
  sbloccano a mezzanotte, attività impaginate con titoli, elenchi, tabelle e codice evidenziato.
- **Per i docenti** — console protetta da password: si carica un file JSON, il sistema lo controlla
  (errori spiegati attività per attività), mostra l'anteprima e pubblica. Tabella di ciò che è caricato,
  anteprima del calendario simulando un giorno qualsiasi, copia di sicurezza scaricabile.
- **Atmosfera natalizia** — neve che scansa il mouse, luci, slitta, aurora, villaggio innevato, caselle che
  si inclinano in 3D e si aprono con coriandoli e fiocchi, lettera che esce dalla casella, emoji animate,
  fuochi d'artificio a Natale. E qualche sorpresa nascosta per chi studia informatica. 😉
- **Responsive** — da 320 px ai monitor larghi, anche con il telefono in orizzontale: il numero di colonne
  (3, 4, 6 oppure 8) dipende dallo spazio disponibile, non dal tipo di dispositivo. Rispetta l'impostazione
  di sistema «riduci movimento».

## Avvio rapido

Serve [Node.js](https://nodejs.org) 20.9 o superiore.

```bash
git clone https://github.com/Cyclope23/calendario-avvento.git
cd calendario-avvento
npm install
```

Crea il file `.env.local` con la password della console docenti (minimo 8 caratteri, meglio se lunga):

```bash
ADMIN_PASSWORD=scegli-una-password-lunga
```

Poi:

```bash
npm run dev        # http://localhost:3000
```

- Studenti: `http://localhost:3000`
- Docenti: `http://localhost:3000/admin`

All'inizio il calendario è vuoto: entra in `/admin` e carica `public/esempio-attivita.json` per vederlo all'opera.

| Comando | A cosa serve |
|---|---|
| `npm run dev` | sviluppo |
| `npm run build` e `npm start` | produzione |
| `npm test` | test automatici (regole delle date, controllo dei file, sicurezza) |
| `npm run lint` | controllo del codice |

## Come caricare le attività

1. Apri `/admin` ed entra con la password.
2. Trascina un file `.json`: viene **controllato** e mostrato in anteprima; nulla è pubblicato finché non lo confermi.
3. Scegli **Aggiungi / aggiorna** (tocca solo le caselle del file: ogni docente può caricare il proprio)
   oppure **Sostituisci tutto**, poi premi **Pubblica**.

### Formato del file

```json
{
  "disciplina": "INFORMATICA",
  "classi": ["3"],
  "attivita": [
    {
      "giorno": 1,
      "titolo": "Il contatore di regali",
      "tipo": "esercizio-pratico",
      "descrizione": [
        "## Obiettivo",
        "Scrivi un programma **C++** che conti i regali.",
        "",
        "```cpp",
        "int main() { return 0; }",
        "```"
      ],
      "consegna": "File .cpp + schermata dell'esecuzione"
    },
    {
      "giorno": 2,
      "classi": ["4", "5"],
      "disciplina": "TPSIT",
      "titolo": "Storia di Internet",
      "tipo": "ricerca-presentazione",
      "descrizione": "Prepara **5 slide** su ARPANET."
    }
  ]
}
```

| Campo | Obbligatorio | Valori |
|---|---|---|
| `giorno` | sì | da `1` a `24` |
| `classi` | sì | `"3"`, `"4"`, `"5"` (terze, quarte, quinte), anche più d'una; scorciatoia `"tutte"` |
| `disciplina` | sì | `INFORMATICA`, `SISTEMI`, `TPSIT` — compare agli studenti solo se ha attività per la loro classe |
| `titolo` | sì | testo |
| `tipo` | sì | `esercizio`, `esercizio-pratico`, `esercizio-teorico`, `ricerca-word`, `ricerca-presentazione` |
| `descrizione` | sì | Markdown: testo unico oppure elenco di righe (titoli, grassetto, elenchi, tabelle, codice) |
| `consegna` | no | che cosa deve consegnare lo studente |
| `link` | no | indirizzo del compito su Teams (compare il pulsante «Apri la consegna») |

- `disciplina` e `classi` in cima al file valgono per le attività che non li ripetono.
- Per la stessa classe, disciplina e giorno può esistere una sola attività.
- Un esempio completo è in [`public/esempio-attivita.json`](public/esempio-attivita.json).

## Perché gli studenti non possono aprire le caselle in anticipo

Il codice di questo progetto è pubblico, e va bene così: la protezione non dipende dal tenerlo nascosto.

- Le pagine sono gusci senza dati: **non contengono** né date né attività.
- `/api/stato` dice quali caselle sono aperte usando **l'orologio del server** (ora italiana);
  per le caselle chiuse non invia nulla, nemmeno il titolo.
- `/api/attivita` consegna il testo solo se il giorno è arrivato, altrimenti risponde `403`.
- Il conto alla rovescia usa l'ora del server più un cronometro interno del browser: l'orologio del dispositivo non entra mai nel calcolo.
- L'anteprima (`?anteprima=…`) funziona solo con la sessione docente (cookie firmato, non leggibile da JavaScript).

Una casella, una volta arrivato il suo giorno, resta aperta anche nei giorni successivi.

> ⚠️ **Le attività vere non vanno mai messe in questo repository.** Si caricano dalla console docenti e
> restano sul server (`data/` è esclusa da git). Lo stesso vale per `.env.local` e per la password:
> chi la conosce può leggere tutte le attività in anticipo.

## Messa online

Variabili d'ambiente (vedi [`.env.example`](.env.example)):

| Variabile | A cosa serve |
|---|---|
| `ADMIN_PASSWORD` | **obbligatoria**, minimo 8 caratteri |
| `SESSION_SECRET` | facoltativa, segreto aggiuntivo per la sessione docenti |
| `ANNO_CALENDARIO` | facoltativa, fissa l'edizione (es. `2026`) |
| `AVVENTO_DATA_DIR` | facoltativa, cartella del file dati (predefinita `./data`) |

**Su Vercel** (consigliato: HTTPS incluso, nessun server da custodire): importa questo repository, imposta
`ADMIN_PASSWORD`, poi crea uno store **Blob con accesso privato** (Storage → Blob) e collegalo al progetto.
La variabile `BLOB_READ_WRITE_TOKEN` viene aggiunta in automatico e l'app la usa al posto del file locale.
Con la CLI: `vercel link`, `vercel blob create-store <nome> --access private --region fra1 --yes`,
`vercel env add ADMIN_PASSWORD --environment production --sensitive`. Collegando il repository GitHub,
ogni push su `main` aggiorna il sito. Le funzioni girano a Francoforte (`vercel.json`).

**Su un server proprio** (PC della scuola, VPS, Docker): `npm run build && npm start`.
Le attività finiscono in `data/attivita.json`: la cartella deve essere scrivibile e sopravvivere ai riavvii.
Dietro a un reverse proxy inoltra le intestazioni `Host` e `X-Forwarded-Proto`, e usa HTTPS.

L'edizione si calcola da sola: da settembre a dicembre vale l'anno in corso, da gennaio ad agosto
resta visibile (tutta aperta) quella del dicembre precedente.

Le pagine degli studenti possono essere aggiunte come **scheda di Teams**; la console docenti no
(per sicurezza non è incorniciabile).

## Provare una data in sviluppo

```powershell
$env:AVVENTO_DATA_FINTA = "2026-11-30T23:59:30+01:00"; npm run dev
```

L'orologio simulato scorre da quell'istante (utile per vedere lo scatto di mezzanotte).
In produzione la variabile viene ignorata. In alternativa, dalla console docenti si può aprire
l'anteprima di un giorno qualsiasi senza toccare nulla.

## Con cosa è fatto

| | |
|---|---|
| [Next.js 16](https://nextjs.org) + React 19 + TypeScript | applicazione e API |
| [Motion](https://motion.dev) | molle, ingressi a cascata, inclinazione 3D delle caselle, lettera che esce dalla casella, cifre a rullo |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | coriandoli, fiocchi e stelle, fuochi d'artificio |
| [markdown-it](https://github.com/markdown-it/markdown-it) + [highlight.js](https://highlightjs.org) | descrizioni in Markdown e codice evidenziato (lato server, HTML disattivato) |
| [@vercel/blob](https://vercel.com/docs/vercel-blob) | archivio delle attività su Vercel |
| [Vitest](https://vitest.dev) | test automatici |

Neve, luci, slitta, aurora e paesaggio sono disegnati a mano (canvas, SVG e CSS), senza immagini esterne.

```
src/lib/tempo.ts         regole delle date (funzioni pure, testate)
src/lib/validazione.ts   controllo del file JSON
src/lib/archivio.ts      salvataggio: file locale oppure Vercel Blob
src/lib/auth.ts          accesso docenti
src/lib/config.ts        classi e discipline: si cambiano qui
src/app/api/             API (stato, attività, discipline, console docenti)
src/components/          interfaccia, effetti natalizi, sorprese
public/emoji/            emoji animate
```

## Riconoscimenti

- Emoji animate: [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/) di Google, licenza
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Caratteri: Berkshire Swash, Fraunces, Nunito e JetBrains Mono (SIL Open Font License), ospitati insieme all'app.
