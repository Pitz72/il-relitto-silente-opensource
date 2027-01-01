# Il Relitto Silente — la struttura del progetto

La mappa completa e i comandi del remake de «Il Relitto Silente» (era il README della cartella di lavoro; il README pubblico è `../README.md`). Il punto di partenza è la
versione scritta in Favella1, importata dal repository
[Pitz72/FAVELLA1](https://github.com/Pitz72/FAVELLA1) (commit `cfb54d4`, 7 ottobre 2026),
insieme al motore che la fa girare.

## Struttura

| Cartella | Contenuto | Origine nel repo FAVELLA1 |
|----------|-----------|---------------------------|
| `relitto-silente/` | Il gioco, completo: quattordici moduli, uno per atto più i trasversali (aria, traduzione, voci, finali). 23 stanze, 93 oggetti, 6 finali. Ha il suo README con mappa e comandi | `esempi/demo/relitto-silente/`, riscritto |
| `motore/` | Favella1 **v1.6.1** (dal 27 ottobre 2026, dal tag `v1.6.1`; prima 1.6.0, 1.5.0 e 1.4.4; il gioco è scritto sulla 1.4.4 e gira identico, `progettazione/16-favella-1-5-0.md` e `progettazione/29-favella-1-6-0.md`): moduli Python, CLI `favella.py`, collaudatore, esploratore, esportazione HTML, playground, sidecar di Favella Studio, test | radice del repo |
| `motore/favella1/` | Libreria standard (`verbi`, `sinonimi`, `proprieta`) e galleria di storie brevi | `favella1/` |
| `motore/esempi/` | Le demo del repo, servono alla suite di test (alcuni test le cercano qui) | `esempi/` |
| `motore/documentazione/` | Specifica della grammatica 1.6.0, il piano della 1.5.0, quello della 1.6.0 (`evoluzione-oltre-1.5.0.md`) e il manuale d’autore (PDF + sorgenti Typst) | `documentazione/` |
| `grafica/` | Copertina originale del gioco; `LICENZE.md`, il registro delle immagini che entrano nell’app (da dove vengono, di chi sono, con che licenza) | `landingpage/immagini/covers-original/`; il registro è nuovo |
| `collaudo/` | Un percorso per ogni finale (`vivi`, `prima-nota`, `stiva-piena`, `doppio-fondo`, `mani-vuote`, `due-lettere`), i due percorsi limite `tutto` e `limite-I3`, cinque prove di non regressione (`riprendi-risuonatore`, `stiva-al-limite`, `groviglio-ostinato`, `vivaio-ritorno`, `parla-nella-fuga`), `soluzione.txt`, `prova-atti-I-II.txt`, `soluzione-originale.txt` (per l’originale intatto). Ogni percorso dichiara in testa quello che deve succedere (`# atteso: …`): `regressioni.py` li gioca tutti e controlla. `trascrivi.py` gioca un percorso e ne scrive la trascrizione; tre trascrizioni pronte da leggere. Il bilancio dell’aria (documento 33, §12): tre partite da principiante senza attese (`principiante-curioso`, `principiante-frettoloso`, `principiante-sperduto`), `aria.py` (l’aria passo per passo; nei percorsi da principiante cella e ricarica le usa da sé) e `verosimili.py` (centinaia di partite verosimili per carattere, con la fuga giocata da principianti veri: quanti tornano vivi, con quanta aria). I collaudi dell’app: `pulsanti.py` (i pulsanti grezzi del motore), `menu.mjs` (i soli menu del modello d’azione, con `servizio_ponte.py` e `ponte.mjs`; scrive `finali-menu.json`, il riferimento della prova dei finali nell’eseguibile), `salvataggi.py`, `eventi.py` (il suono), `diario.py` (la cronaca del diario), `scritti.py` (i comandi scritti fanno la stessa partita, lo stesso diario e lo stesso suono dei pulsanti), `tipografia.mjs` (la grammatica tipografica su tutti i percorsi e su tutto il testo dei `.fav`). `tutte.mjs` le lancia insieme; `pagina.mjs` (con `browser.mjs`, e un processo per finta in `tauri-finto.mjs`) apre e gioca la pagina costruita | nuovo |
| `progettazione/` | Documenti di progetto: `01-mappa-espansione.md` (strato 1: struttura, mappa, meccaniche, finali), `02-strato-2-atti-I-II.md` (Atti I e II), `03-strati-3-5.md` (Atti III–V, finali, bilanciamento, audit chiuso), `04-revisione.md` (criticità di codice e storia trovate dopo gli strati, e come sono state corrette), `05-lezioni-per-favella.md` (cosa il Relitto ha insegnato sul motore, proposte per una versione futura), `05b-verifica-delle-lezioni.md` (le lezioni verificate sul motore 1.4.4, in pacchetti), `06-app-desktop.md`, `06-proposte-visive.html` e `06-proposta-membrana.html` (la seconda parte: l’app desktop in Tauri, visione, stile, piano di fattibilità, tavole visive), `07-prompt-prossima-sessione.md` (il prompt della sessione del 14 ottobre), `08-fase-1-prova-tecnica.md` (la prova tecnica dell’app: misure su Windows e Linux, rischi), `09-intro-storyboard.md` con `09-intro-tavola.html` e `09-prova-di-look.html` (l’intro: storyboard 2, tavola dei fotogrammi, il quadro finito della scala in WebGL2), `10-bibbia-sonora.md` (il suono, stanza per stanza ed evento per evento), `11-prompt-prossima-sessione.md` (il prompt della terza sessione), `12-fase-2-ponte-e-modello.md` (il ponte, il modello d’azione, i salvataggi, gli eventi del suono: decisioni e misure), `13-prompt-prossima-sessione.md` (il prompt della quarta sessione), `14-fase-3-sistema-visivo.md` (la prima metà della fase 3: i caratteri, le atmosfere, la lamina e la grammatica tipografica, il ramo e il fiore, il visore, il dialogo, i salvataggi su disco, la membrana che cresce), `15-prompt-prossima-sessione.md` (il prompt della quinta sessione), `16-favella-1-5-0.md` (che cosa cambia per il Relitto con Favella1 1.5.0, e come si è aggiornato il motore), `17-prompt-prossima-sessione.md` (superato), `18`–`20` (la modalità a solo testo, la Santa Maria su FAVELLA, il Relitto in inglese: aspettano l’autore), `21-la-musica.md` (la **mappa** della musica: che cosa suona dove, D14), `22-musica-con-lyria.md` (la musica generata con Lyria 3.5 e Suno: metodo, prompt, regola dell’integrazione §7.1), `24-copertina-e-logo.md` (il breve per la copertina e il logo dell’eseguibile: direzioni, prompt, decisioni D41–D44), `25-revisione-totale.md` (la revisione totale del 18 ottobre 2026: le criticità per gravità, i difetti trovati giocando, le proposte per l’estetica), `26-prompt-prossima-sessione.md`, `27-…` e `28-prompt-prossima-sessione.md` (superati, come i prompt 07, 11, 13, 15, 17 e 23: restano come storia; il §1 del 28 tiene i dettagli della colonna sonora), `29-favella-1-6-0.md` (che cosa cambia per il Relitto con Favella1 1.6, come si è aggiornato il motore, la correzione della 1.6.1, che cosa potrebbero dare le frasi nuove), `30-interfaccia-viva.md` (il programma dell’interfaccia, la scheda «Grafica», i quattro momenti animati), **`31-prompt-prossima-sessione.md` (il prompt in vigore, dal 27 ottobre 2026: il punto di partenza unico di ogni sessione, dove siamo e che cosa viene dopo)**, `32-voci-lv-e-anziano.md` (le voci con ElevenLabs, il canto, l’inno «Havela»), `33-revisione-narrativa.md` e `34-schede-personaggi.md` (la revisione narrativa: i 37 punti, le decisioni, le schede delle voci), `35-le-voci-non-william.md` (le voci della nave, l’Anziano, Yusuf, L.V., la voce di servizio), `36-punto-della-situazione.md` (11 novembre 2026), `37-revisione-globale.md` (la revisione globale dell’11 novembre 2026, con il registro delle correzioni), `38`–`40` (la Santa Maria: la scheda unica, le schematiche, il modello in Blender), `41-la-voce-di-william.md` (le prese di Leonardo Tomassetti nel gioco), `42-la-demo-dell-atto-I.md` (la demo), `43-le-scene-dei-finali.md` (le scene dei sei finali), `44-revisione-totale.md` (la revisione totale del 25 e 26 dicembre 2026, con il piano) | nuovo |
| `app/` | L’app desktop: Tauri 2 (`src-tauri/`, Rust, l’audio con `kira`), React e TypeScript (`src/`), il motore dentro Pyodide con il ponte `src/motore/ponte.py`, le scansioni delle stanze del relitto nella lente del visore in `src/gioco/visore/scansioni/` (`?scansioni` le mostra tutte, nello sviluppo), i momenti con un’animazione loro in `src/gioco/momenti/` (la nascita della mappa stellare sul Ponte, la nave che si sveglia nel laboratorio di risonanza), la regia delle schermate in `src/Relitto.tsx` (i loghi d’apertura in `src/loghi/`, copiati dal Viaggiatore, i riconoscimenti e la dichiarazione, il menu principale in `src/menu/` con il registro dei finali, l’intro, il gioco), i titoli di coda e la dichiarazione in `src/riconoscimenti/` (i marchi fermi, in bianco, in `src/loghi/Marchi.tsx`), il modello d’azione in `src/azione/` (i menu, le azioni di situazione, i suggerimenti) con le sue prove in `prove/`, lo schermo del gioco nello stile «Membrana» in `src/gioco/` (la lamina del testo, il ramo e il fiore, il visore, il dialogo, il diario, i pannelli, i salvataggi, le vene) con i suoi stili e le atmosfere in `src/stile/`, la scena del finale «Vivi» in `src/finali/` (il lettore, la regia che segue le frasi della partita, la pagina del registro con la penna; documento 43, §13; gli strumenti in `strumenti/finali/`), l’intro in `src/intro/` (le scene definitive del 29 ottobre 2026: la plancia a piena risoluzione in `plancia.ts`, la plancia 3D dal vivo con luci dinamiche e profondità di campo in `plancia3d.ts` — caricata da `public/intro/plancia/` —, il motore della scala in `scala.ts`, che dal 14 novembre 2026 disegna dal vivo la nave vera, caricata da `public/intro/nave/`; i titoli di testa e i loro tempi in `scaletta.ts`, il titolo che si scioglie dai glifi in `titolo.ts`; la pellicola dell’apertura, per i loghi e per l’intro, in `src/pellicola/`; le immagini in `public/intro/`), il campionario delle misure in `src/campionario/`, la pagina della prova tecnica in `src/prova/`. La schermata che dice che il gioco si è inceppato, e il riparo intorno alle schermate, in `src/riparo/`. Nel processo Tauri, i salvataggi su disco (`src-tauri/src/salvataggi.rs`), con le ultime due partite tenute da parte | nuovo |
| `audio/` | `LICENZE.md`, il registro delle licenze dei suoni, con l’impronta di ogni sorgente; le sorgenti grezze stanno in `audio/sorgenti/`, fuori da git. `musica-ia/`: la musica generata (Lyria 3.5, Suno, ElevenLabs), il tema di Alirio Bruni e le voci (L.V., l’Anziano, Yusuf, le voci della nave, la voce di servizio, William); in git stanno solo i file che il gioco usa, una cartella per sigla (383 MP3 al 24 novembre 2026); `originali/` e `anteprime/` restano fuori, in locale e nel backup; `REGISTRO.md` ha una riga per file | nuovo |
| `strumenti/` | `versione.mjs` (le versioni), `changelog.mjs` (l’ordine delle versioni e il CHANGELOG letto dagli strumenti e dalla build: le righe «Per chi gioca» che il gioco mostra dopo un aggiornamento), `verifica_tipografia.py` (il contratto tipografico sui documenti), `riconoscimenti.py` (l’elenco dei riconoscimenti e delle licenze per i titoli di coda, e il file «Riconoscimenti e licenze.txt» che va accanto al gioco, generati dalle fonti vere; i testi delle licenze in `licenze/`), `prova_eseguibile.py` (le prove automatiche nell’eseguibile: i sei finali attraverso l’interfaccia, i salvataggi), `misure/` (le misure nell’eseguibile vero, per la porta di debug di WebView2: i blocchi durante i loghi, i testi a una misura di finestra, il consumo di processore e scheda video scena per scena; i momenti con un’animazione loro guardati e misurati, con i quattro salvataggi che portano davanti a ognuno (documento 30, §9.6); revisione 25, M1, M3, M10), `viste/scafo.py` (la telecamera esterna dello scafo per la lente del visore, composta in codice come le copertine), `linux/costruisci.sh` (la costruzione in WSL o su Linux), `intro/` (scontorno degli still, tempi dei testi, cattura, plancia, la plancia a piena risoluzione dell’intro e `esporta_plancia.py` per la plancia 3D da Blender/Cycles), `audio/` (la catena dei suoni: dalle sorgenti ai file del gioco), `apostrofi.py` (gli apostrofi tipografici nella prosa), `nave/` (la Santa Maria: `misure.py`, l’unica tabella delle misure; `schematiche.py`, le tavole del documento 39; `modello.py`, il modello in Blender (con `--intro` scrive la nave per l’intro del gioco), con `superficie.py` e `pelle.py` per la tessitura dello scafo, `foglio.py` e `confronto.py` per i fogli del documento 40; il file di Blender e la tessitura stanno in `nave/uscita/`, fuori da git) | nuovo |
| `sviluppo/` | `VERSIONI.md`: le regole delle versioni e dei messaggi di commit | nuovo |

Non sono stati importati Favella Studio (l’IDE di Favella1), il sito e il branding del repo.

Nella radice: `README.md` (la facciata pubblica), `LICENSE` (MIT) e `LICENZE.md` (la divisione delle licenze: MIT per il codice, CC BY-NC-SA 4.0 per storia, testi, immagini e musica), `versione.json` (la versione del gioco, unica fonte), `CHANGELOG.md` (il registro delle modifiche). Il gioco originale è stato in `old_version/` fino al 25 novembre 2026: ora sta nella storia, con i suoi tag (`git checkout old-version-final`).

La copia in `motore/esempi/demo/relitto-silente/` è identica a `relitto-silente/` al momento
dell’importazione: resta lì come riferimento intatto dell’originale, mentre il remake si fa
in `relitto-silente/`.

## Requisiti

Python ≥ 3.10 e `lark` (unica dipendenza esterna del motore):

```bash
pip install "lark>=1.1"
```

## Comandi

Dalla radice del progetto:

```bash
python motore/favella.py gioca relitto-silente/relitto.fav
```

```bash
python motore/favella.py compila relitto-silente/relitto.fav
```

```bash
python motore/favella.py collaudo relitto-silente/relitto.fav --finali --percorso collaudo/vivi.txt --percorso collaudo/prima-nota.txt --percorso collaudo/stiva-piena.txt --percorso collaudo/doppio-fondo.txt --percorso collaudo/mani-vuote.txt --percorso collaudo/due-lettere.txt
```

```bash
python collaudo/regressioni.py --riprese
```

```bash
python collaudo/trascrivi.py relitto-silente/relitto.fav collaudo/vivi.txt -o collaudo/trascrizione-vivi.txt
```

Il bilancio dell’aria (le tre partite da principiante, poi 200 partite verosimili per carattere, con gli errori nella fuga a metà e pieni):

```bash
python collaudo/aria.py relitto-silente/relitto.fav collaudo/principiante-curioso.txt collaudo/principiante-frettoloso.txt collaudo/principiante-sperduto.txt
```

```bash
python collaudo/verosimili.py relitto-silente/relitto.fav --fuga 0.5
```

```bash
python collaudo/verosimili.py relitto-silente/relitto.fav --fuga 1
```

```bash
python motore/favella.py esporta relitto-silente/relitto.fav
```

**Tutte le prove del gioco, insieme** (quelle che seguono, tranne la pagina vera e l’eseguibile: tre minuti e mezzo invece di
mezz’ora; le stesse che partono su GitHub):

```bash
node collaudo/tutte.mjs
```

**La pagina vera**: la pagina costruita, quella che entra nel programma, aperta in Edge senza finestra e giocata con il mouse. I
sei finali con i soli pulsanti, salvare e continuare, le partite tenute da parte, i clic di chi gioca, i pannelli da 1024 × 576 a
2560 × 1080, il gioco nella finestra più piccola, l’ipossia, i titoli di coda, uscire e aggiornare con un processo finto, le scene
(documento 44). Da sola una prova si chiama per nome; `--foto` fotografa dove una cade:

```bash
npm --prefix app run build
```

```bash
node collaudo/pagina.mjs
```

**Il programma vero, di nascosto** (solo Windows): una copia con un nome suo, aperta su una scrivania di Windows che non si vede,
con il volume a zero. Non compare niente e non suona niente, e i salvataggi di chi gioca non si toccano. Prova la finestra dentro lo
schermo, la X con la pagina sana e con la pagina bloccata, l’ultima mossa scritta, il secondo avvio:

```bash
npm --prefix app run tauri build -- --no-bundle --config ../strumenti/programma/collaudo.conf.json
```

```bash
node strumenti/programma/prova.mjs
```

La copia prende il posto dell’eseguibile normale in `target/release`; dopo la prova lo si rifà:

```bash
npm --prefix app run tauri build -- --no-bundle
```

Il collaudo a pulsanti (i 17 percorsi attraverso il ponte dell’app):

```bash
python collaudo/pulsanti.py
```

I sei finali, e gli altri percorsi, con i soli menu del modello d’azione dell’app (Node 22):

```bash
node collaudo/menu.mjs
```

I salvataggi (salva e ricarica in ogni stanza di ogni percorso) e gli eventi del suono:

```bash
python collaudo/salvataggi.py
```

```bash
python collaudo/eventi.py
python collaudo/stato.py          # la storia segue quello che è successo: una prova per ogni correzione (revisione 44)
python collaudo/esplora.py        # tutti i pulsanti, da ogni punto dei percorsi: niente si rompe (revisione 44)
```

La cronaca del diario (giocata, ricostruita dopo un caricamento, i segni del fascicolo e delle
traduzioni):

```bash
python collaudo/diario.py
```

La grammatica tipografica dell’app su tutti i percorsi e su tutto il testo dei `.fav`:

```bash
node collaudo/tipografia.mjs
```

Le prove dell’app (il modello d’azione, l’intro, le atmosfere, la grammatica, il ramo, il visore, il diario, il menu):

```bash
npm --prefix app run prove
```

Le versioni:

```bash
node strumenti/versione.mjs verifica
```

L’app (serve Node 22; Rust per l’eseguibile):

```bash
npm --prefix app install
```

```bash
npm --prefix app run dev
```

L’app si apre sul menu principale (`http://localhost:5274/`, dopo i loghi e la dichiarazione; i riconoscimenti sono i titoli di coda, dopo un finale o da «Riconoscimenti» nel menu);
`?gioco` porta dritti al gioco, `?prova` apre la pagina delle misure tecniche, `?campionario` il
campionario del sistema visivo, `?intro&revisione` l’animatic dell’intro, `?finale=vivi&revisione` la scena del
finale «Vivi» (documento 43, §13; con `&varianti=V5,V6,V13` le frasi che ci sono solo in certe partite).

Le prove dentro l’eseguibile vero (dopo averlo costruito): i sei finali giocati cliccando nell’interfaccia,
e i salvataggi:

```bash
python strumenti/prova_eseguibile.py finali
```

```bash
python strumenti/prova_eseguibile.py salvataggi
```

L’elenco dei riconoscimenti e delle licenze, dalle fonti vere, con il file «Riconoscimenti e licenze.txt» che va accanto al gioco (e il controllo che siano aggiornati):

```bash
python strumenti/riconoscimenti.py
```

```bash
python strumenti/riconoscimenti.py --verifica
```

```bash
npm --prefix app run tauri build
```

Test del motore (da `motore/`):

```bash
python test_collaudo.py
```

Dalla 1.5.0 `test_linguaggio.py` legge anche file del repository FAVELLA1 che la copia non porta (il
sito, lo Studio): si gira su un estratto del tag, che ha gli stessi file del motore di `motore/`
(1.6.1: 1.510 passati, 0 falliti, il 27 ottobre 2026; `test_collaudo.py` nella copia, 50 su 50):

```bash
git -C <la cartella del repository FAVELLA1> archive v1.6.1 | tar -x -C <cartella vuota>
```

## Stato verificato all’importazione

- Compilazione: riuscita (15 stanze, 50 oggetti), nessun avviso del linter.
- Collaudo statico: vincibile, nessuna regola irraggiungibile segnalata.
- Collaudo dinamico: la soluzione in `collaudo/` raggiunge l’unico finale in 54 comandi.
- Test del motore: `test_linguaggio.py` 1180 passati, 0 falliti; `test_collaudo.py` 50 passati, 0 falliti.

## Stato del remake (strati 1–5 completi)

- Compilazione: 23 stanze, 93 oggetti, nessun avviso. Collaudatore statico: nessuna regola irraggiungibile.
- Finali: 6 dichiarati, 6 raggiunti dai percorsi in `collaudo/`. Gli invarianti dell’aria sono verificati (vedi `progettazione/03-strati-3-5.md`).
- Esploratore: 23 stanze su 23, nessuna anomalia, nessuna eccezione del motore.
- Il motore non è stato modificato.
- Revisione (`progettazione/04-revisione.md`): dodici problemi di codice, cinque di storia e cinque di collaudo, fra cui un bug grave (il risuonatore posato non si riprendeva). Tutti corretti; quattro percorsi nuovi impediscono che tornino.
- Collaudo di regressione: 17 percorsi su 17, più la prova di ripresa di ogni oggetto.

## Stato dell’app

- **Fase 1, la prova tecnica: chiusa** (`progettazione/08-fase-1-prova-tecnica.md`). Il motore vero gira dentro Pyodide nell’app Tauri; la partita si gioca a soli pulsanti; l’audio in Rust tiene. Su Windows: primo comando in circa 1,7 s, turni in 6 ms. Su Linux costruiti il .deb e l’AppImage; manca la prova su una macchina vera.
- **L’intro: storyboard 2, approvato** (`progettazione/09-intro-storyboard.md`). La tavola e il quadro finito della scala sono in `progettazione/09-*.html`. **L’animatic** gira nell’app: `npm --prefix app run dev`, poi `http://localhost:5274/?intro&revisione` (§10 dello storyboard).
- **Il suono: la bibbia e il prototipo** (`progettazione/10-bibbia-sonora.md`). Dal 15 ottobre 2026 ogni suono del mondo è sintetizzato nel motore (bibbia, §10); le voci, dal 29 ottobre, sono file registrati o generati (`audio/LICENZE.md`, documenti 35 e 41); dal 16 ottobre il gioco suona: la partita manda ogni turno alla regia del motore (§11), e `cargo run --release --example prova_partite` fa giocare le venti partite di collaudo al suono, e dal 1° gennaio 2027 anche alle voci vere, perché due non parlino mai insieme; i pulsanti hanno il loro tocco (§11.4: acciaio, poi membrana, nella fuga uno strappo; `cargo run --release --example rendi_interfaccia`); e c’è la musica (§11.5 e `progettazione/21-la-musica.md`: il menu, le soglie degli atti, l’Anziano, le chiusure; `cargo run --release --example rendi_musica`); le echi del Sintonizzatore hanno la loro voce, spostata di frequenza (§11.6; `cargo run --release --example rendi_echi`). I tre ambienti (la plancia, lo scafo, il vestibolo) suonano nell’app e si ascoltano in `progettazione/ascolti/` (11-…), con un campionario dei suoni uno per uno. Il motore è in `app/src-tauri/src/mondo/`; `cargo run --release --example rendi_ambienti` li rende su file, `cargo run --release --example misura_strati` misura ogni generatore da solo, `python strumenti/prova_eseguibile.py mondo` li misura nell’eseguibile.
- **Fase 2, il ponte e il modello d’azione: chiusa** (`progettazione/12-fase-2-ponte-e-modello.md`). I sei finali si giocano con i soli menu dell’app (4 voci per cosa in media, contro le 33 del motore grezzo); salvare e ricaricare in ogni stanza dà la stessa partita (463 salvataggi su 463); il ponte manda al suono 51 stati e 84 tipi di evento.
- **Fase 3, il sistema visivo: chiusa**, e proseguita con l’interfaccia viva (`progettazione/14-fase-3-sistema-visivo.md`, `30-interfaccia-viva.md`). Il gioco si gioca
  nell’app con lo stile «Membrana»: l’acciaio della Santa Maria, la membrana che cresce al primo contatto,
  le atmosfere con i contrasti provati in 54 climi, la lamina del testo con la grammatica tipografica
  (ogni testo del gioco riconosciuto e ricostruito carattere per carattere), il ramo delle azioni e il
  fiore, il visore, il dialogo, i salvataggi su disco, il diario, il menu principale e i titoli di
  coda (i riconoscimenti non sono più una schermata dell’avvio). Resta la partita intera giocata a mano.
- **Le decisioni dell’autore** dopo la seconda sessione: `progettazione/06-app-desktop.md`, §18.
- **La musica generata** (`progettazione/22-musica-con-lyria.md`, `audio/musica-ia/`): i file sono collegati al motore audio (`mondo/musica_file.rs`, documento 22 §10), che li suona al posto della musica sintetizzata del 21 (tenuta come ripiego); da ascoltare nel gioco.
- Versione: quella di `versione.json` (al 24 novembre 2026 la **0.2.5-beta.15**, una pre-release del canale di prova; `CHANGELOG.md`); il primo rilascio pubblico sarà la 1.0.0 (`sviluppo/VERSIONI.md`). Dal 21 novembre 2026 è pubblica la demo dell’atto I (`progettazione/42-la-demo-dell-atto-I.md`).
- **Dove siamo adesso** lo dice sempre `progettazione/31-prompt-prossima-sessione.md`.

Il progetto è sotto git, su GitHub (`Pitz72/il-relitto-silente-opensource`, ramo `main`).

## Licenza

MIT per il codice, CC BY-NC-SA 4.0 per storia, testi, immagini e musica: vedi `../LICENZE.md`. Il motore Favella1 ha la sua licenza MIT (`motore/LICENSE`).
