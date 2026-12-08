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
- **Album dei segreti** — il calendario nasconde 20 sorprese: parole magiche, un terminale, una caccia al
  tesoro in 5 tappe che fa usare sorgente, intestazioni HTTP, base64 e richieste POST. Ogni segreto trovato
  vale una medaglia (l'album resta sul dispositivo dello studente). Qui non diciamo dove sono. 😉
- **Hall of Fame** — chi completa l'album lascia nome, iniziale e classe (`/hall-of-fame`). Il server
  controlla le due prove non falsificabili (forno acceso con la ricetta e codice del tesoro riscattato) e il
  nome compare solo dopo l'approvazione dei docenti dalla console.
- **Casella 25: «Torta in faccia»** — un mini sparatutto in prima persona in cui si lanciano torte ai prof
  (con le loro foto). Si apre per tutti il 25 dicembre; prima, solo per chi ricompone una ricetta segreta
  nascosta tra gli easter egg. Anche questo lo decide il server.
- **Caselle scherzo** — una finta verifica a sorpresa, un errore di sistema, il Grinch che ruba il compito…
  e poi «Scherzetto! Giorno libero», volendo con le facce dei prof.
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
| `tipo` | sì | `esercizio`, `esercizio-pratico`, `esercizio-teorico`, `ricerca-word`, `ricerca-presentazione`, `scherzo` |
| `descrizione` | sì | Markdown: testo unico oppure elenco di righe (titoli, grassetto, elenchi, tabelle, codice) |
| `consegna` | no | che cosa deve consegnare lo studente |
| `link` | no | indirizzo del compito su Teams (compare il pulsante «Apri la consegna») |

- `disciplina` e `classi` in cima al file valgono per le attività che non li ripetono.
- Per la stessa classe, disciplina e giorno può esistere una sola attività.
- Un esempio completo è in [`public/esempio-attivita.json`](public/esempio-attivita.json).

### Caselle scherzo

Una casella può nascondere uno scherzo invece di un compito: lo studente la apre, vede una finta
brutta notizia animata e dopo qualche secondo arriva il colpo di scena — **«Scherzetto! Giorno libero»** —
con coriandoli. Fino al giorno giusto resta segreta come tutte le altre.

```json
{
  "giorno": 6,
  "classi": ["tutte"],
  "disciplina": "INFORMATICA",
  "tipo": "scherzo",
  "scherzo": "finta-verifica",
  "titolo": "Verifica a sorpresa di Informatica",
  "descrizione": "Ci siete cascati? Oggi **nessuna consegna**."
}
```

| Campo | Obbligatorio | Valori |
|---|---|---|
| `scherzo` | no | `casuale` (predefinito), `finta-verifica`, `errore-di-sistema`, `compiti-infiniti`, `grinch`, `aggiornamento` |
| `titolo` | no | la finta notizia mostrata all'inizio (se manca, ne viene usata una adatta allo scherzo) |
| `descrizione` | no | messaggio mostrato dopo la rivelazione |
| `foto` | no | quali foto dei docenti far comparire, es. `["rossi", "bianchi"]`; se manca, tutte quelle caricate |

**Foto dei docenti.** Dalla console (sezione «Foto dei docenti») si caricano ritagli del volto, meglio in PNG
con sfondo trasparente: durante lo scherzo i prof «sbucano» a controllare e nel finale compaiono col cappello
di Babbo Natale. Le foto non stanno in questo repository: vivono nell'archivio privato insieme alle attività
e si possono sostituire o eliminare in ogni momento. In locale basta metterle nella cartella `data/`
(`data/rossi.png` → foto `rossi`).

**Frasi celebri.** Sotto ogni foto, in console, si possono scrivere le frasi tipiche di quel docente
(una per riga): compaiono in uno dei segreti del calendario.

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
| `CODICE_TESORO` | facoltativa, codice finale della caccia al tesoro (così non coincide con quello scritto in questo repository) |
| `RICETTA_FORNO` | facoltativa, i due ingredienti che aprono la casella 25 prima di Natale, nel formato `PRIMO-SECONDO` (così non coincidono con quelli scritti in questo repository) |

**Su Vercel** (consigliato: HTTPS incluso, nessun server da custodire): importa questo repository, imposta
`ADMIN_PASSWORD`, poi collega al progetto un database **Upstash for Redis** (Storage → Marketplace, piano gratuito).
Le variabili `KV_REST_API_URL` e `KV_REST_API_TOKEN` vengono aggiunte in automatico e l'app le usa al posto del
file locale per attività, foto dei docenti e Hall of Fame.
Con la CLI: `vercel link`, `vercel integration add upstash/upstash-kv --meta primaryRegion=fra1 -e production --no-env-pull`,
`vercel env add ADMIN_PASSWORD --environment production --sensitive`. Collegando il repository GitHub,
ogni push su `main` aggiorna il sito. Le funzioni girano a Francoforte (`vercel.json`).

> **Perché non Vercel Blob?** L'app sa usare anche uno store Blob privato (`BLOB_READ_WRITE_TOKEN`), ma nel piano
> gratuito il Blob include poche operazioni al mese: con una scuola intera che apre il calendario finiscono in
> pochi giorni e lo store resta bloccato per 30 giorni (le API rispondono 503). Se ci sono entrambi, vince Redis.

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
| [@upstash/redis](https://upstash.com/docs/redis/sdks/ts/overview) | archivio su Vercel (attività, foto, Hall of Fame) |
| [@vercel/blob](https://vercel.com/docs/vercel-blob) | archivio alternativo su Vercel (store Blob privato) |
| [Vitest](https://vitest.dev) | test automatici |

Neve, luci, slitta, aurora e paesaggio sono disegnati a mano (canvas, SVG e CSS), senza immagini esterne.

```
src/lib/tempo.ts         regole delle date (funzioni pure, testate)
src/lib/validazione.ts   controllo del file JSON
src/lib/archivio.ts      salvataggio: file locale, Redis oppure Vercel Blob
src/lib/redis.ts         collegamento a Redis (Upstash)
src/lib/auth.ts          accesso docenti
src/lib/config.ts        classi e discipline: si cambiano qui
src/lib/foto.ts          foto dei docenti per gli scherzi (archivio privato)
src/app/api/             API (stato, attività, discipline, foto, console docenti)
src/components/Scherzo.tsx   le caselle scherzo
src/components/          interfaccia, effetti natalizi, sorprese
public/emoji/            emoji animate
```

## Per gli studenti arrivati fin qui 🐙

Complimenti: hai trovato il codice sorgente del calendario. È proprio così che si lavora nell'open source:
si legge il codice degli altri, si capisce come funziona, si impara.

Codice per l'album dei segreti: **`SORGENTE-APERTO`** (sul calendario digita `sudo`, poi `riscatta SORGENTE-APERTO`,
oppure scrivilo nel campo «Hai trovato un codice in giro?» dell'album).

Ora puoi leggere come sono fatti tutti gli easter egg. Ma attenzione: la ricetta del forno della casella 25 e il codice
finale della caccia al tesoro qui **non ci sono**. Stanno nelle variabili d'ambiente del server, e per entrare nella
Hall of Fame servono quelli veri. Il codice ti dice *dove* cercare, non ti regala la risposta.

## Riconoscimenti

- Ideato e sviluppato dal Prof. Palma e dal Prof. Schiavo per i propri studenti.
- Emoji animate: [Noto Emoji Animation](https://googlefonts.github.io/noto-emoji-animation/) di Google, licenza
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Caratteri: Berkshire Swash, Fraunces, Nunito e JetBrains Mono (SIL Open Font License), ospitati insieme all'app.
