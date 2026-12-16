# Quadra (ex Kakebo)

App per gestire le spese personali e quelle in comune, basata sul metodo Kakebo. PWA in italiano, pensata per il telefono. Rispondi e scrivi commenti in italiano.

## Stack

- Angular 22, componenti standalone, **signals** (`signal`, `computed`, `linkedSignal`, `effect`), nuovo control flow (`@if`, `@for`). Niente NgModule, niente router: i tab sono gestiti a mano in `app.ts`.
- Angular Material 22 (usato poco: button, form-field, input, snack-bar). Lo stile è quasi tutto SCSS custom.
- Firestore per i dati (vedi Dati). Dexie 4 resta solo per spostare sull'account i dati delle versioni precedenti.
- PWA con `@angular/service-worker` (`ngsw-config.json`, `public/manifest.webmanifest`).
- Test con Vitest (builder `@angular/build:unit-test`, jsdom).
- Font: Zen Kaku Gothic New (`@fontsource`).
- Firebase: progetto `quadra-8c685` creato nella console (app web "Quadra" registrata, Firestore in `europe-west8`): accesso con Google ed email/password (Authentication, un account per email: la stessa email non crea due account) e Firestore per tutti i dati. Regole in `firestore.rules`, da pubblicare con `npx firebase-tools deploy --only firestore:rules`.

## Comandi

```bash
npm start          # ng serve su http://localhost:4200
npm run build      # build di produzione in dist/ (con service worker)
npm test           # Vitest
npm run test:regole  # test di firestore.rules (regole/firestore.spec.ts) contro l'emulatore: serve Java 21+
npm run deploy     # pubblica su GitHub Pages (angular-cli-ghpages, baseHref /kakebo/)
```

Budget di build: iniziale 800 kB warning / 1 MB errore; stile per componente 12 kB warning / 16 kB errore (gli stili inline di Mese e Insieme superano già i 10 kB). Storico, Storico Insieme, Impostazioni, scelta della modalità e guida sono in `@defer` in `app.ts`: il loro codice si scarica a parte e non pesa sull'avvio. Per restare fuori dal bundle iniziale non vanno importati (classi o funzioni) da file caricati subito.

## Struttura

Tutto è in `src/app/`, file piatti (nessuna sottocartella). I componenti hanno **template e stili inline** nel file `.ts`.

| File | Cosa fa |
|---|---|
| `app.ts` | Shell: menu a pillola con i tab, swipe tra tab, Aggiungi aperta dai bottoni di Home e Insieme. Tab identificati da id (`IdTab`), mai da indici: il menu cambia con la modalità. Le pagine restano montate e solo nascoste (`[hidden]`), così i form non perdono i dati. |
| `menu.ts` | Voci del menu per ogni modalità (`vociDelMenu`) e `tabValido` (se il tab sparisce dal menu si va sulla prima voce). Funzioni pure |
| `modalita.component.ts` | Scelta iniziale della modalità (Solo Insieme / Solo Mese / Insieme e Mese), mostrata dopo l'accesso finché non è scelta: due domande («Dividi delle spese con qualcuno?», «Vuoi tenere d'occhio anche il tuo budget?», `modalitaDalleRisposte`), poi la conferma; «Preferisco scegliere io» mostra le tre modalità. Aperta da un invito la prima domanda si salta |
| `intro.ts`, `intro.component.ts`, `scena-intro.component.ts` | Guida animata mostrata una volta subito dopo la scelta della modalità (solo se scelta lì, non se arriva dall'account): passi per modalità (`passiIntro`) con una scenetta ciascuno. Le scene sono card finte animate con la Web Animations API (`data-a="tipo p"`); lo stile CSS è la scena finale, quella che resta con `prefers-reduced-motion` |
| `home.component.ts` | Home: quanto si può spendere al giorno, riepilogo, scorciatoie |
| `add-expense.component.ts` | Aggiungi spesa (anche a rate e in comune) |
| `summary.component.ts` | Pagina Mese: entrate, spese fisse, risparmio, spese del mese |
| `insieme.component.ts` | Spese in comune e saldo con il partner |
| `salda.component.ts` | Dialog "Salda": conferma del rimborso, con la cifra modificabile per saldarne solo una parte |
| `giorni.ts` | Liste del Mese e di Insieme raggruppate per giorno: `raggruppaPerGiorno`, `vistaGiorni` (oggi in evidenza, giorni compatti, ultimi 7 giorni). Funzioni pure |
| `storico.component.ts` | Storico dei mesi (budget) |
| `storico-insieme.component.ts`, `storico-insieme.ts` | Storico delle spese in comune (stesso tab `storico`: in Solo Insieme al posto dell'altro, in Insieme e Mese con lo switch Personale/Insieme di `scelta-storico.component.ts`, nella prima card dei due Storici): speso insieme, andamento, categorie, saldo a fine mese; "Vedi le spese in Insieme" apre Insieme sul mese (`periodo.meseInsieme`) |
| `impostazioni.component.ts` | Nome, partner, tema, colori, categorie, backup/ripristino |
| `categorie.component.ts`, `categorie.service.ts` | Gestione categorie |
| `marchio.component.ts`, `anima.ts` | Logo animato, numeri animati |
| `feste.ts`, `pallina.component.ts`, `palline.component.ts`, `calici.component.ts`, `moneta-oro.component.ts`, `neve.component.ts`, `stelline.component.ts` | Feste (8 dicembre – 6 gennaio) in due fasi (`faseFeste`): Natale fino al 30 dicembre (pallina in Home, neve nelle prime card, alberello in fondo alla Home) e Capodanno dal 31 dicembre (moneta d'oro che fa due giri e luccica, bollicine, flûte che brindano, "Buon anno" il 1° gennaio). In tutte e due: ensō d'oro all'apertura, card del saldo di Insieme con le palline a Natale e due flûte a Capodanno (in basso a destra, sotto il bottone "Salda": chi deve ha il calice più vuoto, in pari si inclinano e brindano; `livelliCalici`), con il brindisi quando si è in pari, stelline dal bottone "Aggiungi spesa" dopo un salvataggio. Temi colore `feste` e `capodanno` messi da soli una volta per fase (`controllaFeste` in `utente.ts`, fasi fatte anche in `preferenze.feste`/`preferenze.capodanno`), poi torna il tema di prima; in Impostazioni card a parte con interruttore e giorni che restano (`usaTemaFeste`, `giorniAllaFineFeste`). Su iPhone Safari niente `z-index` negativo; le animazioni di entrata (discesa, dissolvenza) davano problemi: provare sul telefono il giro della moneta e il brindisi |
| `dati.ts` | Segnali con i dati (`spese`, `saldi`, `mesi`, `categorie`, `speseDelMese`, `meseDi`, `statoInsieme`) e funzioni di scrittura. Leggero, senza Firebase |
| `dati-cloud.ts` | Firestore per i dati dell'account: ascolto, scritture, primo accesso, spostamento delle spese in comune nella coppia |
| `personale.ts` | Forma dei documenti in `utenti/{uid}` e funzioni pure (lettura, `meseDerivato`, `unisci` senza doppioni) |
| `migrazione.ts` | Sposta sull'account i dati del vecchio database Dexie del telefono (fino alla 1.15), poi lo elimina |
| `backup.ts` | Backup su file: `creaBackup`, `leggiBackup` |
| `accesso.component.ts` | Schermata di accesso: Google oppure email e password (accedi, registrati, password dimenticata), e attesa dei dati |
| `account.ts`, `firebase.ts` | Accesso con Google o con email e password, Firebase caricato a parte. Chi si è registrato con email può collegare anche Google da Impostazioni (`collegaGoogle`: stesso uid); a chi entra con Google non si propone la password (se serve, «Password dimenticata?»). Per eliminare un account solo password con accesso non recente serve la password (`quadra/serve-password`). Non usare `fetchSignInMethodsForEmail` (protezione contro l'enumerazione delle email attiva) |
| `coppia.ts`, `coppia-cloud.ts`, `comune.ts` | Spese in comune condivise in `coppie/{id}`, inviti, conversioni |
| `novita-insieme.ts`, `avvisi-insieme.ts`, `avviso.component.ts` | Novità di Insieme aggiunte dall'altra persona: registro, testi (`testoNovita`: chi ha pagato e quanto tocca a me), notifica del sistema e snackbar a due righe con l'icona di Insieme (`AvvisoComponent`, solo per queste novità) |
| `models.ts` | Interfacce (`Spesa`, `Mese`, `Categoria`, `Saldo`, `Condivisa`, `Rata`) e funzioni pure (`calcolaSaldo`, `quotaMia`, `divisaTraNoi`, `dividiInRate`…) |
| `periodo.service.ts` | Data corrente condivisa (`oggi`, `meseCorrente`, `meseSelezionato`), prepara il mese nuovo. `oggiFeste`: data per i decori delle feste, che il pannello Prove può fingere (`dataFinta`, solo in memoria, mai per i dati né per il cambio automatico del tema) |
| `utente.ts` | Preferenze in localStorage, tema/colori, `modalita`, `VERSIONE_APP` |
| `styles.scss` | Variabili CSS globali e temi colore |

## Dati

- **Tutti i dati stanno sull'account (Firestore)**: serve l'accesso per usare l'app. Firestore tiene una cache persistente sul telefono (offline, scritture in coda); l'app non ha più un database suo sul telefono. Le pagine leggono i segnali di `dati.ts`.
- Struttura: `utenti/{uid}` con `categorie` (mappa id → categoria) e `preferenze`; `utenti/{uid}/mesi/{AAAA-MM}` con `impostazioni`, `spese` e `saldi` (mappe id → voce). Un documento per mese, così all'apertura si leggono pochi documenti.
- Le scritture usano `mergeFields` su un solo campo (es. `spese.{id}`) e non aspettano il server.
- Il vecchio database Dexie `'kakebo'` serve solo a `migrazione.ts`: non rinominarlo. Se cambiano i dati aggiorna anche `creaBackup`/`leggiBackup`.
- Spese in comune: campo facoltativo `condivisa` sulla `Spesa` (`importo` è la propria quota, `condivisa.totale` lo scontrino intero). I rimborsi tra le due persone vanno in `saldi`. Le voci della coppia hanno anche `creata` (millisecondi, non cambia con le modifiche; per i documenti vecchi si usa `aggiornata`), così Insieme le ordina come il Mese: data, poi l'ultima aggiunta in cima (`vociInsieme` in `filtro-spese.ts`).
- **Preferenze in localStorage** (`utente.ts`, `CHIAVI_LOCALI`), copiate anche in `utenti/{uid}.preferenze` (al primo allineamento vince l'account): le chiavi restano `kakebo-*` anche dopo il cambio nome, non rinominarle.
- **Modalità** (`modalita` in `utente.ts`, chiave `kakebo-modalita`, anche in `preferenze` e nel backup): `'completa'` (Insieme e Mese), `'insieme'` (solo spese in comune: menu Insieme + Storico delle spese in comune + Impostazioni, form sempre in comune) o `'mese'` (solo budget: niente Insieme in menu, Home, form, Impostazioni e avvisi). `null` = non ancora scelta, l'app mostra `app-modalita`. Cambia solo cosa si vede: i dati restano tutti (in Solo Insieme la propria quota va comunque nel mese).
- Date come stringhe `AAAA-MM-GG` (`toLocaleDateString('sv-SE')`), mesi come `AAAA-MM`. Locale `it-IT` per numeri e date.

## Convenzioni

- Nomi di variabili, funzioni e commenti in italiano.
- Prettier: `printWidth` 100, apici singoli, indentazione 2 spazi.
- Grandezze del testo in `rem` (mai `px`), così si regolano tutte insieme da `html { font-size }` in `styles.scss`. Fanno eccezione le misure del logo (`app-marchio`, `.filigrana`, `.segno-*`), che restano in `px`.
- Colori sempre da variabili CSS (`--ink`, `--muted`, `--card`, `--accento`, `--pos`, `--neg`…). Le categorie usano `var(--cat-0..11)` (uguali per tutti i temi, una coppia chiaro/scuro ciascuna): solo per pallini e barre, mai per il testo.
- Tema chiaro/scuro con `color-scheme` + `light-dark()`; temi colore (indaco, shu, matcha, ebicha, seiji, sakura, più `feste` e `capodanno` solo durante le feste) via `data-colori` su `<html>`.
- Snackbar: opzioni di base in `app.config.ts` (`panelClass: 'quadra-snack'`, `duration: 3000`; `duration: 0` per quelli che restano finché non si toccano), stile in `styles.scss` con `mat.snack-bar-overrides`.
- Rispetta `prefers-reduced-motion` nelle animazioni e le safe area di iPhone (`env(safe-area-inset-*)`).
- A ogni pubblicazione aggiorna `VERSIONE_APP` in `utente.ts`.
- Jessica vuole confermare prima di commit, push o PR: proponi le modifiche e aspetta il suo ok.
