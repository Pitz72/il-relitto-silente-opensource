# Il copione di William

Il doppiaggio di William, per Leonardo Tomassetti (documento 33, RN-H4; documento 35, V1). Tutte le altre voci
sono già registrate: qui c’è soltanto quello che dice William.

| File | Che cos’è |
|---|---|
| `Il Relitto Silente - Il copione di William.pdf` | il copione per Leonardo: la guida (chi è William, come parla, come si legge il copione, le pronunce, come registrare), i blocchi di contesto con le prese, l’appendice (le voci che non sono sue) e le decisioni |
| `copione.json` | i dati: capitoli, blocchi, prese, pezzi, segmenti (di William e degli altri), le prese uguali; lo scrive lo strumento |
| `contesti.json` | le due righe di contesto e il titolo di ogni blocco, scritte a mano (7 novembre 2026) |

**Le prese, quando arrivano** (dal 16 novembre 2026, documento 41): si copiano in `consegne/` con il nome che hanno
(la sigla: `sm-015.wav`), e poi, dalla radice:

    python strumenti/audio/voce_william.py

Lo strumento le prepara per il gioco (`audio/musica-ia/WI/`), scrive le tabelle per il ponte, la pagina e il motore, e
le mette fra le risorse dell'app; poi si costruisce il gioco. Se i `.fav` cambiano, prima si rifà il copione (qui sotto):
il collaudo (`collaudo/eventi.py`) se ne accorge.

**Se cambia una frase già registrata** (dal 26 dicembre 2026): accanto alle prese sta scritto che cosa dicono
(`audio/musica-ia/WI/parole.json`, una voce per file consegnato). Se il copione ne vuole altre, `voce_william.py` toglie la
presa dal gioco e lo dice; il PDF la rimette fra quelle da registrare, con il testo di prima e quello nuovo; il collaudo non
lascia passare una presa che dice altro da quello che si legge. Una virgola spostata non conta, e se la frase torna com’era
torna anche la presa. Vale anche per le sigle che si spostano: lo strumento dice con che nome copiare il file.

Il registro di bordo dell’intro (`consegne/intro.wav`) non passa da qui: lo prepara `strumenti/intro/voci_spazio.py`,
dalla sua copia in `audio/sorgenti/voce/william-registro-intro-leonardo-2026-11-15.wav`. Leonardo ne aveva mandato
anche una seconda versione (`intro2.wav`): l’autore, 16 novembre 2026, «Archivialo come materiale storico»; sta in
`audio/sorgenti/voce/william-registro-intro-leonardo-presa2-storica-2026-11-15.wav` (impronta
`6912944192a5eed684896f4c20720ecf7b6bf018a655fd7b8b08c97288028939`), fuori dal gioco.

Dal 19 novembre 2026 il PDF ha soltanto le prese ancora da registrare: quelle che hanno già il loro file nel gioco
(e quelle uguali a loro) non si stampano. La cifra dell’aria («ARIA [aria]%») la legge la voce di servizio, non
William: non ci sono più le cifre da registrare (documento 41, §5).

Il copione si rifà così, dalla radice:

    python strumenti/audio/copione_william.py
    python strumenti/audio/copione_pdf.py

`copione_william.py` legge i `.fav` e divide il testo: è di William il racconto, quello che dice ad alta voce (le
opzioni dei dialoghi, non i gesti) e quello che legge fra «» quando nessun’altra voce lo dice; non è suo quello che
dicono l’Anziano, Yusuf, L.V., le voci della nave (anche le varianti brevi), la voce di servizio, il nome davanti
alle voci della nave e la riga del registro di bordo che chiude i finali. Le frasi che cambiano con la partita
diventano pezzi (se i rami sono frasi intere) o frasi intere, una per combinazione (se il ramo sta dentro una
frase). Le prese uguali si registrano una volta sola.

Se il gioco cambia, gli id dei blocchi e delle prese possono spostarsi: `copione_pdf.py` dice quali blocchi non
hanno più il loro contesto. Le sigle delle prese sono anche i nomi dei file che Leonardo consegnerà
(`SM-027.wav`, `FI-002b.wav`; le cifre dell’aria `ARIA-040-c.wav` e `ARIA-040-s.wav`).

La prima versione, del 7 novembre 2026, sul gioco 0.2.5-beta.10: 125 blocchi, 605 prese da registrare (più 130
uguali), circa 16.000 parole, 111 pagine. I punti aperti sono in fondo al PDF.

Rifatto l’11 novembre 2026, dopo la correzione del congedo dell’Anziano (revisione 37, G3): la frase «Non c’è più.
La sua luce è dentro il seme.» la dice anche chi parla all’Anziano nella fuga, ed è la stessa presa. Lo strumento
riconosce ora come una presa sola una frase scritta con e senza le parentesi (così anche «Una pausa.»): 604 prese
da registrare (più 132 uguali), 111 pagine. Le sigle delle prese del Ponte dopo `PO-038` sono salite di uno.

Rifatto il 24 novembre 2026, dopo tre correzioni alla storia approvate dall’autore (revisione 37: M22, M23, M24).
Le varianti nuove stanno dentro le regole che c’erano già, e **nessuna sigla si è spostata**: tre prese sono
diventate pezzi (`CO-001a`…`c`, `CO-012a`…`d`, `PO-035a`…`c`), cinque hanno il testo nuovo (`CO-015`, `CO-016`,
`ME-019`, `ME-056`, `RE-009`). Nessuna era registrata. Le prese sono 611 (più 132 uguali); nel PDF le 473 ancora da
registrare, 92 pagine. È questo il PDF da mandare a Leonardo, con il rapporto del 24 novembre.

Rifatto il 25 novembre 2026, dopo sette frasi piccole approvate dall’autore (revisione 37: L35 in parte, L37), con
la sua regola: tutto il racconto è in prima persona. Anche stavolta **nessuna sigla si è spostata**: tre prese sono
diventate pezzi (`ME-003a`…`c`, `EQ-015a`…`c`, `AR-009a` e `b`), quattro hanno il testo nuovo (`CO-011`, `IN-062`,
`IN-082`, `ME-030`: dicevano «tu», ora dice William), due sono nuove in fondo al loro capitolo e uguali a una che
c’è già (`EQ-026` come `IN-078`, `TR-044` come `TR-041`). Nessuna era registrata. Le prese sono 616 (più 134
uguali); nel PDF le 478 ancora da registrare, 92 pagine. È questo il PDF da mandare a Leonardo, con il rapporto del
25 novembre (138 su 616, il 22,4 %).

Lo stesso giorno sono arrivate diciotto prese nuove (`IN-047`…`IN-068`; documento 41, §5): ora sono 156 su 616, il
25,3 %. Il PDF ha le 460 ancora da registrare, 90 pagine, e il rapporto è quello del 25 novembre rifatto: sono questi
da mandare a Leonardo.

Il 26 novembre sono arrivate trenta prese nuove (`IN-069`…`IN-084`, `CO-001a`…`CO-010b`; documento 41, §5): ora sono
186 su 616. Due sono da rifare (`CO-004`, `IN-083`): senza di loro 184, il 29,9 %. Il PDF ha le 432 ancora da
registrare, 86 pagine, con le due da rifare spiegate a pagina 2 e segnate in rosso al loro posto (`DA_RIFARE` ed
`ERRORI` in `copione_pdf.py`); il rapporto è quello del 26 novembre. Sono questi da mandare a Leonardo.

Il 29 novembre sono arrivate trenta prese nuove (`CO-011`…`CO-018`, `VI-001`…`VI-018`) e `CO-004` e `IN-083`
rifatte, giuste (documento 41, §5): ora sono 216 su 616. Lo stesso giorno l’autore ha cambiato il testo della placca (`VI-010`, `VI-011`,
`VI-012`): le tre prese di prima sono fuori dal gioco e da rifare, quindi sono 213, il 34,6 %. Il PDF ha le 403 ancora
da registrare, con le tre in evidenza (`DA_RIFARE` ed `ERRORI` in `copione_pdf.py`); il rapporto è quello del 29
novembre. Sono questi da mandare a Leonardo.

Il 1° dicembre sono entrate 33 prese (consegna del 30 novembre; documento 41, §5), la placca rifatta compresa: ora sono
246 su 616, il 39,9 %, e non c’è niente da rifare. Il PDF ha le 370 ancora da registrare; il rapporto è quello del 1°
dicembre. Sono questi da mandare a Leonardo.

Il 2 dicembre sono entrate 11 prese (`VI-053`…`VI-063`): 257 su 616. Il 7 dicembre altre 28 (`VI-064`…`VI-096`), e
l’autore ha cambiato la grandezza del seme (`VI-043`, «di una mandorla»): la presa di prima è fuori dal gioco e da
rifare. Anche `VI-064` è da rifare (manca «ci»), ma resta nel gioco. Ora sono 284 su 616; senza `VI-064` 283, il 45,9 %.
Il PDF ha le 333 ancora da registrare; il rapporto è quello del 7 dicembre.

L’8 dicembre l’autore ha messo «Ho rifatto la strada di un altro…» anche nel finale «La prima nota»: `FI-002` è diventata
`FI-002a`, `FI-002b` e `FI-002c`, e `FI-003a` e `FI-003b` sono uguali alle prime due. Nessuna era registrata e i totali non
cambiano (284 su 616, 333 da registrare). Da mandare a Leonardo: il PDF dell’8 dicembre e il rapporto del 7.

Il 9 dicembre sono entrate 11 prese (`TE-001`…`TE-009`, il laboratorio dell’energia, e `VI-043` e `VI-064` rifatte,
giuste; documento 41, §5): ora sono 294 su 616. Tre sono da rifare (`TE-001`, `TE-003`, `TE-004`: Leonardo dice
«schermi» al posto di «schemi»; l’autore, che le ha ascoltate: «schermi tutti e tre»). Restano nel gioco finché non
arrivano quelle nuove; senza di loro sono 291, il 47,2 %. Il PDF ha le 325 ancora da registrare, con le tre in evidenza;
il rapporto è quello del 9 dicembre. Sono questi da mandare a Leonardo.

Il 10, l’11, il 17 e il 18 dicembre sono entrate le prese dell’alloggio, del nido, della ricarica, dei bassorilievi
(340 su 618), poi `ME-012`…`ME-056` e `PO-001`…`PO-035c`: ora sono **415 su 617**. Il 18 dicembre lo strumento è stato
corretto in tre punti, senza spostare nessuna sigla: `PO-037b`, `PO-038b` e `PO-058` erano frasi dell’Anziano (ritirate);
`ME-039`, la frase con il numero delle fasce accese, è diventata tre prese intere (`ME-039a` «una», `ME-039b` «due»,
`ME-039c` «tre»), e i file `FASCE-0`…`FASCE-3` non si registrano più; l’indizio «(Se vuoi passare lo stesso, ripeti.)» non
è più di William.
Da rifare `PO-030` («schermo» al posto di «schema»; resta nel gioco) e `ME-029` (l’autore ha cambiato il testo, «non si
ripara»: la presa di prima è fuori dal gioco). Lo stesso vale per `SM-077`: l’autore ha cambiato il titolo sul lettore di
ebook, «…sione Sconosciuta». Nel gioco sono 413; senza `PO-030` **412, il 66,8 %**. Manca `ME-011`. Il PDF
ha le 205 ancora da registrare; il rapporto è quello del 18 dicembre. L’autore non li rimanda (18 dicembre, nel pomeriggio):
`SM-077` si dice a Leonardo con il copione e il rapporto della prossima consegna.

Il 23 dicembre sono entrate `PO-036`…`PO-080` (il colloquio con l’Anziano), `ME-011` e le quattro rifatte, giuste
(`ME-039a`, `b`, `c` e `PO-030`): 444 prese nel gioco, l’atto IV è completo. L’autore ha ascoltato i punti dubbi: niente da
rifare. Lo stesso giorno il capitolo dei finali è diventato **una presa per ogni frase delle scene** (`FI-R1`…`FI-L14`, 71 frasi
dalla tabella del gioco, con la riga del registro di bordo): le prese in tutto sono 655, e siamo a **444 su 655, il 67,8 %, il
74,0 % delle parole**. Il PDF ha le 211 da registrare, con `ME-029` e `SM-077` nel testo nuovo; il rapporto è quello del 23
dicembre. Sono questi da mandare a Leonardo.

Il 1° gennaio 2027 sono entrate `FU-001`…`FU-037` (la fuga) e `ME-029` e `SM-077`, rifatte con il testo nuovo: **498 su 655, il
76,0 %, l’81,1 % delle parole**. I cinque atti sono completi e da rifare non c’è niente. Restano 157 prese: i finali, la matrice, le
echi, l’aria, quelle di «Dappertutto». L’autore ha ascoltato i punti dubbi: «tutti perfetti».

Lo stesso giorno è entrata nel copione una riga che mancava, `PO-081`: le cinquantotto parole di William intorno all’ultima voce. Le
prese in tutto sono **656**, e siamo a **498, il 75,9 %, l’80,8 % delle parole**; da registrare 158. Poi
`TR-012` è uscita dal copione, perché nessuna partita può farla sentire («Sì, toglila»): le prese tornano 655, e siamo a **498 su 655,
il 76,0 %, l’80,9 % delle parole**. Il PDF ha le 157 da registrare; il rapporto è quello del 1° gennaio 2027. Sono questi da mandare a
Leonardo.
