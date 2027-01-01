# La voce di William nel gioco (documento 41)

Scritto il 16 novembre 2026, a notte. La richiesta dell’autore, il 15 novembre, con le prime quattordici prese di
Leonardo Tomassetti (la plancia, `SM-001`…`SM-014`): «ma non ti avevo già mandato dei file di Leo? perché non sono
integrati? Il modo in cui l’audio del parlato e dei dialoghi deve funzionare è esattamente come abbiamo fatto ne Il
Viaggiatore». Poi: «Sì, costruiscila».

Le prime quattro prese erano arrivate il 13 novembre: controllate e archiviate, nel gioco non c’erano, perché il
gioco non aveva un lettore per la voce di William. Avrei dovuto dirlo subito e proporre di costruirlo.

## 1. Come funziona nel Viaggiatore

Studiato il 15 novembre sul sorgente (`C:\Users\Utente\Documents\GitHub\IlViaggiatore`, versione 1.42.0:
`app/src/gioco/voce.ts`, `parti.ts`, `components/ViaggiatorePlayer.tsx`, `gioco/musica.ts`; il progetto è in
`pre-produzione/08-doppiaggio-tts.md`). Come lo vive chi gioca:

- il testo del turno compare tutto, e la voce parte da sola con lui; il testo non avanza con la voce;
- le parti si ritrovano dal **testo stampato**: il racconto è del narratore, le «» del personaggio, le parentesi della
  voce di servizio; vanno **in fila** nell’ordine del testo, con 0,3 s fra due frasi della stessa riga e 0,55 fra due
  righe;
- al primo tasto (non Maiusc, non Tab) o al primo comando la voce **tace di colpo**, e il testo resta; Esc, se la voce
  parla, la zittisce soltanto, senza aprire la pausa; **F2** ridice l’ultimo turno;
- le **risposte dei dialoghi** le legge il narratore (è il protagonista) quando ci si ferma sopra con il mouse un terzo
  di secondo, o ci si arriva con la tastiera; mai sopra chi sta parlando; scelta una risposta, non si ridice;
- una riga **senza file resta muta**: niente sintesi di riserva;
- un modo della voce nelle opzioni («recitata», «nessuna», «lettore di schermo»), un cursore «Voce»;
- la musica scende di 6 dB sotto la voce.

## 2. Come è fatto qui

**Le prese** (`strumenti/audio/voce_william.py`). Leonardo consegna un WAV per presa, con la sigla del copione come
nome (`sm-001.wav`, e così via: le sigle e i testi sono in `doppiaggio/william/copione.json`). Lo strumento, per ogni
presa arrivata in `doppiaggio/william/consegne/` (fuori da git):

- toglie il silenzio ai due capi: la voce comincia dove un pezzo di 20 ms passa −40 dBFS, e da lì si torna indietro
  finché c’è qualcosa sopra −66 (il **respiro** prima della prima parola resta); ogni presa di Leonardo comincia con
  mezzo secondo di rumore della registrazione, staccato dalla voce da un silenzio vero, che resta fuori;
- porta le parole a −23 dBFS (la mediana dei pezzi di 50 ms) e piega piano i picchi sopra −4,5 dB fino a −1,5;
  nessun filtro, nessun taglio dentro la presa;
- scrive `audio/musica-ia/WI/WI-<SIGLA>.mp3` (mono, 44,1 kHz, 96 kbit/s), le impronte, la tabella per il ponte e per
  la pagina (`app/src/motore/racconto.json`: ogni pezzo del copione che ha la sua presa, con le parole che William
  dice), la tabella delle sigle per il motore (`app/src-tauri/src/mondo/prese_william.rs`, tutte le 604 sigle del
  copione) e le risorse dell’app (`tauri.conf.json`).

Una presa «uguale» a un’altra (il copione le registra una volta sola) suona quella. Una presa già fatta dalla stessa
sorgente non si rifà. Quando arrivano prese nuove: si copiano in `doppiaggio/william/consegne/` e si lancia lo
strumento, poi si costruisce il gioco.

**Il ponte** (`app/src/motore/ponte.py`, `_racconto`). A ogni turno trova a schermo i pezzi che hanno la loro presa:
le parti che dice William (il racconto, le scritte che legge fra «», mai le voci degli altri) devono esserci tutte, in
fila; fra una parte e l’altra possono stare le voci degli altri. Il pezzo più lungo vince, e due pezzi non si
sovrappongono. Manda al suono l’evento **«racconto»**, con due liste: le prese che nel testo vengono prima di ogni
altra voce (`prese`) e quelle che vengono dopo una di loro (`poi`: un personaggio parla, e William racconta dopo).
Anche il primo turno: all’inizio della partita William racconta la plancia. Le risposte dei dialoghi non vanno
nell’evento.

**Il motore audio** (`app/src-tauri/src/mondo/racconto.rs`). Un lettore suo, asciutto (è il narratore: non passa
dalla cuffia), sul cursore del parlato, con le parole intorno a −18 dBFS. Erano −22 (fra Yusuf e la voce di
servizio), appena 2 dB sopra la plancia calma: l’autore, giocando la beta 13 il 16 novembre 2026, «La voce di
William nella parte "gioco" è un po bassina». Alzata di 4 dB (`LIV_WILLIAM` in `mondo/mod.rs`); i suoi picchi (la
cresta delle prese è di 19 dB sopra le parole) li piega un tetto suo a −4,5 dBFS (`TETTO_WILLIAM`), prima del
limitatore del mixer, così il mondo sotto di lui non si abbassa a ogni consonante forte. Lo stesso giorno, sulla
beta 14: «la voce dell’assistente è bassa come era bassa la voce di William nel gioco, quando legge il risultato
dell’analisi della nave»: la voce di servizio stava 5 dB sotto William, e nello stesso turno si sentono uno dopo
l’altra. Portata al suo livello (`LIV_SERVIZIO`, +9 dB sopra il lettore), con lo stesso tetto ai picchi.

- Un turno nuovo fa tacere quello che diceva, in sei centesimi di secondo; le prese del turno partono con il testo
  (0,15 s; la prima della partita 2 s, quando l’intro si è aperta sulla plancia), in fila, con 0,55 s fra l’una e
  l’altra.
- Le altre voci (la nave, Yusuf, la scatola nera, la voce di servizio) **aspettano William**, e poi la loro pausa; le
  prese `poi` aspettano che le altre voci, e l’Anziano, abbiano finito.
- F2, e dal 1° gennaio 2027 il pulsante «ridici» accanto a «diario» e «menu», ridicono **le voci**, non solo William (revisione 44,
  REG-1 e GIO-12): prima quella interrotta andando avanti, da capo, con quelle che la seguivano, per le tre mosse dopo; premuto
  ancora, tutte quelle dell’ultimo turno nell’ordine del testo. Non toglie aria. Una partita nuova o caricata le dimentica.
- Le altre voci, quando si va avanti, **tacciono** (l’autore: «Sfuma subito»): la loro fila si svuota, e quella che parla sfuma in 0,3
  secondi se nel turno nuovo parla William o se la stanza è un’altra; se no finisce la frase. Fa eccezione la registrazione del
  piccolo mentre si parla con lui: non si taglia, ed è William che aspetta.
- L’anteprima di una risposta parte solo se William non sta raccontando il turno; un’anteprima può prendere il posto
  di un’altra, e non diventa l’ultimo turno di F2.
- Una presa che non c’è non tiene ferma la fila.
- La pagina può sapere se William parla (`audio_mondo_stato`, il campo `racconto`), e se parla qualcuno (`parlato`).

**La pagina.** F2 ridice (`tastiera.ts`); ogni altro tasto lo fa tacere, tranne Maiusc, Ctrl, Alt, Tab ed Esc; Esc, se
William parla, lo zittisce soltanto, se no fa quello che faceva (chiude il fiore, apre la pausa). Nel dialogo
(`Dialogo.tsx`), fermandosi un terzo di secondo con il mouse su una risposta, o arrivandoci con la tastiera, William
la dice, se Leonardo l’ha registrata (`racconto.ts`, `racconto-tabella.ts`); se a un turno nuovo il mouse è già fermo
su una risposta, aspetta che si muova (anche di poco: la risposta può essergli comparsa sotto), e il fuoco che il dialogo mette da sé sulla prima risposta non conta. Nella
scheda Audio delle opzioni, **«Voce di William»: recitata o nessuna** (di base recitata; «nessuna» vale anche nell’apertura, dove le sue parole si leggono: l’autore, 1° gennaio 2027); il testo del cursore
«Parlato» non dice più che le voci non ci sono.

## 3. Le scelte mie, da dire all’autore

- **La musica non scende sotto William.** Nel Viaggiatore scende di 6 dB; qui il 2 novembre l’autore ha chiesto
  musica ferma e più bassa sotto le voci, senza salire e scendere («fa troppo radio»). Ho tenuto la sua regola del
  Relitto. Se la vuole come nel Viaggiatore, è una riga.
- **Le pause.** Fra due prese di William 0,55 s (la pausa fra due righe del Viaggiatore); fra William e una voce
  della nave resta la pausa approvata il 7 novembre (1,4 s).
- **Il lettore di schermo** non ha un modo suo: il gioco ha già la sua accessibilità, e la scelta è «recitata» o
  «nessuna».
- **Una presa che contiene la voce di un altro in mezzo** (per esempio il racconto, poi una voce della nave, poi
  ancora il racconto, in una presa sola) suona intera e poi lascia parlare l’altro: Leonardo registra una presa per
  pezzo, e dentro non si taglia. Il contrario, una battuta di Yusuf con il racconto in mezzo, dal 17 novembre si
  divide nelle sue frasi (§5). Con le prime quattordici non succedeva; succede con `SM-030`, la scansione lunga
  (§5). **Dal 24 novembre 2026 non è più così per la voce di servizio**: l’autore ha detto che «va sistemato», e
  una presa con il computer di bordo o la tuta in mezzo si divide nelle pause che Leonardo ha lasciato (§5). Dal
  26 novembre lo stesso vale per le voci della nave.

## 4. Le prove

- **In Rust** (`sintonia.rs`, il mondo intero): William fra le parti del computer di bordo e fra le voci della nave.
- **In Rust** (`racconto.rs`): le prese partono con il testo, in fila con la pausa; un comando nuovo le fa tacere e F2
  le ridice; le prese `poi` aspettano le altre voci; l’anteprima non parla sopra il racconto, una prende il posto
  dell’altra; spenta, non parte niente; una presa che manca non ferma la fila. Le 17 partite nel motore audio
  (`prova_partite`) con l’evento nuovo.
- **In node** (`prove/racconto.test.ts`): le parole contate come il ponte; ogni presa della tabella ha il suo file; le
  risposte; i tasti.
- **Il collaudo** (`collaudo/eventi.py`, punto 8): il copione è quello del gioco di adesso (se i `.fav` cambiano, le
  sigle possono spostarsi: si rifanno il copione e le prese), le prese della tabella hanno il loro file, e
  all’inizio della partita William racconta la plancia.

## 5. Le prese, a oggi

**Quattrocentonovantotto, dal 1° gennaio 2027.** La consegna del 1° gennaio (`TransferNow-20270101vbJbcF6y.zip`, 54 file,
48 kHz, 24 bit, mono; fondo sotto −82 dBFS; picchi fra −10,4 e 0 dBFS, diciotto sopra i −3 chiesti, e in `FU-031` dieci
campioni pieni, un quinto di millisecondo in tutto): `FU-001`…`FU-037`, la fuga intera, e le due da rifare, `ME-029` e
`SM-077`, con il testo nuovo. **I cinque atti sono completi.** 498 su 655, il 76,0 % delle prese e l’81,1 % delle parole; nel
gioco le prese durano 89 minuti. Ne restano 157: i finali (71), la matrice (39), le echi (24), «Dappertutto» (13), l’aria (10).

- **Il testo** è quello del copione (`consegne/controllo-2027-01-01.json`): 47 prese identiche, sette con una parola che Whisper
  scrive diversa. Sei sciolte con altri tre modelli o con una misura. «È l’Ingegnere» (`FU-022a`, `c`) e «È il tecnico» (`FU-027d`),
  scritte «e»: la prima formante della vocale sta a 474–502 Hz, come nelle sue «è» aperte (471 e 567) e non nelle chiuse (354 e
  371), e dopo «Ingegnere» c’è mezzo secondo di pausa. «Ci ha giocato» (`SM-077`), scritto «già»: la consonante è sorda. «Est»
  (`FU-026`), scritto «Esta»: è il fiato della t. Una «e» in più in `FU-014`: la sentono due modelli su quattro. Per l’orecchio
  dell’autore restava «Le funi» in `FU-031`, dove l’ultima vocale è un soffio e due modelli sentono «fune».
- **L’ascolto**: `consegne/Ascolto fuga 2027-01-01/ascolta.html` (`SM-077`, «funi» e tre scene rese dal motore). L’autore, lo stesso
  giorno: «gli audio […] sono tutti perfetti». Niente da rifare.
- **Partono tutte**: 33 nei percorsi del collaudo, le altre 21 ognuna nel suo stato (poca aria, il bengala acceso, il groviglio che
  tiene, la voce dei nomi riascoltata o interrotta, il risuonatore restituito o in mano).
- **Le voci in mezzo**: `FU-027c` si divide dove il tecnico di carico dice «Deve.» (`TAGLI`). Nella chiamata sullo scafo le battute
  di Yusuf erano già divise (`YU-07a`, `b`, `YU-08a`, `b`), e William entra dopo ognuna. Sulle scene rese le pause fra una voce e
  l’altra vanno da 0,6 a 1,7 secondi, e nessuna voce sta sopra un’altra.
- **La voce dei nomi** comincia all’arrivo nella gola di mezzo e dura undici secondi (`PON-5`, documento 44): adesso William ci
  racconta sopra la gola, e dice che sente una voce quando quella ha appena finito. Si corregge nel blocco 2, con il resto di `PON-5`.
- **Una riga che al copione mancava** (lo stesso giorno, l’autore: «Sì, tutte»; documento 44, `VOC-2`): `PO-081`, le cinquantotto
  parole di William intorno all’ultima voce, dopo il congedo dell’Anziano. Lo strumento leggeva soltanto i nodi con il nome di una
  parola, e «ultima voce» ne ha due. È l’ultima sigla del capitolo, e le altre non si spostano. Le prese in tutto sono **656**: 498,
  il 75,9 % (l’80,8 % delle parole); all’atto IV manca lei. Quando arriva va divisa in cinque parti, e la registrazione dell’ultima voce
  in quattro (`VOC-4`).
- **Una riga che nessuno può sentire** (lo stesso giorno, l’autore: «Sì, toglila»; documento 44, `ESP-8`): `TR-012` non si chiede più a
  Leonardo. La frase e la sigla restano nel gioco (`NON_SI_SENTONO`). Le prese tornano **655**: 498, il 76,0 % (l’80,9 % delle parole);
  ne restano 157. Il copione e il rapporto del 1° gennaio sono in Download, **da mandare a Leonardo**.
- **La riga dell’atto I** che Leonardo cercava era `SM-077`. Il rapporto del 23 dicembre la metteva fra quelle da rifare, ma la
  tabella diceva soltanto «98 su 99»; lo strumento adesso scrive le sigle accanto al capitolo.

**Quattrocentoquarantaquattro, dal 23 dicembre 2026.** La consegna del 23 dicembre
(`TransferNow-20261223IcrrsaEC.zip`, 32 file, 48 kHz, 24 bit, mono; picchi fra −11,7 e −1,1 dBFS, nessun campione
pieno; fondo sotto −82 dBFS): `PO-036`…`PO-080`, il colloquio con l’Anziano (le risposte di William, il racconto intorno
alle parole dell’Anziano e in mezzo, il congedo, la dissolvenza), `ME-011` che mancava, e le quattro da rifare, **giuste**:
`ME-039a`, `b` e `c` con il loro numero, `PO-030` con «schema» (quattro modelli di Whisper; quella di prima in
`consegne/2026-12-23-sostituite/`). **L’atto IV è completo** (63 su 63). 444 su 617, il 72,0 % (il 72,7 % delle parole);
nel gioco le prese durano 82 minuti. Ne restano 173: `ME-029` e `SM-077` nel testo nuovo, la fuga, i finali, le echi, la
matrice, l’aria. Il testo è quello del copione (`consegne/controllo-2026-12-23.json`); due parole sono per l’orecchio
dell’autore, perché quattro modelli su quattro le sentono diverse: `PO-036`, «sul petto della **tuta**» sentito «tota», e
`PO-064`, «**Gli** ho lasciato un segno» sentito «Io ho lasciato». `PO-071b` («Una pausa lunga.») comincia dopo dieci
secondi di silenzio, tolti con i capi. Provate al loro comando in tutto l’albero del colloquio, in ogni stato: partono
tutte tranne `ME-011` («L’altare è già aperto.»), che nessuno può sentire: aperto l’altare il disco non c’è più, e il
motore risponde prima «Non vedo 'il disco' qui.» (lo stesso caso di `ME-017` e `ME-054`).

**William in mezzo all’Anziano** (23 dicembre 2026). Era l’ultima voce a cui William non sapeva alternarsi (qui sotto,
«Per le prese che verranno»). La battuta dell’Anziano è una registrazione intera, e partiva 0,4 secondi dopo il suo nodo
senza sapere di William: si sarebbero parlati sopra. A leggere il codice di prima succedeva già dal 17 novembre, con «Una
pausa.» (`SM-038`) in cinque battute.

- **I file dell’Anziano non si toccano.** Dove nel testo William racconta in mezzo, la registrazione si ferma a metà del
  silenzio vero fra le due frasi (da 0,9 a 1,9 secondi, sotto −57 dBFS) e riprende da lì quando lui ha finito: dodici
  punti in undici battute (`TAGLI_AN` in `musica_file.rs`, la fila in `voce_anziano.rs`). Se William lì non parla (la voce
  spenta, un tasto che lo zittisce) non si ferma.
- **Chi viene prima nel testo parla prima**: William («La figura non muove le labbra…»), e al congedo la tuta che legge
  l’aria. L’evento «racconto» porta `dopo_anziano`, quante frasi dell’Anziano stanno prima di ogni presa «poi».
- **Le pause** fra una voce e l’altra: da 1,1 a 1,5 secondi, misurate sulle scene rese; 1,8 fra William e la tuta.
- **Quando si comincia**: al primo incontro a 4,6 secondi, dove il canto sfuma e le parole compaiono (prima lì entrava
  l’Anziano); quando il colloquio si riapre a 2 secondi, con le parole.
- **Il livello**: l’Anziano stava 7 LUFS sotto William (−20 contro −13). Alzato di 5 dB, sta 2 LUFS sotto, come Yusuf.
- **Le risposte sotto il mouse**: William non le dice più sopra chi sta parlando, nemmeno sopra Yusuf o la nave (§1, «mai
  sopra chi sta parlando»: prima si guardava solo lui). La domanda del Piccolo non conta, perché gira finché non le si
  risponde (`VociNave::fila_in_corso`). «Ascolta il canto» fa tacere William e l’Anziano.
- **Un «No.» di troppo**: `VI-009` si ritrovava dentro le parole dell’Anziano e di Yusuf (CHANGELOG, «Corretto»).
- **Le prove**: quattro in `voce_anziano.rs`, `nel_colloquio_l_anziano_e_william_parlano_nell_ordine_del_testo` in
  `sintonia.rs` (il congedo intero, senza William, con un tasto che lo zittisce, senza il file dell’Anziano, il primo
  incontro, le risposte), `colloquio()` in `collaudo/eventi.py`, che confronta battuta per battuta i punti del motore con
  il testo del gioco.
- **L’ascolto**, reso dal motore: `consegne/Ascolto Anziano e William 2026-12-23/ascolta.html` (due parole e quattro
  scene). **Ascoltato dall’autore lo stesso giorno, tutto approvato**: le due parole e le quattro scene, «ok» una per una.
  Niente da rifare.

**I finali nel copione** (23 dicembre 2026). Il capitolo che andava a Leonardo veniva da `finali.fav`: 33 prese lunghe, quattro
delle quali quasi uguali, senza la riga del registro di bordo, che dal 6 dicembre è di William (documento 43, §16). Le scene
invece hanno una frase per immagine. Adesso il capitolo è fatto delle loro 71 frasi, dalla stessa tabella del gioco
(`finali_delle_scene` in `copione_william.py`, da `app/src/finali/frasi.ts`; una prova in `racconto.test.ts` le tiene uguali), con
sopra ognuna quello che si vede (`vede` in `contesti.json`). Il capitolo vecchio resta in `copione.json` con il segno
`alle_scene`: serve al ponte e non si stampa. Le prese in tutto passano da 617 a **655**, le parole diminuiscono: 444 su 655, il
67,8 % delle prese e il 74,0 % delle parole. Nel gioco non è cambiato niente.

**Quattrocentotredici, dal 18 dicembre 2026.** Le consegne del 17 e del 18 dicembre (`TransferNow-20261217iAExRzrB.zip`,
42 file, e `TransferNow-202612184mrYAhey.zip`, 36 file): `ME-012`…`ME-056` e `PO-001`…`PO-035c`. Tutte a 24 bit, 48 kHz,
mono; fondo intorno a −85 dBFS. Settantaquattro nel gioco: `ME-029` è uscita lo stesso giorno, perché
l’autore ne ha cambiato il testo («Il proiettore non si ripara», al posto dell’ultimo «tu» del racconto). È uscita anche `SM-077`, del 18 novembre: il titolo sul lettore di ebook adesso è
«…sione Sconosciuta», un’avventura vera di Bonaventura Di Bello (CHANGELOG, «Cambiato»). L’autore ha ascoltato i sette punti
dubbi: **`PO-030` «dice schermo»**, al posto di «schema», ed è da rifare; «soglia» in `PO-029`, `ME-034`,
`ME-053` e `ME-018` vanno bene. Manca `ME-011` («L’altare è già aperto.»),
rimasta indietro. Tre file avevano una storia loro:

- `ME-039`, la frase delle fasce del pilastro: Leonardo ha lasciato nove decimi di silenzio al posto del numero, perché il
  copione chiedeva i numeri a parte, sospesi. Invece di incollarli in mezzo a una frase, adesso sono tre prese intere, una
  per numero (`CIFRE` in `copione_william.py`; lo zero non si vede mai, la prima fascia si accende entrando). Da registrare.
  La presa arrivata è in `consegne/ritirate/`.
- `EQ-021` ed `EQ-022`, che c’erano già dall’11: le ha rimandate senza che gliele chiedessimo. La `EQ-021` nuova tocca il
  massimo per 15 millesimi di secondo a 2,06 s, la vecchia no. L’autore, ascoltate tutte e quattro: «tieni la seconda, la
  prima è più esclamativa, la seconda è più empatica». Nel gioco ci sono le seconde; le prime in
  `consegne/2026-12-18-sostituite/`.

`PO-026a` ha in mezzo la tuta che dice l’aria: divisa a 6,26 s (`TAGLI`), verificata con tre modelli di Whisper. **Provate
al loro comando** rigiocando i percorsi e dando ogni comando in ogni stato delle stanze: 73 su 75 suonano. `ME-017` e
`ME-054` no, e non per colpa delle prese: nessun giocatore può leggerle (documento 31, «Da verificare»).

**Duecentonovantaquattro, dal 9 dicembre 2026.** La consegna del 9 dicembre (`TransferNow-20261209KsyWRkkF.zip`, 11
file, 48 kHz, 24 bit, mono; picchi fra −5,9 e −1,7 dBFS, nessun campione pieno; parole fra −26,7 e −22,0 dBFS; fondo
sotto −82 dBFS; in testa 1,0–1,3 s, in coda 1,4–1,8 s): `TE-001`…`TE-009`, il laboratorio dell’energia (la stanza
spenta e accesa, il banco, gli appunti con i nomi, il generatore spento e acceso, il Sintonizzatore, il cristallo
opaco e quello che sveglia i macchinari), e `VI-043` e `VI-064` **rifatte, giuste**: «della grandezza di una
mandorla» e «non ci si avvicinano» (tre modelli di Whisper, ogni parola con probabilità 1,00). Le due di prima
restano nelle consegne: `vi-043.wav` in `2026-12-07-sostituite/`, `vi-064.wav` in `2026-12-09-sostituite/`. L’autore
aveva messo la consegna in una cartella a parte perché cinque file avevano lo stesso nome di file già in
`Downloads/DOPPIAGGIO LEO`; quattro copie (`TE-006`, `TE-008`, `TE-009`, `VI-043`) stanno anche lì, identiche.
Nessuna delle frasi nuove dei finali (`R`, `V`, `N`, `M`, `S`, `D`, `L1`…`L14`) è in questa consegna. Controllo in
`doppiaggio/william/consegne/controllo-2026-12-09.json`.

Il testo è quello del copione, tranne una parola: in `TE-001`, `TE-003` e `TE-004` Whisper sente «schermi» dove il
testo dice «schemi» (i disegni sul banco, e nel gioco il banco si chiama anche «schemi»), con tre modelli diversi e
probabilità 1,00. L’autore le ha ascoltate (`consegne/Ascolto dubbi Whisper 2026-12-09/ascolta.html`, un pulsante per
frase): **«schermi tutti e tre»**. Sono da rifare (`DA_RIFARE` ed `ERRORI` in `copione_pdf.py`) e restano nel gioco
finché non arrivano quelle nuove. Ora sono 294 su 616; senza le tre 291, il 47,2 %. Il copione ha le 325 ancora da
registrare (68 pagine), con le tre in evidenza a pagina 2; il rapporto è quello del 9 dicembre. Giocate dal ponte,
partono tutte e undici al loro comando (`guarda` nel laboratorio prima e dopo l’energia, `esamina il banco`,
`analizza il banco`, `esamina il generatore` prima e dopo, `esamina il sintonizzatore`, `usa il cristallo sul
generatore` opaco e attivo, `esamina il seme` scuro, `esamina le teche chiuse`). Negli MP3 del gioco i picchi stanno
fra −5,9 e −0,7 dBFS (`WI-VI-043`: è la compressione MP3; nel gioco il motore tiene comunque i picchi della voce di
William sotto −4,5, `TETTO_WILLIAM`). La voce di servizio dopo
`TE-003`, `TE-006` e `TE-007` viene dopo William, non in mezzo: nessun taglio.

**Duecentoquarantasei, dal 1° dicembre 2026.** La consegna del 30 novembre (`TransferNow-20261130iWxP6J6V.zip`, 33
file, 48 kHz, 24 bit, mono; picchi fra −7,8 e −0,9 dBFS, nessun campione pieno): `VI-021`…`VI-052` (la placca, la
scatola nera, la teca e il seme, l’arca), `CO-010c` e `CO-010d` rimaste indietro, e `VI-010`…`VI-012` **rifatte col
testo nuovo, giuste** («non siamo…», e la esse nella frase dopo). 246 su 616, il 39,9 % (il 41,1 % delle parole);
niente da rifare; il copione ha 370 prese. Leonardo chiedeva se in `VI-025` dire «soli» invece di «oli»: l’aveva
già registrata come è scritta («o, elle, i»), ed è approvata.

**La scatola nera** (`VI-032`). William dice «Un buco.», «Un buco più lungo.» e la chiusa in mezzo alla voce di L.V.:
la registrazione di L.V. si divide nei suoi due buchi, come le battute di Yusuf («Sì, dividila»). `voce_lv.py --serra`
lavora il nastro intero e poi taglia (`LV-02a`, `b`, `c`; in fila sono la registrazione di prima, controllato per
correlazione); ogni parte ha il suo `livello_proprio`, perché il lettore porta ogni file al livello delle sue parole
e il nastro che si rovina deve restare com’era. Il ponte manda le parti (`PARTI_LV`), il motore cede a William
(`dopo_voci` 1, 2, 3). `VI-032` ha tre tagli (19,24, 26,75, 39,76 s), `VI-049` due (7,68, 14,87), intorno alla tuta.
Ascoltata dall’autore: ordine giusto, «la voce di LV è bassa rispetto a William, troppo», e «nel primo attacco di LV
c’è troppa pausa». Rifatta: +8 dB (le parole fra −20 e −14 dBFS, William a −13,5), 0,9 s di fruscio tolti in testa e
la prima parte che entra dopo la pausa corta (da 3,3 a 1,6 s): «Va bene».

Giocando scattano tutte tranne due, e sono i `.fav`: `VI-044` («prendi il seme» davanti alla teca chiusa: la regola
non scatta, era già segnata) e `VI-036` («esamina la teca» dopo aver preso il seme risponde ancora «sopra, il seme
fluttua libero»: la condizione «il seme è nella serra morente» resta vera con il seme in mano). Da studiare prima di
proporle. *10 dicembre 2026:* `VI-036` ora scatta (l’autore: «ok correggi»; `vita.fav:145` vuole anche «il giocatore non
ha il seme»). Lo stesso giorno anche `VI-044` («correggi»: il seme è nella serra fin dall’inizio, `vita.fav:154`). E due frasi nuove nella fuga, da registrare: `FU-035` e `FU-036` (la voce dei nomi ascoltata di nuovo; l’autore: «Vai»). Poi una terza, `FU-037` («esamina la gola» nel santuario, nella fuga; «Sì, falla»). Le sigle del copione diventano 619; nessuna delle vecchie si sposta. Il prossimo copione per Leonardo deve averle tutte e tre. Ascolti: `consegne/Ascolto prese 2026-12-01/` («teca», «Della teca», «distinguo»: detti giusti).

**Duecentosedici, dal 29 novembre 2026.** La consegna del 29 novembre (`TransferNow-202611290bdGUS2M.zip`, 32 file,
48 kHz, 24 bit, mono; picchi fra −9 e −2,4 dBFS, nessun campione pieno, quello che lo strumento toglie ai capi sta
sotto −55 dBFS): `CO-011`…`CO-018` (la lastra dati e la Grande Porta) e `VI-001`…`VI-018` (la serra morente), 30
prese nuove, più `CO-004` e `IN-083` **rifatte e giuste** (quelle di prima in `consegne/2026-11-29-sostituite/`).
`VI-007` si divide in due a 8,81 s, nei dieci secondi che Leonardo ha lasciato alla voce della tuta; `VI-013` comincia
dopo dodici secondi di pausa, tolti con i capi: la tuta parla prima. Tutte le 32 scattano giocando dal ponte (i venti
percorsi e quattro rami in più). Mancano nella serie `CO-010c` e `CO-010d`. Passate compilazione, prove in node,
collaudi, tipografia.

Whisper (`consegne/controllo-2026-11-29.json`, i dubbi riascoltati con tre modelli). Ascoltati dall’autore da una
pagina con un tasto per ognuno (`consegne/Ascolto dubbi Whisper 2026-11-29/ascolta.html`): `CO-018` «di qui non passo»
e `VI-006` «una faccia tesa sugli zigomi» **vanno bene**. La placca no: «NON SIAMO S—» detto «non siamo esse»
(`VI-010`, `VI-011`, `VI-012`): «dovrebbe essere una parola spezzata, non leggere la lettera […] forse dovremo
spiegarglielo meglio e dirgli quale è la parola da spezzare, gli verrebbe più naturale». **Da rifare**, con la parola
(«soli») e come dirla nel copione e nel rapporto. Con le tre fuori dal conto sono 213 su 616, il 34,6 % (il 35,3 %
delle parole); il copione ha 403 prese.

**Poi, lo stesso giorno, il testo è cambiato.** L’autore: «la frase non siamo s- non è una cosa che Will dice, ma è una
cosa che legge… quindi sarebbe più naturale che lui dica» che sembra incompleta. Proposte le tre frasi prima e dopo,
approvate: «Sì cambiale». Sullo schermo resta «NON SIAMO S—»; la frase che segue dice che l’ultima parola è rimasta
alla esse (`VI-010`, `VI-011`) e, completata, «non siamo soli» al posto di «OLI», che detto da solo suona «olio»
(`VI-012`). Nessuna sigla si è spostata. Le tre prese di prima dicono il testo di prima: **tolte dal gioco**
(`consegne/2026-11-29-sostituite/`), 213 su 616. Nel copione il riquadro rosso ha «Il testo di prima», «Devi dire» e
come dirlo: arrivato alla scritta, «non siamo…» e fermarsi, senza dire la lettera.

**Centottantasei, dal 26 novembre 2026.** La consegna del 26 novembre (`TransferNow-202611260PCmLkHH.zip`, 30 file,
48 kHz, 24 bit, mono; picchi fra −5,9 e −1,5 dBFS, nessun campione pieno, nessun silenzio lungo fuori dalle pause
volute, nessuna rilettura; quello che lo strumento toglie ai capi sta sotto −55 dBFS): `IN-069`…`IN-084`, il
risuonatore, il coro delle gole, la gola di mezzo e la voce dei nomi, e `CO-001a`…`CO-010b`, il corridoio principale
e le tacche. **L’atto II è completo** (73 su 73, come l’atto I); il corridoio è a 14 su 27. In tutto 186 su 616, il
30,2 % (il 30,7 % delle parole). Il rapporto è in `doppiaggio/william/resoconti/`. Giocate dal ponte, le trenta prese scattano tutte al loro comando. Rigiocati i venti
percorsi del collaudo e le venti partite nel motore audio: tutto passa.

Whisper (`consegne/controllo-2026-11-26.json`, senza suggerirgli il testo; i punti dubbi riascoltati con large-v3,
large-v3-turbo e medium): «tretta che» per «tre tacche» in `CO-002b` e «bruseo» sono di Whisper. Quattro punti
**ascoltati dall’autore** (`consegne/Ascolto dubbi Whisper 2026-11-26/`):

- `CO-001a`, «dà su un silenzio»: va bene;
- `CO-004`: Leonardo dice «segnare un **punto** già visto», il testo dice «un **posto**»;
- `IN-083`: «come se indicasse la strada», manca il «**mi**» del testo («come se mi indicasse»);
- `IN-080`, «e qualcuno che dice»: è la congiunzione, va bene.

**Da rifare `CO-004` e `IN-083`** (l’autore, 26 novembre 2026: «Sì, da rifare»): restano nel gioco finché non
arrivano le nuove, e tornano nel copione di Leonardo. Con le due fuori dal conto sono 184 su 616, il 29,9 % (il 30,4 %
delle parole), l’atto II a 72 su 73 e il corridoio a 13 su 27; il copione ha 432 prese, 86 pagine. L’autore:
«evidenziagli dove ha sbagliato, nel nuovo copione. Che gli sia chiaro»: la copertina avvisa, la pagina 2 ha per ogni
presa un riquadro rosso con «Hai detto» e «Devi dire» e la parola evidenziata (con il collegamento al blocco), e lo
stesso riquadro sta sopra la presa al suo posto, con la parola evidenziata anche nel testo (`DA_RIFARE` ed `ERRORI` in
`copione_pdf.py`; `ERRORI` si ferma se il tratto non è più nel testo). Quando arrivano rifatte: le prese di prima in
`consegne/<data>-sostituite/`, e le due voci si tolgono dalle due tabelle.

**Le voci della nave in mezzo al racconto** (`IN-079`, il coro delle gole). William si ferma due volte, per «…il
campo, tenetelo…» e per «…non tiene più…». Il motore faceva suonare la presa intera e poi le due voci (qui sotto,
«Per le prese che verranno»). Ora quello che dal 24 novembre vale per la voce di servizio vale per tutta la fila
della nave: la presa si divide in tre parti (tagli a 9,50 e 14,84 s, nelle pause di Leonardo; verificati con Whisper
parola per parola: «…il campo» 8,26 | 9,36 «e un’altra…»; «…ascolta.» 13,44 | 15,66 «Poi le voci…»), l’evento
«racconto» porta `dopo_nave` (era `dopo_servizio`) e il motore conta le battute del turno finite, della nave e di
servizio (`VociNave::finite_turno`, `Racconto::soglia_nave`). Non si contano quelle rimaste dal turno di prima né il
giro dell’anello del Piccolo. `IN-084`, con la tuta in mezzo («CHIUSURA RIFIUTATA. CANALE APERTO DA REMOTO.»), ha un
taglio a 37,96 s. In `IN-077` la tuta parla prima, e William aspetta le sue due parti. Prove:
`william_racconta_fra_le_voci_della_nave` in Rust, la tabella in node, la scena giocata dal ponte in `eventi.py`.
L’ascolto reso dal motore, con l’ordine riletto con Whisper: `consegne/Ascolto voci in mezzo a William 2026-11-26/`.

**Ascoltato dall’autore il 26 novembre 2026.** Il coro è «allineata correttamente», ma «forse le voci non william
sono leggermente piu basse di william»; nella voce dei nomi la tuta «va bene». Le voci della nave stavano circa 16 dB
sotto di lui (−29 LUFS contro −13/−15). `LIV_VOCI_NAVE` passa da 0,75 a 3: dopo il compressore della cuffia sono
4 dB in più (−25 LUFS), e vale per tutte le voci della nave nel gioco. La scena rifatta
(`3 - il coro delle gole, voci della nave alzate.mp3`) è **approvata**: «Va bene, salva».

**Centocinquantasei, dal 25 novembre 2026.** La consegna del 25 novembre (`TransferNow-20261125h0HV5Tvc.zip`, 18 file,
48 kHz, 24 bit, mono, nessun campione pieno, nessun silenzio lungo né rilettura, nessuna coda muta): `IN-047`…`IN-068`,
la camera di compensazione e il vestibolo delle gole, con il risuonatore. Le quattro sigle che nella serie non ci
sono (`IN-050`, `IN-051`, `IN-052`, `IN-054`) sono uguali a prese già registrate (`IN-048`, `IN-047`, `IN-049`,
`SM-066`) e suonano quelle. `IN-062` è nel testo nuovo, in prima persona, del 25 novembre. Whisper
(`consegne/controllo-2026-11-25.json`, senza suggerirgli il testo): il testo è quello del copione; «bruseo» è di
Whisper, e in `IN-058` sente «faccia era» per «fa c’era» e non sente la «e» di «e mi restituisce» (detta leggera, o
di Whisper: il senso non cambia). **Ascoltati dall’autore** i quattro punti dubbi (`consegne/Ascolto dubbi
Whisper 2026-11-25/`): «gli audio sono tutti e quattro corretti». L’atto II è a 57 su 73; in tutto 156 su 616, il 25,3 % (il 24,9 % delle parole).
Il copione per Leonardo ha 460 prese, 90 pagine; il rapporto è in `doppiaggio/william/resoconti/`. Rigiocati i venti
percorsi del collaudo (eventi, regressioni con le riprese) e le venti partite nel motore audio: tutto come prima.

**Centotrentotto, dal 21 novembre 2026.** La consegna del 21 novembre (`TransferNow-20261121vVc3UTpu.zip`, 13 file,
48 kHz, 24 bit, mono, nessun campione pieno): `IN-007` e `SM-094` che mancavano (`SM-094` nel testo nuovo, senza la
cifra dell’aria), `IN-013` rifatta e `IN-037`…`IN-046`. In `IN-013` c’è «dalla grana», ma in fondo al file
Leonardo aveva riletto la prima frase: tagliata a 41,0 s, a metà di un silenzio digitale fra «…una parola.» e la
ripetizione (l’originale resta in `Downloads`, la presa del 20 novembre in `consegne/2026-11-20-sostituite/`).
`IN-007` ha 22 s di silenzio digitale in coda: lo strumento lo toglie. Whisper (`consegne/controllo-2026-11-21.json`):
il testo è quello del copione («bruseo», «barco» sono di Whisper). **L’atto I è completo** (99 su 99); l’atto II
39 su 73. In tutto 138 su 604, il 22,8 % (il 20,7 % delle parole); il copione per Leonardo ha 466 prese, il rapporto
è in `doppiaggio/william/resoconti/`.

**Centoventisei, dal 20 novembre 2026.** La consegna del 20 novembre (`TransferNow-20261120SNNCr65K.zip`, 26 file,
48 kHz, 24 bit, mono; picchi fra −9,9 e −2,3 dBFS, nessun campione pieno): `IN-003`…`IN-036`, l’atto II sullo
scafo, il taglio della giuntura, la discesa nel varco, la camera tonda. Fra `IN-001` e `IN-036` manca soltanto
`IN-007` («È agganciato alla cintura. Lo lascio pendere.»); le altre sigle senza file sono uguali a una presa
consegnata. Whisper (`consegne/controllo-2026-11-20.json`): il testo è quello del copione, tranne `IN-013`, dove
Leonardo dice «sul tratto della grana diversa» e il testo dice «dalla»: da sentire per l’autore
(`consegne/Ascolto IN-013 2026-11-20/`). **Ascoltata dall’autore il 20 novembre 2026**: «nel file dice della, ma se deve essere dalla, deve essere dalla». Da rifare: resta nel gioco finché non arriva la nuova, e torna nel copione di Leonardo con la nota (`DA_RIFARE` in `copione_pdf.py`). Il resto è di Whisper («scavo», «150»). Il 20,9 % delle sigle (126 su
604), il 19,2 % delle parole; il copione per Leonardo si rifà con le 478 prese che restano (94 pagine).

**Cento, dal 19 novembre 2026.** La consegna del 19 novembre (`TransferNow-20261119c7HrKROE.zip`, 27 file): `SM-083`…
`SM-112` (la batteria, la cella di riserva, il faro del casco, il kit, la tuta, il boccaporto), `IN-001` e `IN-002`
(le prime due dell’atto II, sullo scafo), `SM-062` che mancava (giusta: «Sto fermo e lo ascolto davvero…») e
`SM-056` rifatta per la firma (va detta «doppia vu, ti»; la copia di prima è in `consegne/2026-11-18-sostituite/`).
Dentro c’erano anche `sm-093.wav` (uguale a `SM-089`, non serve), un file di silenzio della stanza e le cifre
dell’aria lette «sospese», da 0 a 100 a passi di dieci: fuori dal gioco, in `audio/sorgenti/voce/` (vedi sotto).
Controllo con Whisper (`consegne/controllo-2026-11-19.json`): il testo è quello del copione; le differenze sono di
Whisper (le cifre in numeri, «soia» per «soglia», «magnati» per «magneti»). In `SM-056` Whisper non può dire se la
firma è «vu ti» o «doppia vu, ti», e prima di «novantasei anni» c’è un piccolo suono: da sentire per l’autore
(`consegne/Ascolto SM-056 2026-11-19/`). **Ascoltata dall’autore il 19 novembre 2026**: «sm-056 dice doppiavu ti come gli avevo chiesto». Approvata. Fra `SM-083` e `SM-112` non mancano che `SM-094` e `SM-095`, le due frasi
del faro con la cifra dell’aria: Leonardo le ha lasciate, e con ragione (qui sotto).

**La cifra dell’aria non è di William.** Leonardo l’ha fatto notare, e l’autore, 19 novembre 2026: «ci sono le
letture dell’aria nel suo copione, ma è sbagliato. Quelle informazioni sono del computer o della voce
dell’assistente nel gioco». Era già la sua idea del 7 novembre (documento 35, §11, «la tuta che gli dice l’aria»),
e il copione l’aveva lasciata a William per un errore mio. Corretto così, con le frasi approvate dall’autore lo
stesso giorno: nei `.fav` la cifra è una scritta del visore, «ARIA [aria]%» (33 frasi, in `aria.fav`, `echi.fav`,
`traduci.fav`, `ingresso.fav`, `santamaria.fav`, `vita.fav`, `equipaggio.fav`, `ponte.fav`), e le frasi di William
stanno in piedi senza il numero («PROTEZIONE VITALE. ARIA 28%. La tuta non mi lascia ascoltare…»). La legge Kira
(documento 35, §11); il copione l’ha in grigio, l’appendice delle cifre non c’è più. Nessuna presa già consegnata
conteneva la cifra: le sigle e i testi delle cento prese non sono cambiati.

**Il copione, edizione del 19 novembre 2026**: soltanto le prese da registrare. `copione_pdf.py` toglie i pezzi che
hanno già la loro presa nel gioco (`audio/musica-ia/WI/prese.json`) e quelli uguali a loro: 504 prese, 107 blocchi,
97 pagine. Corretta anche la pronuncia della firma, che nel copione era rimasta «vu ti».

**Settantasei**: `SM-001`…`SM-014` (arrivate il 13 e il 15 novembre), `SM-017`…`SM-022`, `SM-026`…`SM-031`
(arrivate il 16 novembre), `SM-032`…`SM-058` (arrivate il 17 novembre) e `SM-059`…`SM-082` tranne `SM-062`
(arrivate il 18 novembre 2026): la plancia, Yusuf alla radio, la cuccetta, la sala macchine, la stiva. Novantadue
pezzi del copione hanno la voce, su 736: il 12,6 % delle sigle (76 su 604) e l’11,6 % delle parole di William;
dell’atto I, la Santa Maria, 76 sigle su 99 e l’82 % delle parole. Nel gioco le prese durano 13:55 (le venticinque
del 18 novembre 4:41).

**Nella serie non manca niente fino a `SM-058`.** I sette numeri che non hanno un file non lo avranno: il copione
li registra una volta sola, e nel gioco suonano la presa uguale (`SM-015` è `SM-013`, `SM-016` è `SM-014`: il faro
di prua con «usa» invece di «accendi»; `SM-023` è `SM-020`, `SM-024` è `SM-021`, `SM-025` è `SM-022`: il
lanciarpioni con «usa» invece di «spara»; `SM-043` è `SM-040`, «Ho trovato una cosa.», e `SM-049` è `SM-047`, «Te
lo porto.», le stesse risposte a Yusuf in due nodi). Dal 18 novembre manca `SM-062` (vedi sotto); dopo `SM-082`
la prima che manca è `SM-083`, la batteria nella stiva.

**Le prime quattordici.** Il controllo del 15 novembre (`doppiaggio/william/consegne/controllo-2026-11-15.json`):
il testo è quello del copione; tre parole da far sentire all’autore (SM-011 «nel rosso», che Whisper sente «del
rosso»; SM-014 «lo faccio correre», sentito «scorrere»; in SM-001 Whisper sente un «ebbe» in più dopo «servirebbe»).
I file sono a 16 bit (il copione chiedeva 24), con i picchi sotto −3 dB.

Il 16 novembre 2026 l’autore ha chiesto se nella cartella `Downloads/DOPPIAGGIO LEO` c’era altro: i sedici file
(sciolti e nei due archivi TransferNow, identici byte per byte) sono tutti nel gioco, tranne `intro2.wav`, una
seconda versione del registro di bordo dell’intro. L’autore: «Archivialo come materiale storico»; sta in
`audio/sorgenti/voce/william-registro-intro-leonardo-presa2-storica-2026-11-15.wav`, fuori dal gioco.

**Le dodici del 16 novembre** (`SM-017`, `018`, `019`, `020`, `021`, `022`, `026`, `027`, `028`, `029`, `030`,
`031`): i comandi di manovra; il lanciarpioni guardato (prima e dopo l’aggancio) e sparato (da lontano, a segno,
a cavi già tesi); la radio guardata (prima e dopo l’aggancio), usata, ascoltata; la scansione lunga, la prima volta
e le altre. I dodici file sciolti e i dodici dell’archivio `TransferNow-20261116TIGWzGyk.zip` sono identici byte
per byte. Giocati dal ponte sulla plancia, i comandi le fanno dire tutte e dodici.

Il controllo (`doppiaggio/william/consegne/controllo-2026-11-16.json`, come quello del 15): 48 kHz, 16 bit (il
copione ne chiede 24), mono; i picchi fra −6,6 e −3,5 dBFS, nessun campione pieno, nessuna presa sopra −3; le parole
fra −26,3 e −18,7 dBFS (lo strumento le porta tutte a −23); il fondo fra −82 e −74,5 dBFS; in testa 1,1–1,3 s, in
coda 0,4–1,4 s. Negli MP3 del gioco i picchi stanno fra −8,4 e −2,0 dBFS (`SM-030` il più alto). Il testo è quello
del copione, e riascoltati dopo il taglio ai due capi gli MP3 hanno tutte le parole. Le cifre che Whisper scrive in
numero («200», «4» per «duecento», «Quattro») non sono differenze. Due parole da far sentire all’autore:

- `SM-018`, «Servono a tenere **ferma** una preda»: Whisper sente «firma» (large-v3, large-v3-turbo e medium);
- `SM-031`, «La **scansione** è sullo schermo», le prime parole della presa: large-v3 e medium sentono «La canzone
  (è) sullo schermo», large-v3-turbo sente «La scansione è sullo schermo».

**`SM-030`, la scansione lunga, ha in mezzo la voce del computer** (è il caso del §3). Nel testo William parla tre
volte, e fra una e l’altra il computer di bordo dice «Lunghezza: trecentoquaranta metri…» e «MATERIALE NON IN
ARCHIVIO.»; in fondo c’è il suggerimento «(Adesso puoi ACCOSTARE.)». Leonardo ha letto le tre parti di William in una
presa sola, senza le parole del computer, con una pausa dove parlerebbe lui: 1,6 s dopo «se la prende comoda», 2,3 s
dopo «si arrende e scrive». Nel gioco la presa suona intera (28,6 s) e poi la voce di servizio dice in fila le sue
tre parti (7,3 s, 1,9 s, 1,4 s): chi ascolta sente William dire «si arrende e scrive», poi il suo commento, e
soltanto alla fine il computer, con la lunghezza e con «MATERIALE NON IN ARCHIVIO.». Nella prima pausa la parte del
computer non ci sta (7,3 s contro 1,6), e dentro una presa non si taglia. Da far sentire all’autore, che decide:
tenerla così, o chiedere a Leonardo le tre parti in tre prese.

**Sistemata il 24 novembre 2026.** L’autore, al punto della situazione: «la questione […] voce William e Computer,
va sistemato». Fatto senza chiedere niente a Leonardo, come per Yusuf il 17 novembre: la presa si divide nelle due
pause che lui stesso ha lasciato dove parla il computer, e il computer parla in mezzo.

- **I file** (`strumenti/audio/voce_william.py`, `TAGLI`): la presa si lavora intera, come le altre, e poi si
  divide a metà di quelle pause (8,41 s e 17,57 s nel file di Leonardo; verificate con Whisper parola per parola:
  «…comoda.» 7,36 | 8,93 «Il calcolo…»; «…scrive.» 16,02 | 18,32 «Una cosa…»). Tre parti, `WI-SM-030-p1.mp3`,
  `-p2`, `-p3` (6,9 s, 7,6 s, 10,7 s), ognuna con i suoi capi e il suo respiro, tutte con il guadagno della presa
  intera: niente è tolto alle parole. Il file intero resta accanto, fuori dal gioco. Lo stesso per **`IN-010`**
  (il multiscanner sullo scafo: «…rinuncia e scrive di nuovo» | «MATERIALE NON IN ARCHIVIO.» | «Poi, a tre passi da
  me…»): un taglio a 9,49 s, due parti. `python strumenti/audio/voce_william.py --pause <sigla>` elenca i silenzi
  di una consegna, per scegliere i tagli; una presa con un’altra voce in mezzo e senza tagli suona intera, e lo
  strumento lo dice (oggi `SM-048`, con Yusuf, approvata così il 17 novembre).
- **Il ponte**: `racconto.json` porta, per una presa divisa, il nome della parte di ogni suo pezzo di testo
  (`file_parti`); il ponte manda le parti, ognuna dove comincia il suo testo, e per ogni presa «poi» anche quante
  parti della voce di servizio stanno prima di lei (`dopo_servizio` nell’evento «racconto»).
- **Il motore audio**: la fila delle voci della nave conta le parti di servizio finite nel turno; finite quelle che
  stanno prima della parte di William, cede a lui (`VociNave::passo_con`, `Racconto::soglia_servizio`). Dopo William
  il computer aspetta la pausa fra le voci (1,4 s, approvata il 7 novembre); dopo il computer William riprende con
  la sua (0,55 s). Senza la voce di William il computer dice le sue parti in fila, come prima. Se a una parte del
  computer manca il file, William non resta muto ad aspettarla; una parte che parlava ancora dal turno di prima
  non si conta.
- **Le prove**: `william_racconta_fra_le_parti_del_computer_di_bordo` (il mondo intero, i quattro casi) e
  `una_presa_fra_due_parti_della_voce_di_servizio_aspetta_la_sua` in Rust; in node la tabella e le risorse; nel
  collaudo (`eventi.py`) la scansione giocata dal ponte.
- **L’ascolto**, reso dal motore con i tempi del gioco e riletto con Whisper (l’ordine è quello del testo):
  `consegne/Ascolto scansione lunga 2026-11-24/` (42 s). **Ascoltato dall’autore lo stesso giorno e approvato:**
  «l’audio è giusto come ordine. Ottimo». Non ancora in una beta.

**Per le prese che verranno** (scritto il 24 novembre; dal 26 le voci della nave hanno già il loro posto, come la
voce di servizio, dal 1° dicembre L.V. e dal 23 l’Anziano: qui sopra. Resta solo Yusuf dentro `SM-048`, approvata intera). Nel copione le prese con un’altra voce in mezzo sono 31 (tre arrivate: `SM-030`,
`SM-048`, `IN-010`). Dove in mezzo c’è la voce di servizio (`IN-084`, `VI-007`, `VI-049`, `EQ-017`, `PO-026a`,
`AR-002`, `AR-006`, `AR-007`, `AR-009`) basta aggiungere i tagli alla tabella quando la presa arriva: a Leonardo
conviene dire di lasciare, come ha fatto, un secondo e mezzo di pausa dove parla l’altra voce. Dove in mezzo ci
sono le voci della nave, l’Anziano o L.V. (`EC-…`, `TR-…`, `PO-038a`, `PO-078`, `PO-079`, `VI-032`, `EQ-023`…)
il motore oggi fa suonare la presa intera e poi l’altra voce: lo stesso lavoro andrà fatto per quelle file, quando
arrivano le prese.

**Le venticinque del 17 novembre** (`SM-032`…`SM-042`, `SM-044`…`SM-048`, `SM-050`…`SM-058`): la manovra
(accostare, la scansione lunga chiesta prima, l’accostata a cinquanta metri); Yusuf alla radio (la descrizione, il
racconto dentro le sue battute, le risposte che William gli dà); la cuccetta (la stanza, la branda, l’armadietto,
l’oblò, il registro di bordo guardato, esaminato e preso, la chiavetta). I venticinque file sciolti e quelli
dell’archivio `TransferNow-20261117Ps9DUvnw.zip` sono gli stessi.

Il controllo (`doppiaggio/william/consegne/controllo-2026-11-17.json`, come i precedenti): 48 kHz, 16 bit, mono; i
picchi fra −9,0 e −3,7 dBFS, nessun campione pieno; le parole fra −29,6 e −22,5 dBFS (`SM-037` e `SM-038`, «Una
pausa», le più basse: lo strumento le porta tutte a −23); il fondo fra −81,6 e −74,5 dBFS; in testa 1,1–1,4 s, in
coda 0,5–1,1 s. Negli MP3 del gioco i picchi stanno fra −8,2 e −1,5 dBFS. Il testo è quello del copione; nel
registro di bordo (`SM-055`, `SM-056`) Leonardo legge anche le scritte fra «» («TSC-1972…», «Settimana sei…»), che
sono sue. Le cifre di Whisper («4», «340», «2105») non sono differenze, e nemmeno «cucetta» e «ferraia» (Whisper
perde le doppie e il «gli»). Da far sentire all’autore:

- `SM-046`, la risposta «E se dentro c’è qualcuno?»: Leonardo dice «E se **c’è dentro** qualcuno?», le due parole
  scambiate (le stesse parole, a schermo resta il testo del gioco);
- `SM-056`, la firma «W. T.» in fondo all’ultima riga del registro: Whisper sente «VT».

**Ascoltate dall’autore il 18 novembre 2026** (`consegne/Ascolto quattro prese di William 2026-11-18/`, un annuncio a
voce prima di ogni presa): `SM-018` «ferma ok»; `SM-031` «ok»; `SM-046` «ok… lo dice interrogativo» (le parole
scambiate restano); `SM-056` **da rifare**: «Dice VT, dovrebbe dire DoppiaV T». Chiesta a Leonardo nel resoconto
tecnico del 18 novembre (`doppiaggio/william/resoconti/`, §2.2), con `SM-062`. Resta aperta `SM-030` (qui sopra).

**Le venticinque del 18 novembre** (`SM-059`…`SM-061`, `SM-063`…`SM-073`, `SM-074a`, `SM-074b`, `SM-075`…`SM-077`,
`SM-078a`, `SM-078b`, `SM-079`…`SM-082`): la sala macchine (la stanza, il reattore guardato, ascoltato e toccato, la
cassetta di ferraglia guardata e aperta nei tre casi, il bengala, l’amplificatore di firma) e la stiva (la stanza,
anche in tuta, i ganci, la rastrelliera, il lettore di ebook, il boccaporto, la tuta, anche indossata, il kit, la
taglierina). Le «a» e le «b» sono due varianti della stessa descrizione: `SM-074a` e `SM-078a` con la spia del
boccaporto verde, a Santa Maria agganciata al relitto, `SM-074b` e `SM-078b` con la spia rossa. I venticinque file
sciolti e quelli dell’archivio `TransferNow-20261118lYf7cf0W.zip` sono gli stessi.

- **`sm-062.wav` è `SM-063`.** Whisper ci sente «Il re del reattore. Sempre quello.», che è il testo di `SM-063` (la
  terza risposta ad «ascolta il reattore», dalla seconda volta in poi); `SM-062`, la prima volta che si ascolta il
  reattore senza sapere del sonaglio («Sto fermo e lo ascolto davvero, per una volta…»), non c’è. Il file è entrato
  come `SM-063` (rinominato in `consegne/`, dove la copia di Leonardo resta com’era in `Downloads`), e `SM-062` resta
  muta: da chiedere a Leonardo.
- **Le parti non venivano riconosciute.** `voce_william.py` confrontava il nome del file in maiuscolo con la sigla del
  copione, e `SM-074A` non è `SM-074a`: le quattro mezze prese restavano fuori. Corretto (il confronto è in maiuscolo
  da tutte e due le parti).
- **Giocate dal ponte** (tre percorsi: prima dell’accostata, dopo, con la chiavetta e il kit aperto), le prese partono
  tutte al loro comando: la variante giusta del boccaporto e della stiva in tuta, `SM-068` alla prima apertura della
  cassetta con la chiavetta e `SM-066` alla seconda, `SM-063` dalla seconda volta che si ascolta il reattore.

Il controllo (`doppiaggio/william/consegne/controllo-2026-11-18.json`, come i precedenti): 48 kHz, 16 bit, mono; i
picchi fra −7,3 e −2,8 dBFS, nessun campione pieno; le parole fra −27,8 e −20,5 dBFS (lo strumento le porta tutte a
−23); il fondo fra −82,1 e −74,1 dBFS; in testa 1,0–1,3 s, in coda 0,5–0,9 s. Il testo è quello del copione, tranne
`SM-062` qui sopra. In `SM-077` Leonardo legge anche il titolo sul lettore («…nello di Ghiaccio»), che sta fra «» ed è
suo. «suonaio» per «sonaglio» (`SM-061`) e «baligetta» per «valigetta» (`SM-081`) sono di Whisper, con le parole
sicure intorno; da sentire, se l’autore vuole.

**Le battute di Yusuf con il racconto in mezzo.** In cinque battute (`apertura` due volte, `credito`, `cosa`,
`qualcuno`) il testo alterna Yusuf e William: «Magazzino Quattro.» — *Una pausa, il tempo di leggere chi chiama.* —
«William. Se è per il credito…». Leonardo ha registrato solo il racconto, come chiede il copione, e la battuta di
Yusuf era un file solo: il gioco faceva dire a Yusuf tutta la battuta e poi a William il suo racconto, e in `cosa`
William finiva su «Poi:» quando Yusuf aveva già parlato.

L’autore, 17 novembre 2026: «Sì, dividile». Fatto così:

- **I file di Yusuf** (`strumenti/audio/voce_yusuf.py`, `PARTI`): la battuta si lavora intera, come prima (rifatta,
  è identica campione per campione ai file di prima), e poi si divide in una parte per frase fra «»: `YU-01a`,
  `YU-01b`… (sedici file al posto di otto, più il messaggio dell’intro). I tagli cadono a metà dei silenzi veri fra
  due frasi (sotto −70 dBFS, 0,15–0,8 s), con 20 ms di dissolvenza; nella fuga (`YU-07`, `YU-08`: anche lì il testo
  ha il racconto in mezzo, «Aspetta.», «Una pausa, e dietro di lui il magazzino.») la statica del canale non tace
  mai, e il taglio cade a metà del tratto senza voce, con 120 ms di dissolvenza. Il conto sottovoce del credito
  («Uno, due… dieci.») stava con la seconda frase; ascoltate le scene, l’autore: «dopo che Leo dice che Yusuf
  conta, la parte dove conta veramente, lo toglierei». Tolto (`TOGLI`): William dice che Yusuf conta, «Arriva a
  dieci.», e subito dopo il «No.». La risata corta di `qualcuno` sta con la frase che la segue. Riascoltate
  con Whisper, le sedici parti hanno ognuna la sua frase, intera.
- **Il ponte** riconosce la battuta intera (`VOCI_YUSUF`) e manda le parti (`PARTI_YUSUF`), ognuna dove sta la sua
  frase. Per ogni presa «poi» manda anche quante voci asciutte (Yusuf, L.V.) vengono prima di lei nel testo
  (`dopo_voci` nell’evento «racconto»).
- **Il motore audio**: la fila della radio conta le battute finite nel turno; finite quelle che stanno prima della
  presa di William, cede a lui (`VociNave::passo_con`, `Racconto::soglia`), e la presa entra con la sua pausa
  (0,55 s). Finita la presa, la frase che continua la battuta entra dopo la stessa pausa. Senza la voce di William
  (o senza la sua presa) le frasi di Yusuf restano attaccate, con il silenzio che hanno nei file: come prima.
  `SM-048` è una presa sola con dentro due pezzi di racconto («Lo sento ridere, corto.» e «Un’altra pausa.»): entra
  dopo la prima frase di Yusuf, intera, e le altre due frasi la seguono.

Una prova del motore (`william_racconta_fra_le_frasi_di_yusuf`) lo controlla; l’ascolto delle sei scene alla radio,
reso dal motore con i tempi del gioco, è in `consegne/Ascolto Yusuf e William 2026-11-17/` (2:04). L’autore,
ascoltato: «Per il resto sono molto soddisfatto»; e «la voce di Yusuf è lievemente più bassa rispetto a quella di
Leo». La radio ha la banda stretta, e allo stesso livello si sente meno: nelle scene rese William stava 4–5 LUFS
sopra Yusuf. Yusuf sale di 3 dB (`LIV_YUSUF`, le parole a circa −18 dBFS come William) e ora sta 1–2 LUFS sotto di
lui; la scatola nera di L.V., che passa dallo stesso lettore, scende di 3 dB nel suo livello proprio e resta
dov’era.

**Le prese corte dentro le frasi lunghe.** Con le prese del 17 novembre il ponte metteva «Una pausa.» (`SM-038`, e
le cinque battute del Ponte uguali a lei) dentro la chiamata della fuga, «Una pausa, e dietro di lui il magazzino.»:
le parole di una presa corta c’erano tutte, in fila, dentro una frase più lunga che non ha ancora la sua presa. Ora
`racconto.json` porta anche le parole dei pezzi senza presa (`muti`, 536): a schermo occupano il loro testo e
restano muti, come nel Viaggiatore, e il pezzo più lungo vince. Rigiocati i diciassette percorsi del collaudo,
nessuna presa che prima si sentiva ha perso la voce.

**Il copione dopo le tre correzioni alla storia (24 novembre 2026; documento 37, §9).** L’autore ha approvato tre correzioni di testo (i segni della fuga, le tre chiavi in qualunque ordine, «Est» nel santuario durante la fuga). Sono entrate dentro le regole che c’erano già, perché le sigle non si spostassero: confrontato sigla per sigla con il copione di prima, nessuna presa ha cambiato numero. Tre prese sono diventate pezzi (`CO-001a`…`c`, `CO-012a`…`d`, `PO-035a`…`c`), cinque hanno il testo nuovo (`CO-015`, `CO-016`, `ME-019`, `ME-056`, `RE-009`), due solo la condizione (`FU-004`, `FU-005`). Nessuna era registrata. **Le prese sono 611** (erano 604); nel gioco ce ne sono 138, il 22,6 %. Il copione in PDF (473 da registrare) e il rapporto del 24 novembre sono rifatti: **a Leonardo vanno mandati questi**, al posto di quelli del 21.

**Il copione dopo le sette frasi piccole (25 novembre 2026; documento 37, §9, in fondo).** L’autore: «tutto il racconto è in prima persona, questo è assoluto, non si torna indietro. Poi sì, applica anche le sette piccole sperando non siano cose già registrate». Nessuna lo era. Anche queste sono entrate dentro le regole che c’erano già, o in fondo al file: confrontato sigla per sigla con il copione del 24, nessuna presa ha cambiato numero. Tre prese sono diventate pezzi (`ME-003a`…`c`, il bassorilievo inciso o no; `EQ-015a`…`c`, la voce del piccolo prima e dopo la risposta vera; `AR-009a` e `b`, la cella dentro e fuori dalla fuga), quattro hanno il testo nuovo, in prima persona (`CO-011`, `IN-062`, `IN-082`, `ME-030`), quattro solo la condizione (`EQ-021`, `EQ-022`, `TR-041`, `TR-042`), due sono nuove in fondo al capitolo e uguali a una che c’è già (`EQ-026` come `IN-078`, `TR-044` come `TR-041`). **Le prese sono 616** (erano 611); nel gioco ce ne sono 138, il 22,4 %. Il copione in PDF (478 da registrare) e il rapporto del 25 novembre sono rifatti: **a Leonardo vanno mandati questi**.
