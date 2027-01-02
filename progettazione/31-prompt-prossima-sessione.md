# Prompt per la prossima sessione (31)

> **NOTA EVIDENTE PER CLAUDE FABLE 5.2 (7 dicembre 2026 — interventi esterni di Antigravity approvati dall’autore, versione `0.2.5-beta.18`, integrati in `main`)**
>
> Prima di riprendere il lavoro sugli altri finali e sulle consegne di Leonardo, tieni presente che l’autore ha approvato e fatto **integrare in `main` (con versione aggiornata a `0.2.5-beta.18`, nessun tag creato, push su `origin/main`)** due blocchi completi di lavoro:
>
> 1. **6 dicembre — Intro in plancia 3D dal vivo + regia delle 5 riprese esterne** (documento 09, §21 e §21.5): modulo WebGL2 `app/src/intro/plancia3d.ts`, esportatore `strumenti/intro/esporta_plancia.py`, mappe in `app/public/intro/plancia/` + `app/public/intro/plancia.webp` coordinata per l’ovale in alto a destra (con il poster), luci PBR dal vivo, profondità di campo da Z-buffer, oblò pulito e regia esterna rifinita (`margine`, `passaggio`, `scala`, `sensori`, `cerca` in `scala.ts` e `Intro.tsx`), tempi e audio invariati.
> 2. **7 dicembre — Rifacimento 3D completo del finale «Vivi», attivato nel gioco** (documento 43, §17; filmato approvato in `consegne/Finale Vivi 3D 2026-12-07/Finale Vivi completo - Airlock 3D, Plancia 3D, Guanto EVA e Carta-Stelle (3m50).mp4`):
>    - **Airlock 3D con una sola tuta + casco + caduta POV 3D**: `strumenti/finali/airlock.py` -> `app/public/finali/vivi/airlock-base.webp` e `airlock-caduta/{000…059}.webp`, con visiera, sgancio, collare opaco che si sfila verso l’alto e caduta 3D sfocata (`disegnaAirlock` in `Finale.tsx`). File Blender dedicato e separato: `C:\Users\Utente\Downloads\TEST 3D\airlock_finale_una_tuta.blend` (originale `airlock_camera_compensazione.blend` intatto).
>    - **Plancia 3D dal vivo nei 5 shot d’interno del finale** (`risveglio`, `oblo`, `plancia`, `radio`, `comandi` in `plancia3d.ts` e `scala.ts`): piano console satinato (via le due strisce neon a soffitto), `radio` reinquadrata su `Console_Mod2` (`CMD KEYPAD // CH-04`, `04-882.5`, impulsi ambra su `LINK ACTV`/`SIG GAIN`), e i 4 monitor sulla paratia destra che partono da vetro spento e si accendono uno dopo l’altro con animazioni CRT dal vivo (`AUX ON / LIFE-S`, oscilloscopio `BIO-MON 01`, giroscopio + barre spettro `SIG-A 24.8 Hz`, `ENG-WARN` con celle di spinta in sequenza).
>    - **Nuovo guanto EVA, seme bioluminescente, sfondo plancia 3D reale e radar vivo**: `strumenti/finali/mano_plancia3d.py` -> `pugno/{000…120}.webp`, `mano-spenta/accesa.webp`, `ripiano-spento/acceso.webp`, file Blender separato `C:\Users\Utente\Downloads\TEST 3D\mano_seme_plancia3d.blend` (originale `cabina_spaziale_poster_fotorealistica.blend` intatto), più `disegnaRadarSuFoto` in `Finale.tsx` che mantiene la spazzata verde sfocata del radar dal vivo anche su `pugno` e `ripiano`.
>    - **Deriva orbitale (`sola`), testo `R2`, voce di William su `V16` e chiusa `carta-stelle` attivata**: in `scala.ts` `sola` scivola lateralmente senza mai sembrare arretrare; in `relitto-silente/finali.fav` approvata la nuova `R2` (*«Mi strappo il casco prima che la pressione sia pareggiata, e l’aria fredda della stiva mi entra nei polmoni tutta insieme. È aria di casa.»*) con `frasi.ts`, `copione.json` (616 sigle invariate, zero spostamenti), `racconto.json`, `contesti.json` e trascrizioni riallineati; `V16` tornata a William (`DEL_COMPUTER` vuoto in `frasi.ts`, `REGISTRI_FP` vuoto e `V16` in `VOCI_FP` in `musica_file.rs`, `audio/musica-ia/REGISTRO.md` e `voci.ts` aggiornati); nuova chiusa `carta-stelle` (`regia.ts`, `registro.ts`, `Finale.tsx`) con metamorfosi da carta a Via Lattea senza aloni e titoli integrati sul cielo, **attivata in `app/src/Relitto.tsx`** (`apertura="stiva"`, `chiusa="carta-stelle"`, `scenaFinita` -> `alMenu("finita")`).
> 3. **Cose lasciate pronte da tenere d’occhio alla ripresa**:
>    - **`ponte.py` fuori dalla cinematica**: in `app/src/motore/ponte.py` (~riga 845) il ripiego testuale usa ancora `SV-45-registro-carico-nessuno` del computer di bordo; decidi con l’autore se allinearlo a William quando Leonardo registrerà il capitolo dei finali (`copione_william.py` oggi segna ancora la riga del registro fuori da `FI-*` per non spostare nessuna delle 616 sigle).
>    - **PDF del copione per Leonardo**: andrà rigenerato una volta sola prima che Leonardo registri i finali (per la nuova `R2` e l’eventuale decisione pendente sulla frase del seme in `vita.fav:158` / `VI-043`).
>    - **Prossimo passo naturale**: provare «Vivi» nell’eseguibile Tauri vero con il suono dalle casse, chiudere l’eventuale domanda residua sulla frase del seme (`vita.fav:158`), e poi passare agli altri cinque finali, uno alla volta, riutilizzando l’impianto 3D già pronto.
>    - **Versione e CI**: `versione.json` e tutti i file di versione sono a **`0.2.5-beta.18`** (via `strumenti/versione.mjs prepara pre`, nessun tag creato); `grafica/LICENZE.md`, `elenco.json` e `Riconoscimenti e licenze.txt` aggiornati; `main` == `origin/main` con prove verdi.

Sostituisce il 28. Scritto il 27 ottobre 2026, nel pomeriggio, quando l’autore ha chiuso la sessione:
«per ora ci fermiamo un momento qui. Poi dalle prossime volte dovremmo riprendere con maggiore ordine».
Aggiornato il 1° gennaio 2027, a sera tardi: **i blocchi 2 e 3 della revisione totale, il suono e le voci, e la storia che non segue lo
stato, sono fatti**. **Si riparte da «Da qui si riparte (1° gennaio 2027, sera)», subito dopo il prompt**: il blocco 4, le
parole nuove, è nel gioco, e la prima cosa è l’ultima sua scelta. Lo stesso giorno, prima, è arrivata la consegna di Leonardo con tutta la fuga: 54 prese, ora 498 su
655, e i cinque atti sono completi (che cosa resta di lei sta in «La consegna del 1° gennaio 2027», subito sotto «Da verificare»). Il
gioco è alla 0.2.5-beta.33, non pubblicata: dal 28 dicembre 2026 il numero sale a ogni modifica (regola dell’autore per tutti i suoi
progetti), senza segnalibro, perché il segnalibro pubblica.
Prima, il 26 dicembre 2026, nella notte: il blocco 1, partite, mouse e testo grande.
Prima, il 23 dicembre 2026: **la consegna di Leonardo del 23 dicembre è nel gioco**, 32 prese (il colloquio con l’Anziano,
`ME-011`, le quattro rifatte): 444 su 617, il 72,0 %, e l’atto IV è completo. William e l’Anziano adesso si alternano, nell’ordine
del testo; l’autore ha ascoltato tutto («ok», punto per punto). Il copione (211 prese, con i finali divisi frase per frase) e il
rapporto del 23 dicembre sono in Download, da mandare a Leonardo. I dettagli sono in «La consegna del 23 dicembre 2026», subito
sotto «Da verificare». Nessuna beta.
Prima, il 18 dicembre 2026, in mattinata: **le due consegne di Leonardo del 17 e del 18 dicembre sono nel gioco**, 75 prese
nuove (`ME-012`…`ME-056`, `PO-001`…`PO-035c`): ora 413 su 617, con il copione e il rapporto rifatti. Le domande aperte per l’autore sono in «Le consegne del 17 e
18 dicembre», subito sotto «Da verificare». Nessuna beta.
Prima, il 13 dicembre 2026, nel tardo pomeriggio, dopo la terza prova, l’ultima delle digressioni: un personaggio in tre dimensioni, con un corpo e animazioni gratuite, nell’ufficio di notte di «Le due e quattordici». L’autore: «Poi ci fermiamo e torneremo al normale sviluppo di Relitto». **Le digressioni sono chiuse: la prossima sessione riprende il Relitto da «Da verificare (10 dicembre 2026)».** Le tre prove sono in «Le digressioni del 13 dicembre», qui sotto, per memoria.
Prima, lo stesso giorno, a mezzogiorno, dopo la seconda digressione: la prova in TEATRO3D era fatta e aspettava le note dell’autore.
Prima, lo stesso giorno, in mattinata, quando l’autore ha chiuso la prima digressione dal progetto (la nave camminabile, un prototipo concettuale, ora in pausa) e ha deciso la seconda: portare due o tre stanze della nave in TEATRO3D.
Prima, il 10 dicembre 2026, a metà mattina, quando l’autore ha chiuso la sessione per aprirne una sui doppiaggi nuovi di Leonardo: **quello che resta da verificare è in «Da verificare (10 dicembre 2026)», qui sotto: da lì si riparte.** Quel giorno, con il suo sì una per una, sei correzioni dei `.fav` e l’immagine dello scafo con la nave nuova; tutte le prove verdi, sul computer e su GitHub. Nessuna beta.
Prima, il 9 dicembre 2026, a notte: **la verifica generale** chiesta dall’autore dopo i sei finali («il gioco, dal punto di vista della costruzione, è completo. Mancano solo i doppiaggi e il sound design. Dammi un riscontro»). La risposta: la costruzione è completa e tutte le prove passano; oltre a voce e suono restano poche cose, elencate in «Dove siamo», la prima voce. Niente cambiato nel gioco. Nessuna beta.
Prima, la sera: **la nave affiancata è nel gioco** (documento 43, §28). L’autore ha chiesto il mio consiglio sulla prova del boccaporto e poi ha detto «Sì, mettila»: nella scena di «Due lettere» sullo scafo la Santa Maria ora sta sopra William, come nel progetto della nave. Gli ho mandato il filmato e i confronti. **Il cavo di sicurezza resta tranciato, come dice il testo**: alla mia domanda ha chiesto «come dovrebbe essere?», e alla risposta ha detto «Sì, lascialo così» (in «Dove siamo», la prima voce). Di questa sessione non resta nessuna domanda aperta. Nessuna beta.
Prima, lo stesso giorno, a mezzogiorno: **la verifica d’insieme dei sei finali** (documento 43, §28), chiesta dall’autore dopo la chiusura della mattina («verifica la corretta integrazione dei sei finali e controlla se l’aspetto estetico può essere migliorato»). Sei su sei nell’eseguibile vero, come installato e con la voce provvisoria; due piccoli difetti corretti (il «Registro dei finali» che non si chiudeva nelle finestre piccole, uno scatto prima che la mano si apra). **Quattro proposte sull’aspetto aspettano il suo sì o il suo no** (in «Dove siamo», con le immagini). Nessuna beta.
Prima, il 9 dicembre 2026, in mattinata, quando l’autore ha chiuso la sessione: «salva tutto, allinea tutto e per ora ci fermiamo qui». **Tutti e sei i finali hanno la loro scena e sono approvati** («Approvo questi tristi finali»; documento 43, §19–27); la consegna di Leonardo del 9 dicembre è nel gioco (294 su 616, tre da rifare per «schermi»), copione e rapporto sono già da lui. Sulla saga (tre storie, in tutte William porta via solo il seme e lo tiene segreto): «Vivi» è la storia vera, gli altri finali sono quello che sarebbe potuto succedere e non hanno conseguenze nei seguiti; le conseguenze delle altre scelte le penserà lui «a suo tempo» (detto «d’accordo» alla mia proposta). Tutto su GitHub, prove verdi, niente di rilasciato. Alla prossima: quello che sceglie lui. Da proporgli: le frasi nuove dei finali nel copione di Leonardo (oggi le dice la voce provvisoria), e una beta con i sei finali quando lo dice lui.
Prima, il 7 dicembre 2026 (chiusura dell’intervento di Antigravity, versione `0.2.5-beta.18`): **il rifacimento 3D completo del finale «Vivi»** (airlock 3D con una tuta, casco e caduta POV, plancia 3D dal vivo con poster, console satinata, radio `CH-04`, 4 monitor di destra animati in sequenza, nuovo guanto EVA, seme bioluminescente con radar vivo, deriva orbitale di `sola`, nuova frase `R2`, voce di William su `V16` e chiusa `carta-stelle` con titoli sul cielo) **è approvato dall’autore, attivato in `Relitto.tsx` e integrato in `main`** (`0.2.5-beta.18`, nessun tag creato, `origin/main` allineato e prove verdi; vedi nota in cima e documento 43, §17).
Prima, il 6 dicembre 2026, sera (intervento di Antigravity): **la plancia 3D dal vivo con il poster nell’intro (e nell’ovale in alto a destra) e la rifinitura della regia delle cinque riprese esterne della nave sono approvate dall’autore e integrate in `main`** (documento 09, §21 e §21.5).
Prima, il 6 dicembre 2026, mattina: **le sue note sul filmato nuovo di «Vivi»** (documento 43, §16), solo annotate perché la quota della settimana è finita. Alla prossima, in quest’ordine: (1) la breve sequenza della pagina di carta che diventa lo spazio, da fargli vedere da sola; (2) la riga del registro torna a William (omaggio a Star Trek: la mia correzione del §14 era sbagliata); (3) una frase nuova al posto di «sa dell’olio di sempre», passata con humanizer e gli antipattern, da proporgli; (4) la nave sola prima del pugno non deve sembrare andare all’indietro.
Prima, il 6 dicembre 2026: **la nuova versione di «Vivi» costruita e filmata** (documento 43, §15), perché l’autore vuole vederla prima di rispondere: la stiva fuori fuoco al posto del nero dell’apertura, e la chiusa sulle stelle con la riga del registro scritta sul cielo e i titoli di coda sulle stesse stelle. Tutte e due dietro un’opzione, spente di base. Alla prossima: le sue tre risposte (in «Dove siamo», la prima voce); con i suoi sì le opzioni diventano la regola e la chiusa entra nella partita; poi gli altri cinque finali, uno alla volta.
Prima, il 5 dicembre 2026, a notte fonda: **le sue quattro note sul filmato di «Vivi»** (documento 43, §14). Le due sul testo sono fatte; le due sull’immagine (il nero dell’apertura, la chiusa sulle stelle) aspettano il suo sì, con un bozzetto consegnato. Alla prossima: le sue risposte (documento 43, §9), poi il filmato rifatto; poi gli altri cinque finali, uno alla volta.
Prima, la stessa notte: **la scena del finale «Vivi» costruita per intero**, con la voce provvisoria, dentro la partita, e il suo filmato consegnato (documento 43, §13).
Prima, lo stesso giorno: lo storyboard delle scene dei finali (documento 43) con le sue risposte e l’anteprima della luce.
Prima, il 2 dicembre 2026: undici prese nuove di Leonardo (VI-053…063, la serra e il vivaio) verificate, ascoltate dall’autore nei tre punti dubbi («gli audio sono corretti»), integrate; 257 prese su 616 (41,7 %), 359 da registrare, niente da rifare. Copione e rapporto del 2 dicembre in Download; copia di sicurezza in F:\Backup. Nessuna beta.
Aggiornato l’ultima volta il 26 novembre 2026, a notte: trenta prese di Leonardo, le voci della nave alzate, l’avviso di GitHub studiato; chiusura su sua richiesta («quando le prove sono finite per ora allinea e salva tutto e poi nelle prossime sessioni ci occuperemo di eventuali problemi residui. Per ora, da me è tutto»). Tutto su GitHub, prove verdi, niente di rilasciato. Alla prossima: i **problemi residui** (in «Dove siamo», la prima voce).
Prima, il 25 novembre 2026, in mattinata (con Opus 5.5: Fable l’ha lasciato lui, per la quota): le sue cinque risposte fatte, il nuovo logo di Runtime Multimedia, la cartella del gioco vecchio fuori dal ramo principale, e **la beta 17 pubblicata** su suo ordine (in «Dove siamo», le prime voci). Alla prossima: le sue note sulle beta 16 e 17, poi quello che sceglie dal resoconto che gli ho dato (la sessione dei brani e dei suoni, le quattro frasi della storia, la revisione estetica…).
Prima, lo stesso giorno, più tardi: le sue cinque risposte e quello che ne è seguito; la sessione sospesa a metà su sua richiesta, per passare a un altro modello.
Prima, lo stesso giorno: sette frasi piccole della storia applicate con il suo sì, la prima persona dappertutto («questo è assoluto, non si torna indietro»), e **la beta 16 pubblicata** su suo ordine. Alla prossima: le sue note sulla beta 16, le sue cinque risposte (in «Dove siamo»), le quattro frasi ancora da studiare.
Prima, il 24 novembre 2026: il punto della situazione, la scansione lunga con il computer di bordo in mezzo a William, e la revisione 37 (le medie e le lievi che non toccano la storia). Le tre medie della storia (M22, M23, M24) sono applicate con il suo sì.
Prima, il 16 novembre 2026, nel pomeriggio: la revisione della cinematica e le sue correzioni (documento 09, §19–20), dodici prese nuove di Leonardo, la beta 15 pubblicata.
Prima, lo stesso giorno, di giorno: le note dell’autore sulla beta 13 (documento 09, §18:
il cartello fermo all’avvio, il logo nero, la «cupola nera» sul muso, il passaggio, i due dettagli, il quadro largo
che si allarga fino al titolo, Elio voce TTS di Google; la voce di William più alta, documento 41) e la beta 14,
pubblicata su suo ordine («non rifare il filmato, rilascia direttamente la beta così la vedo direttamente nel
gioco»). Alla prossima: le sue note sulla beta 14.
Prima, il 16 novembre 2026, a notte: la voce di William nel gioco, come nel Viaggiatore
(documento 41), e la beta 13, pubblicata su suo ordine («quando hai finito, committa, pusha […] e rilascia nuova
versione senza ulteriori autorizzazioni. Buonanotte»).
Prima, il 15 novembre 2026, a notte: William e Yusuf nella cinematica d’apertura, e i
titoli di testa con la tipografia del poster (documento 09, §17); fatto, da fargli vedere nel filmato.
Prima, il 14 novembre 2026, nella notte, dopo il modello della Santa Maria in Blender (la
forma, una prima superficie e, dopo le sue note, i pezzi nuovi e gli anni: documento 40) e dopo la nave vera
dentro l’intro, con i reattori che si spengono e il loro suono; approvata dai fogli, da vedere nel gioco.
Poi, lo stesso giorno, il filmato intero dell’intro che ha chiesto per prendere appunti.
Poi ancora, le sue «scelte definitive» sulla cinematica d’apertura (documento 09, §16): fatte, da fargli vedere.
Prima, il 13 novembre 2026, in mattinata, dopo le prime prese di Leonardo e il primo passo
sull’estetica della cinematica (il cielo), con la Santa Maria ferma in attesa di un modello in Blender.
Prima, il 12 novembre 2026, nella notte, quando l’autore ha chiuso la sessione dopo aver
ascoltato «Havela», l’inno degli alieni (documento 32, §3.11): «Domani ti dico cosa ne faremo. Per oggi ci
fermiamo qui». Prima, l’11 novembre, a notte, dopo i quattro momenti con un’animazione loro
(documento 30, §9) guardati nell’eseguibile. Prima, lo stesso giorno, dopo la revisione globale (documento 37).
Prima, il 7 novembre, nel pomeriggio, quando l’autore ha chiuso la sessione dopo aver
mandato le quattro righe del computer di bordo: «Ok per ora ci fermiamo». Prima, il 6 novembre, dopo le otto frasi
fatte del blocco G (i blocchi dalla A alla G sono scritti, con la taratura dell’aria, F1).
Prima, il 3 novembre, a notte, l’autore aveva chiuso la sessione dopo la lettura integrale e la valutazione:
«Dalla prossima sessione fare punto per tutto i tanti piccoli dettagli rilevati con
una discussione e delle decisioni. Interverremo fortemente su tutto quello che allontana questo gioco da
un’opera matura vera e non solo “sopra la media”. […] Per ora è tutto. Buonanotte».

Questo documento è **il punto di partenza unico**: dove siamo e che cosa viene dopo, in ordine. A fine
sessione si aggiorna qui, e non con note aggiunte in fondo ad altri documenti.

## Il prompt

Riprendiamo «Il Relitto Silente». Carica la memoria del progetto, poi leggi questo documento da qui fino a «Le regole fisse
dell’autore» compresa, e il documento 44 (`progettazione/44-revisione-totale.md`). Gli altri si aprono quando il lavoro li
tocca (l’elenco è in fondo). Comincia da «Da qui si riparte», qui sotto, e comincia davvero da lì: niente riepiloghi di quello
che è già fatto, niente misure da rifare. Le digressioni del 13 dicembre sono chiuse, e non si riprendono se non lo chiede lui.

## Da qui si riparte (1° gennaio 2027, sera)

**A che punto è.** La revisione totale (documento 44) ha sette blocchi. Sono fatti i primi tre: le partite, il mouse e il testo grande;
il suono e le voci; **la storia che non segue lo stato**. Con il quarto, le parole nuove, 83 problemi chiusi su 103: ne restano 20, nessuno grave. Nessuna beta.

**Il blocco 3, in breve.** La sua decisione: «Sì, settantacinque» (l’avviso della tuta per chi ha il risuonatore in mano). Nessuna
parola nuova, nessuna presa da rifare, nessuna sigla spostata: a Leonardo resta da registrare quello di prima, parola per parola. Le
regole nuove stanno in fondo ai `.fav`, sotto «Quello che segue lo stato». Due prove nuove: `collaudo/esplora.py` (tutti i pulsanti) e
`collaudo/stato.py` (una per ogni correzione). Le quattro immagini cambiate dell’ovale sono in `consegne/L'ovale 2027-01-01/`.
Sentito che cosa cambiava, ha detto «va bene»: è su GitHub dalla stessa sera. In più, la Stele letta dopo il Nucleo ha ritrovato la sua voce registrata, che lì restava muta.

**Tre cose da sapere, scrivendo regole nuove.** Una frase uguale a una già registrata va messa in un capitolo che viene dopo il suo
(l’ordine è `CAPITOLI` in `copione_william.py`), se no le ruba la sigla. Una regola senza cosa («Invece di sintonizza: …») vince sempre
la prima del file: la condizione va messa anche su quella. E una presa che serve solo a metà si divide nelle sue pause, tagliando il
wav in `doppiaggio/william/consegne/` (come `te-001a`, `b`, `c`).

### Il blocco 4, le parole nuove: nel gioco, con una scelta ancora da fare

La lettura dei quattordici problemi è andata in chat il 1° gennaio, a sera, dopo averli rigiocati tutti: non si rilegge da capo.

**Deciso e fatto.** «Sì, la promessa resta»: «Non più.», detto all’Anziano, non cancella più la promessa a Yusuf (MFI-8 e il terzo caso
di M12-3; 0.2.5-beta.24, nessuna parola nuova).

«Sì, tutte»: le cinque righe che Leonardo deve ancora registrare (AR-009b, EC-025, TR-008, TR-013, TR-028), e due che si dividono in due
con le stesse parole (AR-002, AR-007; 0.2.5-beta.25). «Sì, tutte e nove»: le righe della fuga (da FU-039 a FU-048) e
l’indizio che accende «Strappa» (0.2.5-beta.26). «Sì, tutte»: «Taglia» e «Usa con…», sette prese, e tre ritocchi
ai pulsanti (2 gennaio, 0.2.5-beta.27). «Sì, tutte»: le voci e il freno davanti alla
Grande Porta, otto prese (2 gennaio, 0.2.5-beta.28). «Sì, tutte»: i nomi sul banco, lo scanner sulle cose che contano, il cilindro preso
dalla mano del Navarca e «Incidi» sulla Santa Maria, nove prese (2 gennaio, 0.2.5-beta.29).

«Sì, tutte», due volte: l’ultimo gruppo, in due letture, entrato insieme (2 gennaio, 0.2.5-beta.30): fra le teche, l’archivio, le tacche, la giuntura,
l’altare, il cilindro letto per primo, i globi, il diario, e le frasi che si accorciano dove non sono più vere. Diciassette prese nuove, venti
tagliate nelle pause di Leonardo, e per Kira `SV-148`, tagliata da `SV-06`. Una partita salvata prima, con il groviglio che l’aveva portato di là dal
vivaio, si riapre dov’era (`_come_prima` in `ponte.py`): provato con 1.700 salvataggi fatti con la beta 17 e con la 29.

**Il blocco 4 è nel gioco: gli resta una scelta sua, l’ultima** (punto 7, qui sotto): il Sintonizzatore davanti all’Anziano (MFI-10). Quella sulla voce
dei nomi è fatta: «Sì, deve posarlo» (M12-16, 0.2.5-beta.33). I tredici tagli li ha ascoltati il 2 gennaio: vanno bene tutti. Uno,
lo scafo nero, l’ha fatto riscrivere («in un modo che», che suona scritto da una macchina): la frase nuova è nel gioco con il suo sì (0.2.5-beta.32), e
Leonardo rifà `IN-003`; `IN-091`, che ne è l’inizio, si taglia da quella con `taglia-le-prese.py`. **Si riparte dalla sua risposta sul Sintonizzatore davanti all’Anziano.**
(`node strumenti/programma/prova.mjs`, e dopo il programma normale rifatto), e si passa al blocco 5.
Le proposte, con quello che lui dice di ognuna, stanno in `consegne/Parole nuove (blocco 4)/proposte.md`, che non va su
GitHub; lì ci sono anche gli script che le mettono al loro posto e che le provano su una copia.

**Alla voce di servizio non manca più niente.** L’autore ha generato le ultime tre frasi il 2 gennaio 2027 («Strappa il groviglio.» e i due
«…ripeti.»): sono `SV-147`, `SV-149` e `SV-150`. Se ne nascono altre, le vuole **sul Desktop, in «Frasi di Kira.txt»: solo le frasi, una per
riga, ognuna chiusa dal punto, niente commenti**. Lì ci sono ancora le tre già fatte: il file si riscrive con le sole frasi nuove, quando nascono.

**I documenti di Leonardo si rifanno alla sua prossima spedizione, non prima.** L’autore, 1° gennaio 2027: il copione e il rapporto glieli
ha già dati, e fino al prossimo pacco non è sicuro di riuscire a sentirlo. Quindi niente PDF nuovi e niente messaggi finché il pacco
non arriva; allora si rifanno con dentro tutto: le cinque righe, se sono cambiate, e le frasi nuove. Se intanto le registra com’erano,
non è un errore suo: si rifanno soltanto quelle.
Prima dei PDF vanno scritti in `contesti.json` i contesti di otto blocchi nati con il blocco 4: IN-16, VI-17, VI-18, VI-19, EQ-06, ME-09, FU-07, EC-08
(senza, il copione esce lo stesso, ma Leonardo non sa dove si trova).

**Quante frasi.** Tutte le proposte della revisione sono un’ottantina di frasi brevi. Se ne propongono circa quaranta, quelle che si
incontrano giocando, tre o quattro per volta; ognuna la registra poi Leonardo.

### L’ordine del lavoro

1. **Fatte**, le cinque righe che Leonardo deve ancora registrare: AR-009b (MVT-19), EC-025 (MEM-14), TR-008
   (MEM-16), TR-013 (MEM-11), TR-028 (MEM-7). Le altre 152 non cambiano parole in nessun problema ancora aperto.
2. **Fatta**, la fuga (nove): le venature toccate ed esaminate, le gole crollate, lo scafo che trema (M12-10); il nodo, il vivaio anche
   in breve, la gola illuminata in breve, il groviglio (MVT-8). E l’indizio che accende «Strappa», senza prese (MVT-12, MVT-16).
3. **Fatti**, «Taglia» (tre): il groviglio, il nodo, e una risposta per tutto il resto (MVT-2, M12-7); il terminale e il risuonatore con le
   frasi che ci sono (MEM-6, AZI-6). **«Usa con…»** (quattro): una risposta per tutto il resto (AZI-7), la taglierina sulle porte
   (M12-8), il rigeneratore sull’uomo della serra (MVT-20), la tuta al terminale (MEM-17).
4. **Fatte**, le voci (sei): il risuonatore, le venature, le registrazioni, il Navarca (M12-5, MEM-5, AZI-5). **Il finale segreto** (due):
   un avviso, una volta sola, prima di dare alla porta la Stele o il Nucleo non letti (MEM-2).
5. **Fatti**, i nomi sul banco (MVT-7) e lo scanner sulle cose che contano: il seme, il seme scuro, la punta, il germinatoio, il
   Navarca (MVT-3, MEM-22); e «Incidi» sulla Santa Maria (M12-14).
6. **Fatte**, le altre, in due letture (sopra): le tacche (M12-6), la giuntura (M12-9), il ritorno dal vivaio (MVT-6), le teche al buio (MVT-10), i ricordi in
   anticipo (MEM-7, MVT-9, MEM-19: dove si può, tagliando la presa), «Prima di me» (GIO-15). Poi quello che resta del blocco 3: il
   pilastro e il terminale salutati (MEM-10), il groviglio con il bengala (MVT-14), la tuta (ESP-5), tre righe che non vanno d’accordo
   (M12-17), il brusio da una sala dove l’arnese non c’è più (ESP-7).
7. Due scelte sue. **Fatta** la voce dei nomi con il risuonatore in mano (M12-16: il coro la copre). Resta il Sintonizzatore davanti all’Anziano
   (MFI-10), chiesta il 2 gennaio con il mio consiglio: con l’arnese in mano trova il coro, e lì lo si può posare e sentire il canto; con poca aria
   resta com’è. Provato su una copia, con frasi già registrate (`10-il-canto-e-il-coro.py`, in `consegne/Parole nuove (blocco 4)/`).

Ogni frase: passata con la skill della prosa italiana e con gli antipattern, in prima persona, letta in chat con quella di oggi
accanto; nel gioco solo dopo il sì. Le regole vanno in fondo ai `.fav`; poi il copione, confrontato sigla per sigla (i PDF alla
prossima spedizione di Leonardo), tutte le prove, CHANGELOG, documento 44, la lettura, e il push dopo il suo sì.

### Gli strumenti, pronti

- **Un problema per intero**, con causa, prova, correzione provata e rischio:
  `python "consegne/Revisione totale 2026-12-25/strumenti/problema.py" MVT-12,MVT-16`
- **Le prove**: `node collaudo/tutte.mjs` (ventidue, quattro minuti), `npm --prefix app run build` e `node collaudo/pagina.mjs`
  (diciassette, cinque minuti), `cargo test --release --lib` in `app/src-tauri`, `python strumenti/audio/traccia.py --tutti` e
  `cargo run --release --example prova_partite -- ../../collaudo/tracce` (venti partite, anche con le voci vere, un minuto),
  `node strumenti/programma/prova.mjs` (il programma vero, di nascosto). Come su GitHub: `RELITTO_SENZA_SCHEDA=1 RELITTO_RIDOTTO=1
  RELITTO_PAZIENZA=4 RELITTO_INSIEME=2` davanti a `pagina.mjs`.
  Se la storia è cambiata, prima `node collaudo/menu.mjs` e poi il build: l’impronta dei sei finali (`collaudo/finali-menu.json`) entra nella pagina
  quando la si costruisce, e con quella vecchia cadono le tre prove dei finali.
- **I tre problemi riservati**, che non stanno in questo archivio pubblico, sono in `consegne/Revisione totale 2026-12-25/` e nella
  memoria.

## Le regole fisse dell’autore

- **I pezzi dello schermo si chiamano per quello che si vede**, mai con i nomi del codice (11 novembre: «mi dici
  lente ma io non la vedo la lente»): «l’ovale in alto a destra», non «la lente».
- **È ipovedente.** Faccio io ogni passo, dall’inizio alla fine: niente passi manuali, niente comandi da
  scrivere a mano, niente pagine di impostazioni da navigare. Per chiavi, password e token preparo uno
  script e gli lascio un solo comando, poi verifico io. Risposte brevi. Le decisioni una per volta, con
  la mia raccomandazione.
- **Dopo ogni commit si fa push** su `origin main`, senza forzare; `git status -sb` deve dire
  `main...origin/main`. Un commit per lavoro, con la voce nel CHANGELOG; la riga «Per chi gioca» la
  scrivo io, senza la sua approvazione (solo il **grassetto** compare nella finestra delle novità).
- **Gli effetti non si tolgono** (27 ottobre): se costano, si alleggeriscono e si mettono fra le scelte
  della scheda «Grafica» delle Opzioni, tutti accesi di base.
- **Le misure** si fanno senza la lente di Windows: quando gioca la toglie.
- **Prima di aprire l’eseguibile** lo avviso: il gioco gli si apre sullo schermo e gioca da solo. Meglio: di nascosto, con
  `strumenti/programma/prova.mjs`, che non gli compare e non suona (26 dicembre 2026).
- **I `.fav` sono congelati**: toccarli è una sua decisione (il 27 ottobre l’aria fra 0 e 100; il 29 tutto il testo
  in prima persona). **William racconta in prima persona**, e dal 25 novembre è una regola senza eccezioni («tutto
  il racconto è in prima persona, questo è assoluto, non si torna indietro»): nemmeno il «tu» impersonale; lo
  tiene `app/prove/prima-persona.test.ts`. Ogni indizio per chi gioca va fra parentesi
  («Lo scanner saprebbe leggerla. (ANALIZZALA.)»), e le voci degli altri, le scelte e i messaggi del motore
  restano come sono. Una frase cambiata va cercata anche in `app/src/motore/ponte.py` (`SEGNI_A_SORTE`) e nelle
  righe `# atteso` di `collaudo/`. **Una variante nuova entra dentro una regola che c’è già, o in fondo al file**:
  il copione di William numera le prese nell’ordine delle regole, e una regola nuova a metà sposterebbe le sigle
  che Leonardo ha già (dopo, confrontare il copione nuovo con quello di prima, sigla per sigla).
  La copia del motore in `motore/` non si corregge mai a mano: si rifà da un tag di Favella1.
- **Il nome del motore è «Favella1».** La musica è fantascienza, mai giallo. Il gioco è da scrivania:
  niente impaginazioni da telefono, nessun testo sotto i 12 px.
- **Quando entra una presa nuova** (una consegna di Leonardo, una voce generata, un brano) si rifà la copia sul disco di
  backup: `audio/sorgenti/`, `doppiaggio/william/consegne/` e gli originali della musica, in una cartella con la data
  (revisione 37, M19; l’ultima è del 24 novembre 2026).
- **Le sue parole sul lavoro** (24 novembre 2026): sull’interfaccia non ha chiesto di cambiare niente, ha chiesto «una
  revisione estetica per individuare in cosa, tra animazioni, look e quant’altro, potesse essere migliorato»: si
  individua e gli si propone, non si fa. Il finale «è un tema che dovremo affrontare seriamente ma non ora». Gli effetti
  e i suoni d’ambiente «li possiamo rifare da zero con 11labs e il connettore». I media da regalare «non sono urgenti».
- Le prove su GitHub (`prove.yml`) devono restare verdi. A fine sessione guardo l’esito dell’ultimo flusso
  (`gh run list`): non si chiude con le prove rosse (revisione 37, M20: dal 7 all’11 novembre lo erano, e
  nessuno lo sapeva).
- **Il bilanciamento si misura su molte partite verosimili**, mai su una sola (5 novembre: «la combinazione che rende
  più verosimile il fatto che ce la possano fare»; e «se così vincono sempre tutti, dove sta la sfida?»):
  `collaudo/verosimili.py`, con la fuga giocata da principianti veri.

## Le digressioni del 13 dicembre 2026: chiuse, per memoria

**La terza prova, il personaggio 3D.** Dopo la mia risposta sui programmi per avventure a scorrimento laterale in Unity
e Unreal, l’autore ha scritto: «Sì, prova, ma in una stanza sola. Magari la stanza originale dell’ufficio di notte. Usa
un modello 3d gratuito e animazioni gratuite. Poi ci fermiamo e torneremo al normale sviluppo di Relitto. Ma dopo
questa prova segna in teatro3d di tenere in considerazione questa evoluzione.» La prova sta in
`C:\Users\Utente\Downloads\TEST 3D\teatro3d_attore_3d` (non è un deposito git) e si apre con `AVVIA_PROVA.bat`:
una copia di «Le due e quattordici» con un uomo in tre dimensioni al posto della figura piatta. Il corpo e gli occhi
vengono da MakeHuman, le animazioni dalla raccolta gratuita di Quaternius, tutto con licenza CC0; anche i vestiti, i
capelli e la pelle sono di MakeHuman (la prima versione, coi vestiti cuciti sul corpo mentre il loro pacchetto scendeva
piano, resta accanto, con la sua galleria e il suo filmato). Il personaggio va fino agli oggetti
e li tocca con la mano, si siede alla scrivania, si inginocchia, apre la porta sul temporale e la richiude. Il filmato
(`filmato\Notte in ufficio - prova attore 3D.mp4`, 65 secondi) e la pagina degli scatti (`galleria.html`, col confronto
con la figura piatta) sono già da lui; il resto è nel `LEGGIMI.md` della prova. La nota chiesta per TEATRO3D sta in
`TEATRO3D\IDEE.md`, con una riga nel README: alla sua richiesta è committata e su GitHub (e4650bf).
Il motore e il gioco vero non sono stati toccati.

**La seconda prova, le stanze della nave in TEATRO3D.** Le sue note, se vorrà darle, restano da prendere.


Le parole dell’autore, il 13 dicembre 2026: «portare due o tre set, location, in teatro3d con omino che si muove in
queste location e fa azioni che puoi inventarti, tanto sono puramente sperimentali. Le location sono ovviamente 3d e
vanno ripensate in 2.5d perché chiaramente è un gioco a scorrimento laterale, ma va fatto in modo credibile e di
qualità», lavorando «sempre in una cartella specifica» dentro `TEST 3D`.

**Fatto.** La prova sta in `C:\Users\Utente\Downloads\TEST 3D\santa_maria_teatro3d` (non è un deposito git; la copia di
sicurezza, chiesta dall’autore, è in `F:\Backup\01-VIDEOGIOCHI\Il Relitto Silente\2026-12-13_teatro3d-prova-25d`) e si apre
con `AVVIA_PROVA.bat`. Tre stanze della Santa Maria diventate luoghi di TEATRO3D, con la luce calcolata da Cycles: la
cuccetta di William e la plancia, viste dalla porta come nei loro render, e il corridoio, visto di lato, che scorre.
William (per ora l’uomo col berretto dell’archivio di TEATRO) cammina, si siede sulla branda e alla poltrona, preme il
pannello dell’aria, accende il radar della plancia. Il motore TEATRO3D non è stato toccato: è installato nella prova
con il suo strumento. Tutto è scritto nel `LEGGIMI.md` della prova: le scelte da confermare, i comandi per rifare,
che cosa non è stato verificato, che cosa ha insegnato la prova. Per vederla senza giocarla: il filmato di un minuto
(`filmato\La Santa Maria in TEATRO3D - prova 2.5D.mp4`) e la pagina degli scatti (`galleria.html`).

**Le stanze convertite in Blender.** Su sua indicazione, lo stesso giorno («se può essere utile ovviamente riconvertire
quei progetti in Blender»): le tre stanze vengono dai suoi file in `TEST 3D`, intatti, e le versioni ripensate per lo
scorrimento laterale stanno anche come file Blender veri, in `blender\scene_25d\`, uno per stanza: la camera attiva è
quella del gioco, la parete verso la camera resta solo per la luce, una sagoma di 1,78 m dà la scala, e nel corridoio
la camera scorre lungo la timeline.

**Le scelte da confermare**, nessuna ancora vista dall’autore: l’omino; le tre inquadrature; la poltrona della plancia
girata di profilo (le figure di TEATRO esistono solo di profilo); il corridoio specchiato, perché la porta della
cuccetta stia a babordo come vuole il canone; la cuccetta con una branda sola e il suo oblò piccolo (documento 39, N6);
nella plancia l’oblò con le stelle, la linea ambra del reattore e il radar; niente bip.

**La sua domanda su Unity**, lo stesso giorno. TEATRO3D non si importa in Unity: andrebbe riscritto. La fascia alta di
Unity (HDRP) ha più strumenti di Godot per il fotorealismo dal vivo, ma dal 2026 Unity l’ha messa in manutenzione.
Per un gioco a scorrimento laterale con la luce cotta il motore conta poco: la luce è quella di Cycles. Il mio
consiglio: restare su Godot.

**Le regole di quella casa**, per chi riprende: in TEATRO3D e nei suoi giochi vale il patto di quel progetto
(`TEATRO3D\PATTO.md`): non si fa niente che l’autore non abbia chiesto, commit e push solo quando li chiede lui, il
motore non si tocca per un luogo o un’azione. Le prove di Godot si fanno fuori dallo schermo (`-- --prova <cartella>`).

**La prima digressione, per memoria** (13 dicembre 2026): la nave percorribile in prima persona, in Godot, costruita
dall’agente di Google e in parte rifatta quel giorno (la plancia col manifesto e la luce di Cycles, il menu della
qualità, l’elenco delle stanze). L’autore l’ha chiusa così: «Ci fermiamo qui per ora. […] Per ora mi serviva come
prototipo concettuale». Non ha dato un giudizio sul campione. Non si riprende se non lo chiede lui.

## Da verificare (10 dicembre 2026)

L’autore, il 10 dicembre a metà mattina, alla domanda se andare avanti con le prove dei pezzi mai giocati: «No, documenta in
un file le cose ancora da verificare e fermati qui. Devo aprire nuova sessione per i nuovi doppiaggi di Leo. Poi
riprenderemo il cammino».

**Fatto quel giorno**, ogni cosa con il suo sì (i dettagli in «Dove siamo», qui sotto, e nel CHANGELOG, «Non rilasciato»):
la teca con il seme in mano (`VI-036`), il seme nella teca chiusa (`VI-044`), la tuta, la voce dei nomi riascoltata nella
fuga, l’apertura nella fuga, il piccolo raccontato a tutti, il commento di `aria.fav`; la frase del reattore (`SM-061`)
resta com’è («Sì, lasciala»); l’immagine dello scafo rifatta con la nave nuova, affiancata al relitto («Sì, mettila»).
Le prove tutte verdi sul computer e su GitHub (ultimo commit provato `c23a0ec`, «Prove» verde nelle due parti). Chiuso anche
l’avviso di GitHub su `glib`: gli avvisi di Dependabot sono tutti risolti, nessuno aperto. Nessuna beta.

**Da verificare, in ordine:**

1. **Per la sessione dei doppiaggi di Leonardo** (aperta a parte dall’autore). Tre frasi nuove, da registrare, in fondo a
   `fuga.fav` (così le sigle di prima non si spostano); le prese sono 619:
   - `FU-035` «L’elenco è finito. Dopo l’ultimo nome, nella cuffia resta solo il brusio.» (la voce dei nomi riascoltata);
   - `FU-036` «La voce non riprende: si è fermata a metà di un nome.» (la voce dei nomi interrotta);
   - `FU-037` «Accanto al sostegno il pavimento si è aperto su una gola che scende, ripida e nera.» (l’apertura).

   Il prossimo copione per lui deve averle tutte e tre. `VI-036`, `VI-044` e `VI-077` sono già registrate (adesso le prime
   due suonano davvero). Le tre «schermi» sono arrivate rifatte, giuste, il 10 dicembre pomeriggio, con l’alloggio dell’equipaggio e la ricarica (316 su 619 nel gioco); `TE-014` è arrivata rifatta l’11. Le tre frasi nuove sono nel copione dell’11 dicembre, che l’autore ha in Download. Le prese che arrivano vanno nel
   gioco subito (`copione_william.py`, poi `voce_william.py`).
2. **I pezzi che nessun percorso attraversa** (revisione 37, M26). Il 10 dicembre pomeriggio: cinque su sei si
   raggiungono giocando e hanno ora la loro prova in `frasi_di_stato()` (`collaudo/eventi.py`), con il testo, la voce
   dell’Anziano e la presa di William dove c’è: il nodo «prezzo» (le due risposte, e «Non più.» che toglie la promessa),
   il sonaglio mostrato (`PO-070`), il ritorno dell’eco dello xeno-botanico (`EC-012`, voce `NV-05b`), il groviglio
   tagliato nella fuga (`FU-017`), la firma sulla placca (`VI-021`, poi `VI-011`). **Non si raggiunge** `VI-077` («Non
   qui.», `vita.fav:276`): fuori dalla sala le teche chiuse non sono in vista, e il motore risponde prima «Non vedo 'le
   teche chiuse' qui.». L’autore, al mio consiglio, «Si»: tolta il 10 dicembre, con la sigla ritirata (`RITIRATE` in `copione_william.py`), così le altre non scalano. **Le iniziali, chiarito:** sulla placca William incide «W ed E» (`vita.fav:108`), nel registro firma «W. T.»: il nome intero è William T. Eriksonn (l’autore, 10 dicembre 2026; la grafia «Eriksonn» del gioco è quella giusta), quindi nome e cognome sulla pietra, i due nomi nel registro. Resta com’è.
3. ~~**L’immagine nuova dello scafo, nel gioco avviato.**~~ **Fatto il 10 dicembre, sera**: nell’eseguibile vero,
   guidato da dietro senza prendere lo schermo (WebView2 con la porta di debug, i pulsanti cliccati nel DOM, i salvataggi
   in una cartella temporanea). Nella prima uscita (Atto II) la lente rettangolare, nella fuga di «Vivi» (Atto V) quella
   ovale: la nave intera, le funi dalla prua, il relitto nero a destra, nessun taglio. Le immagini in
   `consegne/Scafo nel gioco vero 2026-12-10/`.
4. **Le correzioni del 10 dicembre nell’eseguibile vero**, con la voce provvisoria sulle tre frasi nuove
   (`voce_provvisoria_gioco.py`): il collaudo le prova, a mano non sono state giocate.
5. **Le prove a mano mai fatte** (documento 36): le cuffie collegate a metà partita, morire e annullare, chiudere con la X
   e riprendere, la modalità scritta con NVDA.
6. **Decisioni sue**, una alla volta e in breve, quando vorrà: Linux su una macchina vera; la firma per Windows
   (SmartScreen, una spesa); una beta con i sei finali da giocare lui dall’inizio alla fine (il numero 18 è in
   `versione.json`, mai pubblicato; prima di pubblicarla, le prove dentro l’eseguibile).

### La consegna del 1° gennaio 2027

Nel gioco `FU-001`…`FU-037`, `ME-029` e `SM-077`: **498 su 655** (documento 41, §5). Da fare, in ordine:

1. ~~Le risposte dell’autore alla pagina d’ascolto~~ **Date lo stesso giorno**: «gli audio […] sono tutti perfetti», cioè la parola
   dubbia di `FU-031` e le tre scene (le due chiamate di Yusuf, il «Deve.» del tecnico di carico). Niente da rifare.
2. **Le due decisioni sul copione** del blocco 2, prima di rifarlo, così Leonardo ne riceve uno solo: ~~le cinquantotto parole intorno
   all’ultima voce (`VOC-2`)~~ («Sì, tutte»: `PO-081`) e ~~la frase che nessuno può sentire (`ESP-8`)~~ («Sì, toglila»: `TR-012`). Le
   prese sono 655.
3. ~~Il copione e il rapporto~~ **Fatti**, del 1° gennaio, in Download: 157 prese da registrare. La prima nota risponde a Leonardo, che
   cercava la riga dell’atto I che mancava (`SM-077`). **Li manda l’autore.**
4. **La voce dei nomi** (`PON-5`), nel blocco 2: con le prese nuove William le racconta sopra la gola, e dice che sente una voce
   quando quella ha appena finito.

### La consegna del 23 dicembre 2026

Nel gioco 31 prese nuove e `PO-030` rifatta, **444 su 617** (documento 41, §5). Da fare, in ordine:

1. ~~Le risposte dell’autore alla pagina d’ascolto~~ **Date lo stesso giorno, tutte «ok»**: le due parole (`PO-036` «tuta», `PO-064`
   «Gli») e le quattro scene, con l’Anziano alzato di 5 dB. Niente da rifare.
2. ~~Il copione e il rapporto~~ **Fatti**, del 23 dicembre, in Download: 211 prese da registrare, 4.099 parole. 444 su 655, il 67,8 %
   delle prese e il **74,0 % delle parole**: il conto delle prese è cambiato perché **i finali adesso sono le 71 frasi delle scene**
   (documento 43), con la riga del registro di bordo letta da William, al posto delle 33 prese lunghe di prima (934 parole invece
   di 1.216). Da rifare `ME-029` e `SM-077`, con il testo cambiato: il copione e il rapporto lo dicono a Leonardo.
3. **Quando arrivano i finali** (`FI-R1.wav`, `FI-V16.wav`…, o un blocco intero, `FI-V.wav`, da dividere nei silenzi):
   `voce_william.py` non li conosce e li elenca fra i file senza sigla. Vanno in `audio/musica-ia/FP/FP-R1.mp3` al posto della voce
   provvisoria, con i tempi delle parole in `app/src/finali/voci.ts` (la testa di `strumenti/finali/voce_provvisoria.py`): lo
   strumento che lo fa è da scrivere allora. Nella riga del registro «W. T. Eriksonn» si dice «William ti Èriksonn» (l’autore, 23
   dicembre: «anche se è scritto W. T. preferirei che lui dicesse William Ti»), come fa già la voce provvisoria.
4. **`ME-011`** («L’altare è già aperto.») è registrata e nessuno può sentirla, come `ME-017` e `ME-054` (qui sotto, punto 3):
   aperto l’altare il disco non c’è più. Consiglio: lasciarla, non fa danno.

### Le consegne del 17 e 18 dicembre 2026

Nel gioco 74 prese nuove, **413 su 617** (documento 41, §5). Da fare, in ordine:

1. ~~Le risposte dell’autore alla pagina d’ascolto~~ **Date il 18 dicembre**: `PO-030` da rifare («dice schermo»), gli altri quattro
   punti vanno bene, di `EQ-021` ed `EQ-022` si tengono le seconde (nel gioco).
2. ~~Il copione e il rapporto~~ **Fatti**, del 18 dicembre, in Download: 205 prese da registrare; 412 su 617, il **66,8 %** (il
   69,3 % delle parole). Da rifare `PO-030`, `ME-029`, `SM-077` e `ME-039a`, `b`, `c`; manca `ME-011`. **Non si rimandano** (l’autore, 18 dicembre,
   nel pomeriggio: «non gli rimando i file a Leo. Queste correzioni memorizzale per quando manderà la prossima mandata di
   doppiaggi»): `SM-077`, cambiata dopo, Leonardo non ce l’ha fra quelle da rifare. Alla prossima consegna il copione e il
   rapporto nuovi gliela dicono da sé (`DA_RIFARE` ed `ERRORI` in `copione_pdf.py`); se intanto manda `ME-029` con il testo di
   prima, non è un suo errore. Nel copione dell’11
   dicembre, che ha lui, `PO-037b`, `PO-038b` e `PO-058` sono ancora fra le sue: sono dell’Anziano, non vanno registrate (il
   rapporto glielo dice).
3. ~~`ME-029`, l’ultimo «tu» del racconto~~ **cambiata** il 18 dicembre («Sì, cambiala»): «Il proiettore non si ripara»; la presa è
   da rifare. **Restano due decisioni piccole**, una alla volta e in breve:
   - `ME-017` («Non vedo nessuna stele: l’altare è ancora chiuso.») e `ME-054` («È chiuso dentro il terminale.»), già registrate,
     non può leggerle nessuno: la stele e il nucleo non sono in vista finché non si apre il loro posto, e il motore risponde
     prima «Non vedo 'la stele' qui.» (lo stesso caso di `VI-077`). Consiglio: lasciarle, non fanno danno; metterle in vista
     rivelerebbe la stele e il nucleo fra le cose della stanza prima del tempo.
   - «(Se vuoi passare lo stesso, ripeti.)» è un indizio: lo direbbe la voce di servizio, che non ce l’ha. Da aggiungere alla
     prossima generazione di Kira; fino ad allora resta scritto.
4. ~~Il titolo sul lettore di ebook~~ **cambiato** il 18 dicembre («Si metti quella»): «…sione Sconosciuta», da «Dimensione
   Sconosciuta» di Bonaventura Di Bello. «Castello di Ghiaccio» non risulta fra le sue avventure (CHANGELOG, «Cambiato»). `SM-077` è da rifare.
   L’autore ha chiesto del codice sorgente: la versione inglese del BDB Project, rifatta in Inform 6, lo ha pubblico
   (github.com/bdb-project/unknown-dimension, `unknown-dimension.inf`; nessuna licenza dichiarata). L’originale del 1987 era fatto con The Quill.
5. **Un’idea dell’autore, da non cominciare senza il permesso di Bonaventura Di Bello** (18 dicembre: «Il mio obiettivo, ammesso che
   ne avremo mai il permesso, è quella mettere l’easter egg dentro il gioco, e renderlo giocabile […] una sorta di schermata a
   se a forma di book reader»): «Dimensione Sconosciuta» giocabile sul lettore di ebook della stiva. Si può fare:
   - *Strada consigliata*: riscriverla in italiano in Favella1, dai testi originali di Bonaventura, e giocarla con lo stesso motore
     in una schermata a forma di lettore, con i pulsanti come il resto. Il motore regge due storie insieme: provato il 18 dicembre
     con il Relitto e una demo, comandi alternati, e l’impronta del Relitto resta identica a ogni passo. Da fare: il ponte ha una
     partita sola (`_mondo`), ne serve una seconda, con il suo salvataggio; la schermata; la storia.
   - *I testi*: una versione italiana moderna non si trova. L’originale italiano per ZX Spectrum si gioca online (OldGamesItalia) e il
     nastro è archiviato (Spectrum Computing, 26446); UnQuill tira fuori dalle avventure fatte con The Quill i testi e le tabelle
     (Garry Francis lo ha usato per le 69 del Commodore 64). La versione inglese ha 41 stanze, 3 personaggi e circa 10.000
     parole, con aggiunte sue (© 2025 Garry Francis): per usare quelle serve anche il suo permesso.
   - *Scartate*: l’emulatore (JSSpeccy è GPL 3, il gioco è MIT; grafica e comandi dell’87) e il file inglese così com’è.
   - *Quello che vuole l’autore* (18 dicembre: «io voglio proprio farlo»): il permesso lo chiede lui, che Bonaventura lo conosce;
     l’avventura in italiano e in inglese; la riscrittura in Favella1 la fa Claude; una voce che la legge, «mix tra sintetica e umana»,
     con ElevenLabs, «per una questione di coerenza e accessibilità».
   - *I consigli dati, da confermare con lui*: l’inglese lo traduciamo noi dalla nostra versione italiana, perché quella di Garry Francis
     è un altro gioco, ampliato, con i diritti suoi (avvisarlo è cortesia); esce con la 1.1, insieme all’inglese del Relitto (documento
     20), e non ritarda la 1.0; la voce è quella del lettore, diversa da William e da Kira, e si genera a testi chiusi (il testo
     inglese è di circa 52.500 caratteri, quindi sui 110.000 crediti per due lingue senza rifacimenti).
   - *Il libro*: l’epilogo di «Frequenza di Servizio» si intitolava «Castello di Ghiaccio»; corretto il 18 dicembre («Correggi il
     titolo») in «Dimensione Sconosciuta», con interno ed ebook rifatti (`_STATO.md` del libro, in `PROGETTI EDITORIALI`). Lì William un
     gioco così «non ne aveva mai aperto uno in vita sua»: resta, la discrepanza per l’autore «non è che sia così determinante».

## Dove siamo (9 dicembre 2026)

- **La verifica generale, a costruzione finita.** L’autore, la notte del 9 dicembre: «Con la chiusura dei
  sei finali il gioco, dal punto di vista della costruzione, è completo. Mancano solo i doppiaggi e il sound design. Dammi un
  riscontro». Il riscontro: **sì, la costruzione è completa**, con le poche cose qui sotto che non sono né voce né suono.
  - *Le prove, sul computer, da `46437ed`:* tutte passate. Il collaudo dei finali (6 dichiarati, 6 raggiunti), i 20 percorsi,
    i 20 a pulsanti, i soli menu (6 finali su 6), 715 salvataggi, 87 eventi del suono, il diario, i comandi scritti («Tutto
    uguale»), la tipografia sulle 1202 stringhe dei `.fav`, le 206 prove dell’app, le versioni, i riconoscimenti; il bilancio
    dell’aria sulle tre partite da principiante e sulle partite verosimili (fuga a metà e piena), in linea con il documento
    33, §12. Su GitHub l’ultimo flusso è verde nelle due parti. Il pomeriggio, sei finali su sei nell’eseguibile vero.
  - *Cinque risposte dei `.fav` ancora sbagliate*, note da novembre, da proporgli una per una (toccano i `.fav`; l’autore,
    10 dicembre: «sistemiamo le cose da sistemare, chiedimi una per volta», e poi, perso nel testo lungo: «sinteticamente»:
    **le domande brevi**). ~~Con il seme in mano «esamina la teca» dice ancora «sopra, il seme fluttua libero»~~ **corretta**
    il 10 dicembre («ok correggi»): cambia solo la condizione di `vita.fav:145`, e con il seme in mano suona `VI-036`, che
    c’era già (CHANGELOG, «Corretto»; la prova in `frasi_di_stato()`). ~~«Prendi il seme» scritto davanti alla teca chiusa risponde «Non vedo ‘il seme’ qui.»~~ **corretta** il 10 dicembre
    («correggi»): il seme è nella serra fin dall’inizio (`vita.fav:154`) e suona `VI-044`. ~~«Ricarica la tuta» e «togli la tuta» fuori posto~~ **corrette** il 10 dicembre
    («Ti confermo che puoi correggere»: solo condizioni, `tecnica.fav:49`/`:54`, `santamaria.fav:346`). **La prossima da
    proporgli:** ~~la voce dei nomi riascoltata nella fuga~~ **corretta** il 10 dicembre
    («Vai», sulle due frasi proposte: `FU-035` e `FU-036`, in fondo a `fuga.fav`, **da registrare per Leonardo**; le prese
    sono 618). Le tre regole che non scattano mai (revisione 37, L36): **la prima resta com’è**, l’autore il 10 dicembre: «Sì,
    lasciala» (`santamaria.fav:222`, «ascolta il reattore» dopo il sonaglio, `SM-061` registrata: dopo il sonaglio la parete
    sopra la camera di compensazione è chiusa fino alla fuga, e nella fuga la stiva è già il finale; «La prima nota» dice già
    il re del reattore). ~~La seconda (`fuga.fav:39`, «entra il buio» nel santuario)~~ **corretta** il 10 dicembre («Sì, falla»: l’apertura
    nella fuga, `FU-037` **da registrare**; le prese sono 619). ~~La battuta di base del nodo «piccolo»~~ **corretta** il 10
    dicembre («Sì, falla»: le due scelte del nodo «salto» non vogliono più «la risposta non è nessuna», e suona `AN-18`).
    ~~Il commento di `aria.fav` (L38)~~ **corretto** il 10 dicembre (solo un commento; il resto di L38 era già a posto).
    **Resta, lavoro mio:** la parte «Mai giocati da un percorso», ora al punto 2 di «Da verificare (10 dicembre 2026)». Mai giocati da un percorso: il nodo «prezzo», il sonaglio mostrato all’Anziano, il ritorno
    dell’eco, il groviglio tagliato nella fuga, la firma sulla placca, `VI-077`.
  - ~~*Un’immagine con la nave di prima:* l’ovale in alto a destra sullo scafo~~ **rifatta** il 10 dicembre (l’autore:
    «Sì, rifalla», e dopo il confronto «Sì, mettila»): `strumenti/viste/scafo_nave.py` la rende in Blender con il modello,
    affiancata al relitto (N5), le funi dalla prua; il confronto è in `consegne/Scafo con la nave nuova 2026-12-10/`.
  - *Tecnica:* ~~Tauri 2.13.0~~ **fatto** la notte stessa (l’autore: «aggiorna librerie»; commit `8005b25`, CHANGELOG,
    «Sicurezza»): Tauri 2.13.0, `glib` 0.22.11, `ws` 8.23.2, React, Vite e le altre compatibili; Pyodide e IBM Plex Mono restano
    com’erano, di proposito. Provato: 207 prove, `cargo test`, i sei finali e i salvataggi nell’eseguibile, «Vivi» e «Due
    lettere» per intero, nessun errore né avviso. ~~L’avviso «aria-hidden» su «Carica»~~ **corretto** nello stesso commit: era
    il fuoco che restava sul menu quando il primo posto è vuoto. Chiusi anche i 24 `pip list --outdated` appesi dal 26–27
    novembre (li lanciava UniGetUI, non il progetto). Linux mai provato su
    una macchina vera; la firma per Windows (SmartScreen) è una sua decisione di spesa. Le prove a mano mai fatte (documento 36):
    le cuffie collegate a metà partita, morire e annullare, chiudere con la X e riprendere, la modalità scritta con NVDA.
  - *La prova che manca:* l’ultima beta pubblica è la 17 (25 novembre); da allora 57 commit (i sei finali, l’intro in 3D, le
    prese di Leonardo) e nessuno ha giocato la partita intera di oggi. Le beta 16 e 17 lui non le ha giocate. Raccomandato:
    una beta con i sei finali, da giocare lui dall’inizio alla fine, prima di voce e suono. Il numero 18 è già in
    `versione.json` senza essere stato pubblicato.
  - Dentro «voce e suono» stanno anche: il capitolo dei finali da registrare (il copione da rifare una volta prima, e la riga
    del registro nel ripiego di `ponte.py`), le tre «schermi» da rifare; gli effetti e gli ambienti con ElevenLabs, un posto
    per «Hull of the Ancient», le due «Havela», i silenzi delle riprese da fuori nei finali, il respiro nel casco.

- **«Due lettere» sullo scafo con la nave affiancata: fatta, e il cavo di sicurezza resta tranciato.** La
  sera del 9 dicembre ha detto **«Sì, mettila»**, e la scena sullo scafo con la nave affiancata è nel gioco (documento 43, §28,
  «La nave affiancata, nel gioco»): William seduto in basso a sinistra sullo scafo nero, il fianco della Santa Maria sopra di
  lui, il boccaporto dritto con la lampada in cima e la pedana sotto; dal casco, il boccaporto visto da sotto. Portandola nel
  gioco ho riletto il testo e ho trovato **un errore mio**: nell’immagine che aveva approvato la mattina, e nella prova, il
  cavo andava intero dal boccaporto a lui, mentre nel testo il relitto lo trancia quando William entra (gli resta un metro alla
  cintura, e il resto pende dal bordo del varco). L’ho disegnato come dice il testo e gliel’ho detto, con il confronto
  (`consegne/Revisione dei finali 2026-12-09/8 - Il cavo di sicurezza - come dice il testo e intero.jpg`, e `8b` da vicino),
  chiedendogli se lasciarlo così o rimetterlo intero. Ha risposto con una domanda, **«come dovrebbe essere?»**; gli ho messo in
  fila le tre righe del suo testo (intero prima di entrare, tranciato quando il relitto si richiude, il resto che pende dal
  bordo del varco nella fuga) e ha detto **«Sì, lascialo così»**. Il cavo resta com’è nel gioco, e di questa scena non c’è
  altro da fare. Da lui possono arrivare le note sul filmato, se ne ha: si riparte da quelle.
  - Gli ho detto il limite della pedana: da quel lato se ne vede la faccia di sopra, un riquadro chiaro. Se la vuole più
    leggibile, la proposta è aggiungere delle costole antiscivolo nel modello della nave (documento 40): prima il suo sì.
  - Il filmato della scena nuova è in `consegne/Finale Due lettere 2026-12-09/` («…sullo scafo, con la nave affiancata…»);
    quello della mattina, con la scena di prima, è rimasto accanto. Le immagini di prima sono in git, al commit `4548797`.
  - Trovato guardando le altre immagini con la nave e il relitto insieme, e non toccato: l’ovale in alto a destra, quando
    William è sullo scafo (`app/public/viste/scafo.webp`, fatta da `strumenti/viste/scafo.py`), mostra ancora la nave di prima
    del modello (`prua.webp`), di prua verso la massa nera con le funi tese, e non affiancata. Va insieme al poster e alla
    copertina da rifare con la nave nuova (documento 40, «Che cosa non va ancora»). Detto all’autore, senza una domanda. *Rifatta il 10 dicembre* (qui sopra).
- **Le quattro modifiche sull’aspetto dei finali sono fatte e su GitHub** (documento 43, §28; l’autore, 9 dicembre: «Sì, applica
  tutte quante le modifiche che tu hai suggerito»): la riga del registro in basso compare una frase per volta, con la penna;
  William seduto sullo scafo si distingue (la lampada della tuta a 10 watt); lo schermo verde è a metà luce dove il seme è acceso
  (anche nell’accordo di «La prima nota»: un’aggiunta mia, detta); con «Testo: grande» crescono «clic o Esc · salta» (su due righe
  dove su una non ha posto, anche nell’apertura e nelle finestre piccole) e le righe del «Registro dei finali». Le prove sono 206.
  Provate nella pagina di sviluppo e, il pomeriggio del 9 dicembre, nell’eseguibile vero ricostruito, con la voce provvisoria:
  «La prima nota», «Vivi» e «Due lettere» sullo scafo, senza errori («Testo: grande» solo nella pagina di sviluppo). Nessuna beta.

- **La verifica d’insieme dei sei finali** (documento 43, §28; 9 dicembre, dopo la chiusura della mattina; l’autore: «verifica la
  corretta integrazione dei sei finali e controlla se l’aspetto estetico può essere migliorato»). L’integrazione è giusta: prove
  verdi, 198 combinazioni del testo nel motore vero, tutte le immagini al loro posto, e **sei finali su sei nell’eseguibile vero**,
  due volte (come installato, e con la voce provvisoria), dall’ultima mossa ai titoli e al ritorno, con il registro dei finali
  scritto bene. Corretti due piccoli difetti: il «Registro dei finali» del menu, che con sei righe non lasciava vedere «chiudi» nelle
  finestre piccole, e uno scatto di due decimi una volta per scena, poco prima che la mano si apra. Gli strumenti sono nel
  progetto: `strumenti/finali/eseguibile.mjs` e `tratti.mjs`. Le quattro proposte sull’aspetto che ne sono uscite le ha approvate tutte, e sono fatte (la
  voce qui sopra). Mio, senza chiedergli niente: l’avviso «aria-hidden» che il menu scrive a ogni clic su «Carica».

- **La consegna di Leonardo del 9 dicembre** (in una sessione a parte, aperta da quella dei finali; documento 41, §5). Undici prese:
  `TE-001`…`TE-009`, il laboratorio dell’energia, e le due da rifare, `VI-043` (il seme «di una mandorla») e `VI-064` («non ci si
  avvicinano»), **giuste**. Controllate con Whisper, partono tutte al loro comando: **294 su 616** nel gioco. L’autore ha ascoltato
  le tre frasi dubbie: **«schermi tutti e tre»**, cioè `TE-001`, `TE-003` e `TE-004` dicono «schermi» al posto di «schemi» e sono
  da rifare (restano nel gioco; il banco si chiama anche «schemi»). Senza di loro 291, il 47,2 %. Il copione (325 prese, le tre in
  evidenza) e il rapporto del 9 dicembre sono in Download, le copie vecchie nel Cestino; **l’autore li ha già mandati a Leonardo**. Copia di sicurezza in
  `F:/Backup/01-VIDEOGIOCHI/Il Relitto Silente/voci-e-musica/2026-12-09`. Le frasi nuove dei finali non c’erano. Nessuna beta.

- **Il sesto e ultimo finale, «Due lettere», è costruito, approvato e sta nella partita** (documento 43, §27): **tutti e sei i finali hanno la loro
  scena**. La taglierina viene dalle immagini di pre-produzione del *Mistero della Santa Maria* («Dovresti trovare anche la
  taglierina»), modellata a occhio in Blender. Tre scelte mie dette all’autore: la taglierina non fa rumore, nella fuga i cavi lasciano
  da soli, dopo i titoli si torna ai pulsanti della fine della partita e non al menu. La fuga va verso il Sole. I due filmati
  (sullo scafo, con la placca e la fuga; dentro il relitto, con il groviglio e il faro) sono in `consegne/Finale Due lettere 2026-12-09/`
  L’autore: **«onestamente non ho nulla da dire. Approvo questi tristi finali»**. Il posto 3 della prova guidata porta a questo finale.

- **Il quinto finale, «Doppio fondo», è costruito, approvato e sta nella partita** (documento 43, §26). La teca è costruita in Blender sull’immagine
  dell’autore («ci tengo alla teca»). Il filmato è in `consegne/Finale Doppio fondo 2026-12-09/`: **«approvata»**. Il seme è
  quello di «Vivi» anche nella teca: «ovunque. Quello è il seme originale che avevo scelto». Resta un finale, «Due lettere», quasi tutto nuovo: quando lo dice lui.

- **Il quarto finale, «La stiva piena», è costruito, approvato e sta nella partita** (documento 43, §25). Le casse sono ermetiche, non di
  legno, e posano tutte (la sua nota: «siamo nello spazio, in un futuro lontano»; vale per ogni scena). Il filmato è in
  `consegne/Finale La stiva piena 2026-12-08/`: **«ottimo. Approvata»**. Poi: «per ora ci fermiamo qui».

- **Il terzo finale, «Mani vuote», è costruito, approvato e sta nella partita** (documento 43, §24; l’autore: «ok parti con mani
  vuote»). Nessuna musica: l’aria della plancia e la nota bassa del reattore. Il filmato è in `consegne/Finale Mani vuote
  2026-12-08/`: **«approvata»**, senza note.

- **Il secondo finale, «La prima nota», è costruito e sta nella partita** (documento 43, §20; l’autore: «Sì,
  costruiscila»), provato nell’eseguibile vero con i sottotitoli nuovi. Il filmato è consegnato (`consegne/Finale La prima nota 2026-12-08/`). In «Vivi» la
  spia «motore guasto» delle automobili è diventata l’onda ambra («Sì, anche lì»; §21); nell’apertura e
  nell’ovale in alto a destra è la linea ambra piatta (§22). **Le prove per l’autore hanno la voce provvisoria in tutto il
  gioco** («A me aiuterebbe tanto»): `strumenti/audio/voce_provvisoria_gioco.py`; la prima è `consegne/Prova guidata 2026-12-08/`. Li ha visti: «i due finali sono
  molto molto belli»; le sue tre note sono nel §23, tutte chiuse. «Ho rifatto la strada di un altro…» ora c’è anche in «La prima nota» («Sì, mettila»; il copione
  dell’8 dicembre è in Download). La copia di prova va costruita con `RELITTO_RACCONTO`, altrimenti nelle stanze la voce provvisoria tace. Nessuna beta: solo su suo ordine.

- **«Vivi» provato nell’eseguibile vero** (7 dicembre, notte; build locale di `aa5ef2d`, com’è per chi installa: senza la
  voce provvisoria). Dall’ultima mossa la scena parte, dura 3:27, i titoli salgono sul cielo, a 6:17 si torna al menu; 60
  fotogrammi al secondo, nessun errore nella pagina né nel flusso audio. `prova_eseguibile.py finali` e `salvataggi`
  riuscite. Due cose trovate, che si vedono **solo senza la voce di William**:
  (1) le frasi scritte si leggono male sulle immagini 3D nuove (l’airlock, la mano, il ripiano). **Fatto**: ora
  sono sottotitoli al centro della banda nera in basso (l’autore: «La modalità standard dovrebbe essere quella tipo
  sottotitoli»; documento 43, §18). Di base si vedono anche
  quando la voce c’è, nell’apertura e nei finali (l’autore: «Sì, di base»). Riprovati nell’eseguibile l’8 dicembre con «La prima nota»; l’apertura no.
  (2) silenzio completo da 4 a 22 secondi (tolto il portello) e da 49 a 76, le riprese da fuori: è la regola («fuori non
  c’è suono»), ma era pensata con la voce sopra. Se ne riparla quando ci sono le prese di Leonardo.

- **La consegna di Leonardo del 7 dicembre, il seme a mandorla, la libreria** (7 dicembre, sera, di nuovo con Claude).
  28 prese nuove (`VI-064`…`VI-096`, la sala delle teche e il vivaio) controllate con Whisper e messe nel gioco: 284 su
  616. L’autore ha ascoltato i tre punti dubbi: `VI-064` è **da rifare** («sbagliato. Dice non si avvicinano»; resta nel
  gioco finché non arriva quella nuova), `VI-069` e `VI-091` vanno bene. Senza `VI-064` sono 283, il 45,9 %. Il copione
  in PDF (333 prese, con `VI-043` e `VI-064` in evidenza) e il rapporto del 7 dicembre sono rifatti e in Download.
  `vita.fav:158`: «della grandezza di una mandorla» (l’autore: «Ok per la Mandorla»); `VI-043` è fuori dal gioco e da
  rifare (`DA_RIFARE` in `copione_pdf.py`, già scritto). `VI-077` («Non qui.») non è scattata in nessuna prova.
  `serde_json`, `rustix` e `pin-project-lite` aggiornati: `cargo audit` non trova più vulnerabilità.
  **Le versioni di Antigravity sono in regola** (numero, file coerenti, CHANGELOG, commit, nessun tag a mano); corrette
  le righe «Per chi gioca» della beta 18. Mancano le prove dentro l’eseguibile, da fare prima di pubblicare. La beta 18
  non è pubblicata: il lavoro di oggi sta in «Non rilasciato» e prende il numero dopo, la beta 19.
  I progetti Blender di `Downloads/TEST 3D` sono copiati (non spostati) in `F:/Backup/Il Relitto - progetti Blender -
  2026-12-07`; le prese in `F:/Backup/01-VIDEOGIOCHI/Il Relitto Silente/voci-e-musica/2026-12-07`.

- **Il finale «Vivi» 3D completo — approvato, attivato nel gioco e integrato in `main` (`0.2.5-beta.18`)** (7 dicembre —
  vedi la nota in cima per Claude Fable 5.2 e il **documento 43, §17**). Realizzati e approvati dal vivo sul filmato
  registrato dal motore di gioco (`consegne/Finale Vivi 3D 2026-12-07/Finale Vivi completo - Airlock 3D, Plancia 3D,
  Guanto EVA e Carta-Stelle (3m50).mp4`) tutti gli 11 punti richiesti dall’autore e le 4 rifiniture successive:
  airlock 3D con una sola tuta + visiera/sgancio/sfilamento casco + caduta POV 3D in 60 fotogrammi (`airlock.py`),
  plancia 3D dal vivo nei 5 shot d’interno con console satinata, inquadratura `radio` sul pannello `CH-04 / 04-882.5`
  e 4 monitor CRT sulla paratia destra spenti all’inizio e accesi uno dopo l’altro con animazioni dal vivo, nuovo guanto
  EVA e seme bioluminescente nello sfondo reale della plancia 3D (`mano_plancia3d.py`) con radar verde sfocato vivo
  anche su `pugno` e `ripiano`, deriva orbitale laterale in `sola`, nuova frase `R2` approvata in `finali.fav` con
  copione/racconto/contesti/trascrizioni riallineati, `V16` tornata alla voce di William e nuova chiusa `carta-stelle`
  attivata in `Relitto.tsx` (`apertura="stiva"`, `chiusa="carta-stelle"`, rientro al menu dopo i titoli sul cielo).
  La frase del seme è decisa (la mandorla, qui sopra). Resta da
  verificare l’allineamento eventuale di `SV-45` nel ripiego testuale di `ponte.py`, rigenerare una volta sola il PDF
  del copione per Leonardo prima della sessione sui finali, provare «Vivi» nell’eseguibile Tauri vero con il suono dalle
  casse e poi costruire gli altri cinque finali, uno alla volta.

- **La plancia 3D dal vivo e la regia esterna dell’intro — approvate e integrate in `main`** (6 dicembre, sera —
  vedi la nota in cima per Claude Fable 5.2). Su richiesta dell’autore il modello 3D fotorealistico della plancia con
  il poster («SILENCE DOES NOT EXIST…») e i due display centrali rifiniti è stato esportato da Blender/Cycles
  (`strumenti/intro/esporta_plancia.py` -> `app/public/intro/plancia/` + `app/public/intro/plancia.webp` coordinata
  per l’ovale in alto a destra) e integrato dal vivo dentro WebGL2 (`app/src/intro/plancia3d.ts`, agganciato a
  `scala.ts`, `plancia.ts` e `Intro.tsx`) con parallasse 3D, luci dinamiche PBR e profondità di campo ottica guidata
  dallo Z-buffer in C, D e H (con bordo dell’oblò ripulito e display passivo centrale reso leggibile). Sempre su sua
  richiesta sono state poi rifinite la regia e la composizione delle cinque scene esterne della nave (`margine`,
  `passaggio`, `scala`, `sensori`, `cerca` in `scala.ts` e `Intro.tsx`) con movimenti orbitali lenti e leggero rollio
  d’orizzonte senza toccare tempi (`4:48,39`), audio né la plancia 3D. Tutto documentato nel **documento 09, §21 e
  §21.5**; stile di codice, licenze (`grafica/LICENZE.md` + `riconoscimenti.py`) e `CHANGELOG.md` (`## [Non rilasciato]`)
  allineati alle regole di `sviluppo/VERSIONI.md` senza toccare `versione.json` (`0.2.5-beta.17`), i `.fav` né i finali
  (`app/src/finali/` e `plancia-hd.webp` / `plancia-sfocata.webp` restano invariati per la mensola del seme). La plancia
  2D originale resta intatta come ripiego e di confronto tramite la casella «plancia 3D» nella barra di
  `?intro&revisione` (o `?plancia=2d` nello sviluppo). L’autore ha visto e approvato il filmato intero (`consegne/Plancia
  3D 2026-12-06/Intro completa - Plancia 3D e regia esterna (4m48).mp4`); il ramo di prova `plancia-3d` è stato unito
  in `main`, rimosso e sincronizzato con `origin/main` con tutte le prove verdi.

- **La nuova versione di «Vivi», costruita e filmata** (6 dicembre). Alla domanda sulle due immagini l’autore ha
  risposto «voglio vedere la nuova versione prima di dire la mia», e poi «completa il filmato per favore». Le due
  proposte sono costruite per davvero, **dietro due opzioni spente di base**: nel gioco non cambia niente finché non
  dice di sì. Sono la stiva fuori fuoco al posto dei ventisei secondi neri, e la chiusa sulle stelle: la camera si
  volta dal Sole al cielo in trenta secondi, la riga del registro si scrive sul cielo mentre il computer di bordo la
  dice, i titoli di coda salgono sulle stesse stelle. Tutto nel **documento 43, §15**: le opzioni, i tempi, perché
  centotrenta gradi, il cielo che segue la camera (con la correzione di una mia diagnosi sbagliata), le misure, le
  prove. **Il filmato nuovo** è in `consegne/Finale Vivi 2026-12-06/`: 4 minuti e 35, cioè la scena (3:51) e i primi
  44 secondi dei titoli. Gliel’ho mandato.
  **Aspettano la sua risposta**, in parole semplici, una domanda alla volta, ognuna con la mia raccomandazione:
  (1) la stiva fuori fuoco all’inizio, sì o no (raccomando sì);
  (2) la chiusa sulle stelle, sì o no (raccomando sì);
  (3) la frase del seme: `vita.fav:158` dice «della grandezza di un pugno chiuso», e nella scena il seme è piccolo
  (la presa VI-043 è già registrata; raccomando «della grandezza di una mandorla», e la presa rifatta).
  Glielo si ricorda senza farne una domanda: dopo la scena ci sono i titoli e poi il menu, senza più «Annulla
  l’ultima mossa»; e in una beta, finché non ci sono le prese di Leonardo, le frasi di William si leggono, e parla
  solo il computer di bordo sulla riga del registro.
  **Con i suoi sì, in ordine:** le opzioni diventano la regola (`regia.ts`: `apertura`, `chiusa`, e le prove che
  oggi dicono «di base com’era»); la chiusa entra nella partita (`Relitto.tsx`: con le stelle i titoli stanno dentro
  la scena, che finisce dopo di loro e porta al menu); la riga «Per chi gioca» del CHANGELOG si aggiorna; il PDF del
  copione si rifà, una volta sola, dopo la risposta sul seme, e va anche in Download con la data; la scena si prova
  nell’eseguibile vero con il suono, prima di una beta. Poi gli altri cinque finali, uno alla volta.
- **La scena del finale «Vivi»** (5 dicembre, sera): costruita per intero e messa dentro la partita, su sua
  richiesta («crea l’intero primo finale […] e mostrami l’animazione finale»). Tutto nel **documento 43, §13**: dove
  sta il codice (`app/src/finali/`, `mondo/finale.rs`), la scaletta (3 minuti e 30 con la voce provvisoria), che cosa
  è diverso dallo storyboard, le prove. L’accensione dei reattori alla partenza è **esplosiva** per una sua nota
  («nella scena verso il sole i propulsori devono essere più esplosivi»). La voce è una sintesi di Windows che serve
  solo a dare i tempi (`strumenti/finali/voce_provvisoria.py`; i file in `audio/musica-ia/FP/`, fuori da git e
  dall’installazione: un gioco installato mostra le frasi scritte). **Il filmato** è in
  `consegne/Finale Vivi 2026-12-05/`: gliel’ho mandato, e **le sue note sono arrivate** la notte stessa (documento
  43, §14). Fatte le due sul testo, in `finali.fav`: «sa dell’olio di sempre» (era «sa di olio e di casa», che per
  lui sapeva di LLM) e «Non lo chiamerò» (era «Non lo chiamo»). **La riga del registro adesso la dice il computer di
  bordo**, con la presa che il gioco ha già (`SV-45`), anche nel gioco installato: era un errore mio averla data a
  William, che il suo nome non lo dice mai. **Il filmato di quella sera** è superato da quello del 6 dicembre
  (la voce qui sopra), dove stanno anche le domande ancora aperte. I bozzetti fermi delle due proposte, con la riga
  del registro da ascoltare, restano in `consegne/Finale Vivi 2026-12-05/Due bozzetti per Vivi.html`.
  **Il PDF del copione va rifatto** prima che Leonardo registri i finali: due frasi del capitolo sono cambiate (e
  forse la frase del seme). Si rifà dopo la sua risposta sul seme, una volta sola.
  **Non ancora provato:** la scena dentro l’eseguibile vero, con il suono dalle casse (da fare prima di una beta).
  La fluidità dal vivo invece sì: 60 fotogrammi al secondo a 1920 × 1080 in ogni inquadratura
  (`strumenti/finali/costo.mjs`). **Poi**, con il suo sì sul filmato: gli altri cinque finali, uno alla volta (le loro tabelle
  nel documento 43, §5, sono ancora quelle della prima stesura, senza voce: si riscrivono sulle frasi), e il
  capitolo dei finali nel copione di Leonardo.
- **Lo storyboard delle scene dei finali** (5 dicembre): l’autore ha chiesto sequenze cinematografiche per i sei
  finali. Scelta la strada dell’intro: la scena disegnata dal vivo, Blender solo per i soggetti che dal vivo non
  rendono (il guanto con il seme, il ripiano), **nessuna immagine generata**. Sue risposte lo stesso giorno: voce
  fuori campo di William sopra la scena, i guanti, «Due lettere» che chiude sulle due lettere incise, la nave verso
  il Sole (mai verso la Via Lattea), il seme piccolo e luminescente da dentro. Anteprima della luce:
  `strumenti/finali/mano.py`, `consegne/Anteprima finali 2026-12-05/`.
- **Trentatré prese di Leonardo nel gioco** (1° dicembre): la serra, la teca, l’arca, le due tacche rimaste indietro e
  la placca rifatta; ora **246 su 616 (39,9 %)**, niente da rifare. La scatola nera di L.V. è divisa nei suoi buchi,
  perché William parli in mezzo, ed è più forte (approvata: «Va bene»). Copione (370 prese) e rapporto del 1° dicembre
  in `Downloads`, **da mandare a Leonardo**. Copia delle prese in `F:\Backup\…voci e musica fuori da GitHub -
  2026-12-01`. La cartella `DOPPIAGGIO LEO` sta in `F:\Backup\01-VIDEOGIOCHI\Il Relitto Silente\2026-11-27_da-download\`. Documento 41, §5.
- **I residui, al 1° dicembre:** una beta quando la chiede (111 prese nuove dal 25, la voce in mezzo a William, le voci
  della nave e L.V. più alte; **le beta 16 e 17 non le ha ancora giocate**); i due difetti dei `.fav` qui sotto
  (`VI-036`, `VI-044`); l’avviso di GitHub su `glib` (aspettare Tauri 2.13.0, documento di memoria del 26); il resto
  nell’«Ordine del lavoro».

## Prima (29 novembre 2026)

- **Trenta prese nuove di Leonardo nel gioco** (29 novembre): `CO-011`…`CO-018` e `VI-001`…`VI-018`, più `CO-004` e
  `IN-083` rifatte giuste; ora 213 su 616 (34,6 %) nel gioco: le tre della placca sono uscite perché lo stesso giorno l’autore ne ha cambiato il testo (`vita.fav`, con il suo sì). La cartella `DOPPIAGGIO LEO` non è
  più in `Downloads`: sta in `F:\Backup\01-VIDEOGIOCHI\Il Relitto Silente\2026-11-27_da-download\` (dal 27). La copia delle prese e delle sorgenti è
  in `F:\Backup\01-VIDEOGIOCHI\Il Relitto Silente\voci-e-musica\2026-11-29`. Documento 41, §5.
- I residui al 29 (superati qui sopra):
  1. Mandare a Leonardo il copione e il rapporto del 29 (in `Downloads`): da rifare `VI-010`, `VI-011`, `VI-012`
     (testo nuovo: alla scritta «non siamo…» e fermarsi; la esse la nomina la frase dopo); mancano nella serie `CO-010c` e `CO-010d`.
  2. Una beta quando la chiede: porta le 78 prese nuove del 25, del 26 e del 29, le voci della nave in mezzo a
     William e più alte. **Le beta 16 e 17 non le ha ancora giocate**: le sue note.
  3. L’avviso di GitHub su `glib` 0.18.5 (GHSA-wrw7-89jp-8q8g), studiato il 26 su sua richiesta: Windows non la
     include; su Linux arriva con Tauri, e la parte difettosa (`VariantStrIter`) non la chiama nessuna delle 355
     librerie né il nostro codice (controllo sui sorgenti). Oggi non si può aggiornare. La correzione è accolta in
     Tauri il 25 novembre (richiesta 16170) per la **2.13.0**, non ancora uscita: quando esce, aggiornare, portare
     `rust-version` a 1.92, controllare la versione Linux. Niente archiviazione né toppe. `cargo audit` segnala
     anche `chrono`, `proc-macro-error` (abbandonate) e `rustix` (un difetto di memoria): non esaminati.
  4. Il resto è nel resoconto del 25 e nell’«Ordine del lavoro».
- Fuori dal gioco, il 25: l’articolo «Un quarto di William» pubblicato su thesantamaria.it e quello lungo su
  simonepizzi.runtimeradio.it programmato per il 26 alle 9.
- **Trenta prese nuove di Leonardo nel gioco** (26 novembre): `IN-069`…`IN-084` e `CO-001a`…`CO-010b`; ora 186 su
  616 (30,2 %), atto I e atto II completi. Le voci della nave in mezzo a una presa (il coro delle gole) parlano al
  loro posto e, ascoltate da lui la sera del 26, sono alzate di 4 dB (approvato). **Da rifare** (decisi da lui) `CO-004` («punto» per «posto») e `IN-083` (manca un «mi»), evidenziate
  nel copione. Copione (432 prese) e rapporto rifatti, anche in `Downloads` con la data: da mandare a Leonardo.
  **Non sono in una beta.** Documento 41, §5.
- **Diciotto prese nuove di Leonardo nel gioco** (25 novembre, dopo la beta 17; l’autore: «Importale e implementale,
  poi fai la trafila ma senza rilasciare niente»): `IN-047`…`IN-068`, controllate con Whisper; ora 156 su 616 (25,3 %),
  l’atto II a 57 su 73. Il copione (460 prese) e il rapporto sono rifatti, anche in `Downloads` con la data: da
  mandare a Leonardo. **Non sono in una beta**: entreranno nella prossima. Poi l’autore è andato in pausa, «prima di
  riprendere i punti del grande programma».
- **La beta 0.2.5-beta.17 è pubblicata** (25 novembre, canale di prova; su suo ordine: «Salva tutto, versiona, committa,
  pusha, verifica sync locale e git, togli la cartella del vecchio gioco e rilascia beta nuova»). Porta il testo grande
  su dialoghi e riquadro a destra, il pulsante che si ingrandisce sotto il mouse, la conferma su «Nuova partita»,
  «Held by the Dark» alla Grande Porta, la musica dell’atto IV che sfuma alle postazioni, il nuovo logo. Prima di
  uscire l’eseguibile ha giocato i sei finali con i titoli di coda e la prova dei salvataggi; su GitHub tutto verde.
  Le prove che ha guardato lui, nell’eseguibile costruito sul computer: i due brani (la Grande Porta «Ok», il menu no),
  l’ingrandimento (dalle fotografie), il logo («Approvo»). **Le beta 16 e 17 non le ha ancora giocate.**
- **Il logo di Runtime Multimedia è il suo filmato** (25 novembre: «al posto dell’animazione svg di Runtime
  Multimedia, possiamo mettere questa»; dopo la prova, «Approvo»): `app/public/loghi/`, WebM muto e il suono a parte
  nella partitura dei loghi (`Loghi.tsx`, `suono.ts`). La sorgente è in `J:\PODCAST\ASSETS\LOGO 2025\RUNTIME
  MULTIMEDIA\intro_cinematografica\render\` (quattro versioni; si usa la 21:9 a 1080p). Il logo animato di prima resta
  come ripiego, se il filmato non si legge.
- **La cartella `old_version/` non c’è più nel ramo principale** (25 novembre, su sua richiesta): il gioco originale sta
  nella storia, con i tag `v1.2.6`, `v1.5.1`, `v1.5.3`, `old-version-final` (il tag punta al gioco quando stava nella
  radice). Con lei sono spariti 114 dei 115 avvisi di GitHub; resta `glib` 0.18.5, che arriva da Tauri (solo Linux).
- **Il resoconto di quello che resta**, dato a lui il 25 novembre (le sue note sulle beta; le quattro frasi della storia;
  la voce di William, 138 battute su 616; la sessione dei brani e dei suoni; la revisione estetica dell’interfaccia;
  l’intro; il finale; il sito e i media; Linux, la partita a mano, la firma per Windows, la licenza, la 1.0; l’inglese):
  è l’ordine del lavoro qui sotto, punto per punto.
- **Le sue cinque risposte** (25 novembre, dopo la beta 16), e dove siamo rimasti:
  1. «Testo: grande»: «ok», poi, vista la prova: «ingrandire il testo è giusto ma ingrandire il testo dei pulsanti
     incasina troppo secondo me. Forse dovremmo trovare un’altra soluzione per l’accessibilità?». **Fatto**: crescono
     le battute e le risposte dei dialoghi, le scritte del riquadro a destra, l’atto, «diario» e «menu», le scritte
     piccole dentro il testo; i pulsanti in basso sono tornati com’erano. Al loro posto ha scelto, fra tre strade,
     **il pulsante sotto il mouse che si ingrandisce di un terzo, lì dov’è, sopra i vicini** («mi piace molto»), e
     **soltanto con «Testo: grande»** («Solo testo grande»). **Fatto**, con le fotografie viste da lui; vicino al bordo
     dello schermo il pulsante cresce verso l’interno. Non l’ha ancora provato con il mouse nel gioco.
  2. La conferma su «Nuova partita»: «ok». **Fatta.**
  3. Le due righe di Alirio Bruni: «no, già ce l’ho». Non c’è niente da chiedere: lo scritto lo tiene lui.
  4. I due brani del tema: «i due brani vanno nel gioco, solo che per ora dobbiamo trovargli una collocazione».
     **Non si tolgono** né dal pacchetto né dai titoli. Proposti due posti, e lui: «Sì, così». **Fatto**: «Held by the
     Dark» quando si apre la Grande Porta, e «Hull of the Ancient» nel menu. Prima della beta ha chiesto una prova
     da sentire («No aspetta prima di fare nuova beta»): l’eseguibile costruito sul computer, con il salvataggio
     davanti alla terza chiave in `consegne/Prova brani 2026-11-25/salvataggi/` (`strumenti/misure/salvataggi_brani.py`).
     **Sentita**: la Grande Porta «Ok»; il menu no, «il brano del menu mi piaceva quello di prima. Più evocativo e
     riflessivo e adatto al menu»: **il menu è tornato com’era**, e «Hull of the Ancient» aspetta ancora un posto.
     Entrando nel Ponte comincia l’atto IV con la sua musica, e alla mappa stellare l’ha sentita sovrapporsi alle
     note della mappa: corretto, alle postazioni sfuma. Le sue parole: «questa cosa dei brani e dei suoni
     richiederà una sessione specifica» (vedi «L’ordine del lavoro», punto 5).
  5. GitHub: «certo». **Fatto**: i tre controlli sono accesi, la descrizione dice «Favella1», nessun avviso aperto.
- ~~Che cosa non è stato fatto, di questa sessione~~: fatto tutto con la beta 17 (qui sopra).
- **Per misurare lo schermo**: `node strumenti/misure/schermo.mjs 1280 720 --grande --foto <cartella>`, con il server
  di sviluppo acceso. Attenzione: se un foglio di stile cambia con `git checkout`, il server può servire la copia
  vecchia; riavviarlo. Il riquadro del browser dentro l’app, quando è nascosto, fa andare la pagina al rallentatore:
  per questo le misure girano in Edge senza finestra.
- **La quota** (25 novembre: «stiamo sprecando la quota di fable inutilmente»): per un ritocco dell’interfaccia non
  servono giri lunghi di misure; prima una prova piccola da fargli vedere, poi il resto.

- **25 novembre 2026: la prima persona è assoluta, e sette frasi piccole.** L’autore, letta la proposta: «intanto tutto il
  racconto è in prima persona, questo è assoluto, non si torna indietro. Poi sì, applica anche le sette piccole
  sperando non siano cose già registrate». Applicate (documento 37, §9, in fondo: «Come sono entrate le sette
  frasi»): le quattro frasi che dicevano «tu» (L37), e sei risposte che non seguivano lo stato (L35: il sostegno, il
  bassorilievo inciso, la voce del piccolo dopo la risposta vera e con il risuonatore addosso, la cella nella fuga,
  «[Accendi il Sintonizzatore.]»). **Nessuna presa registrata è toccata, nessuna sigla si è spostata.** Le prese
  sono **616**; il PDF (478 da registrare) e il rapporto del 25 novembre sono in `doppiaggio/william/` e **vanno
  mandati a Leonardo** al posto di quelli di prima. Due prove nuove: `app/prove/prima-persona.test.ts` e
  `frasi_di_stato()` in `collaudo/eventi.py`. Le prove: 168 in node, 134 in Rust, 20 percorsi.
- **25 novembre 2026, poi: la beta 0.2.5-beta.16 è pubblicata** (canale di prova), su suo ordine: «sì, fai la nuova
  beta. Aggiorna il versioning mi raccomando». Porta tutto quello che c’è dalla beta 15: le 112 battute nuove di
  William (138 in tutto), la cifra dell’aria con la voce della tuta, la scansione lunga con il computer di bordo,
  la revisione 37, le frasi della storia. Prima di pubblicarla l’eseguibile costruito sul computer ha giocato i
  **sei finali** e la prova dei **salvataggi** (riuscite; la prova dei finali era ferma al 14 novembre, premeva
  Esc una volta sola e non saltava più l’intro dopo i loghi: aggiornata). **Nessuna persona l’ha ancora guardata
  né ascoltata**: alla prossima, le sue note, e per primo il menu senza cerchio, l’aggiornamento con «Annulla»
  (lo vedrà chi aggiorna dalla 16 alla 17), il finale e subito i titoli di coda.
- **La demo non si rifà** (25 novembre: «no non rifaremo la demo»): resta quella del 21 novembre.
- **Le sigle non gli dicono niente** (25 novembre: «Non ho capito cosa ti serve da me. Non mi è chiaro»): quello che
  aspetta lui va scritto come domande semplici, sul gioco come lo vede, con il mio consiglio; il lavoro che è mio
  (le cose da studiare) non va nella stessa lista. Le cinque domande aperte, come gliele ho scritte: 1) «Testo:
  grande» deve ingrandire anche i pulsanti in basso, il dialogo e il riquadro a destra? 2) «Nuova partita» deve
  chiedere conferma quando c’è solo il salvataggio automatico? 3) chiedere ad Alirio Bruni due righe scritte sul
  dono del tema? 4) i due brani brevi del tema («Hull of the Ancient», «Held by the Dark»), che il gioco non
  suona: ricollegarli o toglierli dal pacchetto? 5) accendere su GitHub i tre controlli di sicurezza e correggere
  la descrizione («Favella1»)?
- **Restano dei `.fav`, da studiare prima di proporgliele**: la voce dei nomi riascoltata (serve una frase nuova, sua),
  «ricarica la tuta» e «togli la tuta» fuori posto, «prendi il seme» davanti alla teca chiusa, L36 (tre regole che
  non scattano mai), il commento di `aria.fav` (L38). Dal 1° dicembre anche: «esamina la teca» col seme in mano dice che «il seme fluttua libero»
  (`vita.fav`, `VI-035` al posto di `VI-036`).

### Il 24 novembre 2026

- **24 novembre 2026: il punto della situazione, e la revisione 37.** L’autore ha chiesto il punto, e ha risposto punto per
  punto. **Il cerchio verde nel menu**: nella demo non c’è; la causa era la dichiarazione d’apertura che se ne andava da
  sola dopo venti secondi (chi non aveva ancora toccato il mouse arrivava al menu con il contorno intorno a
  «Continua»; nella demo il primo cartello vuole un clic). Corretto alla radice: il contorno si disegna solo dopo un
  tasto che sposta il fuoco, e mai sulle voci del menu (`app/src/stile/fuoco.ts`). **«Havela»**: nel gioco, in «Ascolta
  il canto», c’è la versione di ElevenLabs (la più corta, scelta da lui il 13 novembre); quella di Suno è da parte.
  **La scansione lunga** (`SM-030`): «va sistemato». Fatto: la presa divisa nelle pause di Leonardo, il computer di
  bordo in mezzo (documento 41, §5); l’ascolto approvato: «l’audio è giusto come ordine. Ottimo». Lo stesso per `IN-010`.
- **La revisione 37**: «Occupati, nell’ordine che ritieni sensato e logico, delle 26 medie e 40 lievi». Fatte in sette
  lotti, ognuno con le sue prove e il suo commit (documento 37, §9, «Le medie e le lievi, dal 24 novembre 2026»): chi
  gioca con il mouse e vede poco; le lievi della pagina e la modalità scritta; l’intro; i documenti e le licenze; i
  flussi di GitHub e la copia delle voci; il motore audio e i salvataggi (una sessione parallela, riletta e riprovata);
  il ponte e il collaudo. Le prove: 166 in node, 134 in Rust, 20 percorsi di collaudo (erano 17), le 20 partite nel
  motore audio. **Niente è stato guardato né ascoltato nell’eseguibile, e niente è in una beta.**
- **Le tre medie della storia sono applicate** (M22, M23, M24: «Sì, applicale», 24 novembre; documento 37, §9, in
  fondo): i segni della fuga non escono più dentro la Santa Maria; le tre chiavi in qualunque ordine; «Est» nel
  santuario durante la fuga. Nessuna sigla del copione di William si è spostata; le prese sono 611, il PDF e il
  rapporto per Leonardo sono rifatti (`doppiaggio/william/`) e **vanno mandati a Leonardo** al posto di quelli del
  21 novembre.
- **Che cosa aspetta lui** (in fondo al §9 del documento 37): le quattro frasi dei `.fav` ancora da studiare (le
  sette pronte sono applicate dal 25 novembre, qui sopra); le scelte **L8, L12, L26, L31**; le tre impostazioni del repository su GitHub (gli avvisi sulle
  dipendenze, la scansione dei segreti, la protezione dei push) e la sua descrizione, che dice ancora «FAVELLA 1».
- ~~Da decidere con lui: una beta 16, e se rifare la demo~~: decisi il 25 novembre (la beta sì, pubblicata; la demo
  no).
- **Aperte, sue parole del 24 novembre**: la revisione estetica dell’interfaccia (individuare, non fare); il finale,
  «seriamente ma non ora»; gli effetti e i suoni d’ambiente da rifare con ElevenLabs; un brano audio fra i media da
  regalare, «ci penseremo poi».

## Prima (21 novembre 2026)

- **21 novembre 2026, poi: la demo è pubblica** (documento 42, §6): release `demo-atto-1` su GitHub, articolo di lancio e
  pulsanti sul sito thesantamaria.it (v1.1.12). Dopo una consegna di Leonardo, se si vuole aggiornare la demo:
  `configura.py`, le due build, `gh release upload demo-atto-1 … --clobber`.
- **21 novembre 2026: la demo dell’atto I** (documento 42), chiesta dall’autore per Leonardo e forse per il sito:
  Windows (installatore) e Linux (AppImage) in `consegne/Demo atto I 2026-11-21/`, provate con la prova dei
  salvataggi; da giocare dall’autore. Le prese a oggi: 138 (22,8 %), l’atto I completo.

## Prima (20 novembre 2026)

- **20 novembre 2026, alla chiusura.** Fatto dal 19: le 101 cifre di Kira nel gioco (`0691cd2`), `SM-056` approvata
  all’ascolto, le 26 prese dell’atto II (`IN-003`…`IN-036`) nel gioco: 126 prese, il 20,7 % senza `IN-013`, da
  rifare («dalla grana», `DA_RIFARE` in `copione_pdf.py`). Per Leonardo: il copione (479 prese) e il rapporto di una
  pagina (`strumenti/audio/rapporto_william_pdf.py`, `doppiaggio/william/resoconti/`), approvato dall’autore («ok
  così»). Alla prossima consegna: copiare in `consegne/`, controllo (formato + Whisper), `voce_william.py`,
  `copione_pdf.py`, `rapporto_william_pdf.py`; togliere da `DA_RIFARE` le prese rifatte.

- **19 novembre 2026: le prese del 19 novembre e la cifra dell’aria alla voce della tuta** (documento 41, §5;
  documento 35, §11). Nel gioco cento prese di William (24 nuove, `SM-062` e `SM-056` rifatta). La cifra dell’aria
  non è più di William: nei `.fav` è la scritta «ARIA [aria]%» (33 frasi, approvate dall’autore), la legge Kira; il
  copione per Leonardo ha soltanto le prese da registrare (504) e la firma «doppia vu, ti». **Restano due cose
  dell’autore**: ascoltare `SM-056` (`consegne/Ascolto SM-056 2026-11-19/`: la firma, e un piccolo suono prima di
  «novantasei anni») e generare con Kira `doppiaggio/servizio/servizio-nuove.txt` (le 101 cifre, circa quattro
  minuti e mezzo); poi taglio io con `taglia_servizio.py … --nuove` e aggiungo i file al motore
  (`musica_file.rs`, come le righe del registro in `222f881`). Il PDF nuovo va mandato a Leonardo.

## Prima (16 novembre 2026)

- **16 novembre 2026, alla chiusura: la beta 15 è confermata, e c’è una cosa da fare per prima.** L’autore, giocata
  la beta 15: «Ok, tutto confermato. Funziona tutto, niente da segnalare. L’intro va bene, ora ha abbastanza varietà
  per far seguire il racconto senza restare solo su una immagine. Belli gli effetti di luce. Per ora stiamo bene
  così. Alla prossima sessione.» E poi, con una schermata del menu: **«Voglio però che ti appunti il fatto che è
  tornato il cerchio verde intorno alle voci interattive del menu e NON DEVONO ESSERCI.»** Nella schermata l’anello
  verde sta intorno a «Continua», la prima voce. **È la prima cosa della prossima sessione.** Quello che ho visto,
  senza toccare niente: è l’anello generale della tastiera (`app/src/stile/base.css`, `.tema :focus-visible`); il
  menu mette il fuoco sulla prima voce con `focus({ focusVisible: false })` (`app/src/menu/Menu.tsx`), e
  nell’eseguibile evidentemente non basta (la mia ipotesi: dopo un tasto premuto sul cartello dell’avvio o sulla
  dichiarazione). La correzione da proporgli: nessun contorno sulle voci del menu, mai (il menu ha già il suo segno,
  il filo che si accende accanto alla voce), e lo stesso controllo sugli altri elenchi (la pausa, i pannelli, le
  risposte dei dialoghi); da verificare nell’eseguibile. Era già stato tolto una volta (19 ottobre 2026): è un
  ritorno. **Restano aperte le tre domande sulle prese di Leonardo** (SM-018, SM-031, SM-030, qui sotto): non ha
  ancora risposto.

- **16 novembre 2026, pomeriggio: le correzioni dopo la revisione** (documento 09, §20). L’autore: «applica tutto con
  qualità secondo le tue indicazioni». Fatto: il tema di Alirio in tre passaggi, mai due insieme, con il punto forte
  sul titolo e la musica fino al gioco; via il «re» del reattore da tutta l’intro; le fiamme dei reattori lunghe e
  visibili di fianco; il fascio del faro largo quanto la lente, la lente con il suo bagliore; il riflesso
  dell’obiettivo (la striscia dalle luci forti: lo ha chiesto lui vedendo i fotogrammi, «flare o effetti di
  luminescenza realistici»); i materiali da vicino; le camere (il margine con la nave grande il doppio, il
  passaggio con la Via Lattea, i due dettagli ripresi da capo, con carrello e pulviscolo); il titolo e il libro
  senza sovrapposizione; la voce di servizio al livello di William. **Dodici prese nuove di Leonardo** nel gioco
  (26 in tutto; documento 41, §5). **Nella beta 15**, pubblicata lo stesso pomeriggio sul suo «Sì, pubblicala». **Alla prossima: le sue note sulla beta 15.** **Da dirgli**: due
  parole delle prese da far sentire (SM-018 «ferma» o «firma»; SM-031 «scansione» o «canzone»); SM-030 (la
  scansione lunga): Leonardo ha letto in una presa sola le tre parti di William, e la voce del computer arriva dopo,
  tutta insieme (tenerla così, o chiedergli tre prese?). **Limiti**: il suono è misurato, non ascoltato; il
  movimento visto a fotogrammi fermi.

- **16 novembre 2026, dopo la beta 14: la revisione della cinematica** (documento 09, §19: le sue parole, le
  quattro segnalazioni con la diagnosi, e altri nove punti che non tornano). Ha chiesto di individuare tutto
  «prima di fare qualcosa»: **niente è cambiato nel codice, aspetta le sue decisioni.** Le diagnosi: sotto il tema
  di Alirio suonano una seconda copia del tema stesso (49 s, errore mio) e il «re» sintetizzato del reattore; il
  tema finisce a 4:14 e lui lo vuole fino al gioco (proposta: tre passaggi, mai due insieme, via il «re»
  dall’intro); il fascio del faro nasce da un punto (deve nascere largo quanto la lente); la voce di servizio è
  5 dB sotto William; le fiamme dei reattori si vedono solo da dietro. **Si riparte dalle sue risposte.**

- **16 novembre 2026, di giorno: le note dell’autore sulla beta 13** (documento 09, §18, con le sue parole punto per
  punto). Fatto: all’avvio il **cartello fermo** (Runtime Multimedia e Favella1, i marchi fermi su nero; i loghi
  animati solo prima dell’intro); il **logo nero** all’inizio della cinematica (la preparazione dell’intro gli
  cadeva sopra: ora i loghi aspettano); la **«cupola nera» sul muso** (non un’ombra: il piano vicino della camera
  tagliava la nave; trovata con il parallelepipedo che ha suggerito lui, scatti in `consegne/Ombra sul muso
  2026-11-16/`); il **passaggio** con Yusuf (la nave accanto alla camera, reattori accesi, altro cielo); i **due
  dettagli** in F (il radar che gira, il faro che cerca, davanti al muro nero del relitto: i pezzi si muovono
  davvero, la nave riesportata da Blender con il numero dei pezzi); il **quadro largo** che torna per «La vedo
  pulsare» e si allarga fino al titolo, il **libro** a ridosso del titolo; **Elio** «voce TTS di Google»; la **voce
  di William** nel gioco 4 dB più alta (documento 41). Le prese di Leo nella cartella Download sono tutte nel
  gioco; `intro2.wav` è archiviata come materiale storico. **Nella beta 14**, pubblicata su sua richiesta senza
  filmato. **Le scelte mie da dirgli** (09, §18.8): il quadro largo torna per «La vedo pulsare» e non al titolo;
  niente suono per il passaggio e i dettagli; il cartello muto. **Alla prossima: le sue note sulla beta 14.**
- **16 novembre 2026, a notte: la voce di William nel gioco** (documento 41: lì il Viaggiatore studiato, come è fatto
  qui, le scelte mie e le prove). L’autore: «Sì, costruiscila». Fatto: le prese di Leonardo entrano nel gioco con
  `strumenti/audio/voce_william.py` (dalla cartella `doppiaggio/william/consegne/`); il ponte le trova nel testo a
  schermo e manda l’evento «racconto»; il motore audio ha un lettore suo (`mondo/racconto.rs`), e le altre voci
  aspettano William; un comando o un tasto lo fanno tacere, F2 lo ridice, Esc lo zittisce; le risposte dei dialoghi
  le dice passandoci sopra con il mouse; nelle opzioni «Voce di William: recitata / nessuna». Le prese sono
  quattordici, la plancia (`SM-001`…`SM-014`). L’ascolto dell’inizio di una partita, reso dal motore del gioco:
  `consegne/Ascolto voce di William 2026-11-16/`. **Le scelte mie da dirgli** (41, §3): la musica non scende sotto
  William (la sua regola del 2 novembre, non quella del Viaggiatore); fra due prese 0,55 s. **Nella beta 13**,
  pubblicata la stessa notte su sua richiesta, insieme all’intro con William e Yusuf e ai titoli di testa nuovi.
  **Alla prossima: le sue note sulla beta 13** (la voce nel gioco, l’intro), le tre parole delle prese da fargli
  sentire (41, §5), e le prese nuove di Leonardo quando arrivano (si copiano in `consegne/` e si lancia lo strumento).

- **15 novembre 2026, a notte: William e Yusuf nell’intro, e i titoli di testa con la tipografia del poster**
  (documento 09, §17: lì stanno le sue disposizioni parola per parola e quello che è stato fatto). Leonardo ha
  mandato il registro di bordo (la versione scritta e detta, che chiude con «W. T.»; `intro.wav`; c’è anche una
  seconda versione, `intro2.wav`, archiviata come materiale storico il 16 novembre in `audio/sorgenti/voce/`), e l’autore ha deciso il montaggio: il registro parte quando il nero
  con la luce verde è diventato lo spazio; subito dopo un beep di registrazione e il messaggio di Yusuf, in più
  pezzi con il beep in mezzo, dalla radio; «il resto tutto uguale». I crediti: Leonardo al posto del libro,
  «Simone Pizzi è Yusuf» (senza dire che la voce è clonata), la voce di L.V. quando L.V. ricomincia, il libro
  dopo il titolo; e la tipografia del poster per i titoli di testa e per il titolo. **Fatto tutto**, con le
  prove (145 in node, 107 in Rust). L’intro dura 4:49 (era 3:24).
  **Le scelte mie, che deve giudicare** (09, §17.2): la scena nello spazio dura 84 secondi, con le due voci
  tutte lì; «Ho firmato tutte le carte… Ho insistito io» apre la seconda parte di L.V.; il tema, che dura
  1:52, ricomincia da capo venti secondi prima della plancia; l’attore digitale di L.V. è scritto «ELIO»; il
  libro dopo il titolo è un cartello a sé, dove stava il titolo; il beep è una nota sola (un si), e dopo
  l’ultimo pezzo di Yusuf non c’è (la radio si chiude e basta). Nella dichiarazione d’apertura una frase in
  più: «William, nell’intro, ha la voce dell’attore Leonardo Tomassetti». La voce di Leonardo nei registri è
  scritta «fuori dalla licenza libera del gioco» finché l’autore non dice altro.
  **Non l’ha ancora visto né sentito**: il filmato è `consegne/Filmato intro 2026-11-15/Il Relitto Silente -
  intro con William e Yusuf.mp4`. Non è in una beta. **Alla prossima: le sue note sul filmato.**
- **15 novembre 2026: le prese di Leonardo per il gioco, e come deve funzionare il parlato.** L’autore: «ma
  non ti avevo già mandato dei file di Leo? perché non sono integrati? Il modo in cui l’audio del parlato e
  dei dialoghi deve funzionare è esattamente come abbiamo fatto ne Il Viaggiatore»; e ne manderà altre. Le
  prese arrivate sono **quattordici** (`SM-001`…`SM-014`, tutta la plancia; le prime quattro rimandate con i
  picchi sotto −3 dB, come gli era stato chiesto; 16 bit), in `doppiaggio/william/consegne/` (fuori da git;
  quelle del 13 in `2026-11-13/`), controllate (`controllo-2026-11-15.json`): testo fedele; tre parole da far
  sentire all’autore (SM-011 «nel rosso» sentito «del rosso»; SM-014 «lo faccio correre» sentito «scorrere»;
  in SM-001 Whisper sente un «ebbe» in più dopo «servirebbe»). **Nel gioco dal 16 novembre** (vedi sopra; prima il gioco non
  aveva un lettore per la voce di William). Va costruito sul modello del Viaggiatore
  (`C:\Users\Utente\Documents\GitHub\IlViaggiatore`: `app/src/gioco/voce.ts`, `parti.ts`,
  `components/ViaggiatorePlayer.tsx`, `gioco/musica.ts`; il progetto è in `pre-produzione/08-doppiaggio-tts.md`):
  il testo del turno compare tutto e la voce parte da sola con lui; le parti si ritrovano dal testo stampato
  (il racconto è del narratore, le «» del personaggio, le parentesi della voce di servizio), in fila
  nell’ordine del testo, 0,3 s fra le frasi e 0,55 fra le righe; al primo tasto o comando la voce tace di
  colpo e il testo resta; Esc, se parla, la zittisce soltanto; F2 la ridice; le scelte dei dialoghi le legge
  il narratore quando il mouse ci si ferma un terzo di secondo, mai sopra chi sta parlando; una riga senza
  file resta muta; un modo «voce recitata / nessuna / lettore di schermo». Qui il copione dice già quale presa
  è quale testo (`doppiaggio/william/copione.json`), e le altre voci (la nave, l’Anziano, Yusuf, la voce di
  servizio) ci sono già, in fila nel motore audio; i file di William sono 604 e non possono essere voci fisse
  del lettore (`Pezzo` in `musica_file.rs` è un elenco chiuso): serve un lettore per nome di file. **Una cosa
  da chiedergli prima**: nel Viaggiatore la musica scende di 6 dB sotto la voce; qui il 2 novembre ha chiesto
  musica ferma e più bassa, senza salire e scendere («fa troppo radio»): quale delle due.
- **14 novembre 2026, sera: il registro di bordo di William e il messaggio di Yusuf** (in pausa quella sera;
  **deciso e fatto il 15**, vedi sopra: Leonardo ha registrato la versione B). L’autore vuole
  nell’intro, dove oggi in B c’è «Ho firmato tutte le carte… Ho insistito io» (che andrà più avanti), un registro
  di bordo detto da William; **il posto e il montaggio li decide lui: non toccare la scaletta finché non lo dice**.
  Il testo è scritto e quasi approvato (sua correzione: «il giorno che smetterà, mi preoccuperò»); due versioni,
  A (detto a voce) e B (scritto sul registro di carta del gioco e detto ad alta voce, chiude con «Settimana sei.
  Stiva vuota. Nessun contatto. W. T.»): **la scelta fra A e B è ancora sua**. Lo registrerà Leonardo; l’autore
  torna quando Leonardo gli ha mandato la presa. Corretto il cognome nei titoli di testa: «Eriksonn» (7c2f928).
  Il messaggio di Yusuf (segreteria, voce clonata dell’autore, 34,5 s) è fatto e approvato, **da tenere da parte**
  finché non decide dove va: documento 35, §12. Nel libro e nel gioco Yusuf dice «William», mai «Will».

- **14 novembre 2026, nella notte: il modello della Santa Maria, cominciato** (documento 40). L’autore:
  «continuiamo il lavoro?». Fatti in una sessione **la forma** (lo scafo e 160 pezzi, costruiti in Blender da
  `strumenti/nave/modello.py` a partire da `misure.py`: 80 × 13 × 12 metri misurati sul modello, una pelle
  chiusa) e **una prima superficie** (`superficie.py` dipinge la tessitura dello scafo sulla scheda 05B: i corsi
  di lamiere con giunte e rivetti, le toppe di metalli diversi, la fascia scura in basso con la matricola a
  stencil, le fasce arancioni intorno ai due portelli; `pelle.py` dice dove cade ogni punto). In più, in
  rilievo, i particolari che nessuna tavola dice: sei botole e due corrimano sul dorso, un condotto per
  fianco, le griglie della sala macchine, i pioli dall’uscita al dorso. **Sono proposte**: l’elenco è nel
  documento 40. I due fogli (`progettazione/40-modello/foglio-1-la-forma.jpg`, `foglio-2-la-superficie.jpg`)
  gli sono stati mandati durante il lavoro. **Le sue note** (14 novembre): «Di base direi che ci siamo. In
  fondo una nave spaziale mercantile non deve avere ali o tocchi esotici […] può anche essere solo un tubo.
  Cercherei di mettere qualche oggetto sullo scafo, manca un punto da dove lanciare arpioni d’aggancio, dei
  radar o una griglia di sensori e poi degli attacchi per l’attracco ai moli spaziali. La texture mi piace […]
  la superficie deve dimostrare oltre 90 anni di attività ma diciamo che sono soddisfatto». **Fatto lo stesso
  giorno** (terzo foglio, `foglio-3-i-pezzi-e-gli-anni.jpg`): il lanciarpioni (un mento sotto il muso, i due
  tubi, i tamburi del cavo), i sensori (una griglia in piedi sul dorso, un pannello per guancia del muso), i
  quattro attacchi d’ormeggio sul fianco sinistro; e la superficie invecchiata (lamiere imbarcate,
  ammaccature, saldature, perdite, antiruggine, il muso sabbiato, la poppa cotta). I tre pezzi sono anche
  nella tabella e nelle tavole del documento 39, ridisegnate. **Il terzo foglio è approvato** («Sì, vai avanti»).
  Poi una sua domanda, **aperta**: «non conviene fare il render delle animazioni della nave direttamente in
  Blender e poi applicarle con l’uso di un canale alpha?». Tre strade (documento 40, in fondo): le foto ferme
  con le luci separate; il filmato da Blender con la trasparenza (la sua idea); la nave vera caricata nella
  scena dell’intro e disegnata dal vivo (la mia raccomandazione: niente da tenere a tempo, nitida a ogni
  misura, leggera). **Ha scelto: «Nave vera dal vivo».** **Fatta lo stesso giorno** (documento 40, «Il quarto
  passo»; documento 09, §15): il motore dell’intro carica il modello (`app/public/intro/nave/`, 2,4 MB) e lo
  disegna dal vivo, con la luce di un sole per ripresa, le ombre, le luci nei loro punti (l’oblò, i fanali,
  l’uscita, il faro) e la spinta dei quattro scarichi; un fotogramma non costa più di prima. Mentre lavoravo
  ha chiesto: «dovremmo fare un effetto di spegnimento dei reattori, per una questione di realismo la nave
  continuerà comunque ad avvicinarsi per inerzia»: **fatto** (nella scena da dietro la fiamma si accorcia e
  sparisce nei primi tre secondi, resta la brace; la nave non rallenta). Due decisioni tecniche mie: la
  macchina è più vicina alla nave nelle due scene (la nave vera è lunga e sottile); tempi e fine della scala
  identici. I fogli 4 e 5 gli sono stati mandati: **approvata** («Sì, va bene»), sapendo che la nave vera è
  più nuda della foto di prima. **Poi il suono dello spegnimento** (documento 40): il re del reattore resta
  quando la scena esce dalla nave e muore con la fiamma, con lo scatto dell’interruttore, due colpi sordi e
  tre tic di lamiera che si raffredda; l’ascolto è in `consegne/Ascolto reattori 2026-11-14/`. **Non l’ha
  ancora sentito, e nell’eseguibile la nave non è ancora vista.**
  Quello che non va, detto nel
  documento: la sagoma è semplice, come vuole la scheda 05B («I pannelli solari sono la sola cosa che rompe la
  sagoma»), ma di lontano è un tubo, e gli still di oggi hanno casse e sovrastrutture che qui non ci sono (se
  gli sembra nuda: altri particolari piccoli sulla pelle, non volumi nuovi); la luce delle viste è da studio. **Alla prossima**: una beta (la 12) perché veda la nave vera nel gioco e senta lo
  spegnimento dei reattori: serve il suo sì per pubblicarla; poi le sue note. L’intro del gioco è
  cambiata (la nave); non è in una beta. **Prima della beta ha chiesto un filmato intero dell’intro**
  («in modo da poterla vedere e ascoltare mettendo in pausa per prendere appunti su una versione finale»,
  14 novembre): fatto con `strumenti/intro/filma.mjs` (1920 × 1080, 30 fotogrammi al secondo, il suono del
  motore del gioco, con la voce di L.V.), in `consegne/Filmato intro 2026-11-14/` (fuori da git); il minuto e
  il secondo del filmato sono quelli dell’intro, e negli ultimi secondi manca lo schermo di gioco sotto.
  **I suoi appunti sono arrivati lo stesso giorno: «Cinematica d’apertura, scelte definitive»** (documento 09,
  §16, dove stanno una per una): una tipografia dei titoli di testa; sei crediti (tre cartelli nel nero, tre
  in sovrimpressione); il cursore che scrive, con il suo suono; il faro che illumina davanti; il titolo con
  un colore e uno scioglimento nuovi e senza il suono delle lettere; tutto nel formato largo, loghi compresi;
  una pellicola unica su loghi e intro. **Fatte tutte**, con le prove; l’intro dura 3:24. **Non le ha ancora
  viste né sentite**: il filmato nuovo è `consegne/Filmato intro 2026-11-14/Il Relitto Silente - intro con i
  titoli di testa.mp4`. **Il suo giudizio sul filmato nuovo, lo stesso giorno: «L’intro è quasi perfetta […] Per il resto per ora è
  perfetta».** Tre correzioni, fatte (documento 09, §16.9): i loghi passano anche subito prima dell’intro; allo
  spegnimento dei reattori nessun suono («meglio non mettere niente»: se trova suoni di scandaglio o di eco radar
  li porta lui); i glifi del titolo si sciolgono in silenzio. Il credito di Leonardo non l’ha toccato: resta.
  **La beta 12 è pubblicata** (su sua richiesta, senza rifare il filmato). **Alla prossima: le sue note sulla
  beta 12 giocata**; poi il resto di questo prompt. **Il titolo del libro è deciso: «Dal Registro della Santa Maria», dappertutto**
  (menu, titoli di coda, riconoscimenti, copertine: «Una storia tratta dal libro *Dal Registro della Santa
  Maria*»; la copertina dell’anteprima su GitHub va ricaricata a mano dalle impostazioni del repository, se
  la vuole aggiornata). Il filmato si rifà in un quarto d’ora (`strumenti/intro/LEGGIMI.md`).
- **13 novembre 2026, mattina: le prime prese di Leonardo.** Sono arrivate `sm-001.wav`…`sm-004.wav`, le
  quattro descrizioni della plancia. Controllate: il testo è quello del copione, parola per parola (Whisper
  scrive «cucetta», ma l’autore ha ascoltato: «cuccetta va bene»; con le doppie Whisper sbaglia, non si
  segnala più); circa due parole al secondo; la stanza fra −75 e −80 dBFS; un secondo di silenzio prima e
  dopo. Due note tecniche, scritte in un messaggio che l’autore gira a Leonardo: i picchi troppo alti
  (SM-002 a −0,9 dBFS, SM-003 e SM-004 toccano lo zero; il copione chiede mai sopra −3) e 16 bit invece di 24.
  Le quattro prese non si rifanno. Stanno in `doppiaggio/william/consegne/` (fuori da git: le 604 prese
  peseranno circa 1,5 GB). **Non sono ancora nel gioco.**
- **13 novembre 2026: l’estetica della cinematica d’apertura, cominciata** (documento 09, §14). L’autore:
  «ora se non erro dovevamo far lavorare Fable 5.2 alla cinematica»; e il confine: tempi e sceneggiatura non
  cambiano, «se non per tua decisione tecnica»; quello che restava da fare nell’intro dal 30 ottobre
  riguarda «i testi o i titoli di testa», e si vedrà dopo. Guardata scena per scena (i fotogrammi di
  com’era sono in `consegne/Cinematica 2026-11-13 - com'è oggi/`). **Fatto il cielo**: la Via Lattea fredda
  delle copertine, le stelle con grandezze vere, il fondo blu notte che stacca il fuso nero, il bagliore solo
  dalle luci; calcolato una volta sola, e un fotogramma dello spazio costa da tre a cinque volte meno.
  **Approvato dalle immagini** a fine sessione («è molto buono e quindi va bene»); nell’eseguibile non l’ha
  ancora visto, e non è in una beta. Il punto «il relitto come materia» è
  ritirato (il testo lo vuole nero assoluto).
- **La Santa Maria è ferma, in attesa di un modello.** L’autore ha chiesto la spinta dei reattori di poppa
  («se si può metterei un effetto di propulsione dai reattori che si vedono dietro») e poi, mentre la
  preparavo: «credo che la Santa Maria abbia gravi problemi di coerenza. Sto pensando se possa valere la pena
  rifarla in Blender con MCP di Claude Code. Se secondo te può valere la pena fermiamoci un attimo e ci
  ritorniamo con il modello». Gli ho detto di sì: i due still (`prua.webp`, `poppa.webp`) sono due navi
  diverse nei particolari, e sono immagini piatte con la luce già dentro. **Blender 5.2.4 LTS è installato**
  («Sì, prepara tu»; `%LOCALAPPDATA%\Programs\Blender\5.2.4\`, il pacchetto ufficiale, firma verificata) e
  **provato**: disegna senza finestra, con la scheda video. **Il collegamento MCP non c’è**: il controllo di
  sicurezza della sessione non mi ha lasciato eseguire né registrare `mcp-for-blender` (codice di terzi), e
  non si aggira; i tre comandi che può lanciare lui sono nel documento 09, §14. Non serve per lavorare:
  Blender si guida con script del progetto.
- **La nave va progettata, e la scheda c’è già.** L’autore: «Non lo so quale è l’immagine vera della Santa
  Maria […] Forse potrebbe essere ideale progettarla proprio, disegnare delle schematiche». Nel progetto del
  seguito ci sono la scheda canonica dello scafo (`05B_SchedaNaveEsterno.md`, ratificata da lui il 31 agosto
  2026), la tavola approvata (`turnaround_approvato_2026-09-01.png`) e la mappa degli interni
  (`05_MappaNaveSantaMaria.md`). Manca la geometria, e **i due giochi non raccontano la stessa pianta** (nel
  Relitto la sala macchine è sotto la stiva; nel seguito è sullo stesso ponte). La proposta, nel documento
  09, §14: la scheda unica con le contraddizioni da sciogliere, poi le schematiche, poi il modello fatto da
  script. L’autore: «Sì, comincia». **Il primo passo è fatto: la scheda unica** (`38-la-santa-maria.md`, con lo
  schizzo `38-la-santa-maria-schizzo.png`, disegnato da `strumenti/nave/schizzo.py`): quello su cui i due
  giochi sono d’accordo, la nave in ognuno dei due, le immagini, e **otto contraddizioni, ognuna con una
  proposta** (N1 un ponte solo, con la sala macchine più in basso; N2 un solo oblò tondo a prua, niente muso
  vetrato; N3 la poppa dello still, quattro scarichi in due coppie, e dentro il reattore con i due motori; N4
  un’uscita sola, a poppa sul fianco destro; N5 la nave affiancata al relitto sul fianco destro; N6 l’oblò
  piccolo della cuccetta resta; N7 il corridoio c’è, e il Relitto non lo nomina; N8 80 × 13 × 12 metri). Le
  proposte non chiedono di cambiare il testo di nessuno dei due giochi. **Le ha approvate tutte** («Sì,
  tutte», 13 novembre): valgono come canone della nave per i due giochi. **Il secondo passo è cominciato: le
  schematiche, prima stesura** (`39-schematiche-della-santa-maria.md`; tre tavole in
  `progettazione/39-schematiche/`: fuori, dentro, sotto e di traverso), disegnate da
  `strumenti/nave/schematiche.py` a partire da `strumenti/nave/misure.py`, l’unica tabella delle misure, la
  stessa che costruirà il modello. Il documento 39 dice che cosa viene dalle decisioni, che cosa dai testi e
  che cosa è inventato lì (il passaggio di servizio lungo il fianco destro, i locali senza nome, la forma del
  muso, dove stanno faro, radar, antenna e arpioni, la pedana del portello d’uscita). **Le tavole sono
  approvate**, con le parti inventate («Sì vanno benissimo ma facciamo una pausa», 13 novembre): la sessione
  si è fermata qui. **Alla prossima: il terzo passo, il modello in Blender** (5.2.4 LTS, senza finestra, con
  script del progetto in `strumenti/nave/`, a partire da `misure.py`): prima lo scafo e le sue parti, poi la
  superficie sulla scheda 05B del seguito (le toppe, il fasciame, le staffe), poi le due riprese dell’intro
  (da davanti di tre quarti per B, da poppa per E) con le luci separate (lo scafo, l’oblò d’ambra, i fanali,
  la spinta dei quattro scarichi), messe accanto agli still di oggi perché decida lui; poi il faro e la
  fotografia unica. Chiudendo la sessione ha deciso due cose. **Il cielo nuovo è approvato**, dalle immagini:
  «Il cielo non l’ho visto nel gioco ma dalle immagini è molto buono e quindi va bene» (non è ancora in una
  beta). E **«la nave che stiamo lavorando sarà la nave in tutti i progetti»**: la Santa Maria dei documenti
  38 e 39 è il canone ovunque compaia (questo gioco, il *Mistero della Santa Maria*, il cortometraggio, quello
  che verrà). Il progetto resta in questo repository finché non dice altro; gli altri progetti la prendono da
  qui. «Salva tutto e ci vediamo in una prossima sessione».
- **12 novembre 2026, nella notte: «Havela», l’inno degli alieni** (documento 32, §3.11). L’idea è
  dell’autore (11 novembre): la canzone dei titoli di coda rifatta con ElevenLabs come un inno alla vita
  scritto dagli alieni, in una lingua inventata. Ha scelto «la morbida» fra due lingue, e ha chiesto una
  versione sola, senza prove. È generata (2:58, `audio/musica-ia/CT/originali/CT-02-havela.mp3`, fuori da
  git), e lui l’ha ascoltata: «il brano è molto bello. Tienilo ma non sostituirlo a quello che c’è ora nei
  titoli di coda. Domani ti dico cosa ne faremo». **Nel gioco non è cambiato niente**: i titoli hanno ancora
  «Voice in the Deep». **Deciso il 13 novembre** (documento 32, §3.12): «Havela» di ElevenLabs è nel gioco come «Ascolta il canto»,
  nel colloquio con l’Anziano (beta.11), e i titoli restano com’erano; la versione di Suno resta da parte.
  Allora la nota era: chiedergli che cosa farne, e non proporre
  di metterla nei titoli. Dei suoi 7.000 crediti ElevenLabs il connettore ne ha segnati 2.670. Prima di
  chiudere ha chiesto lo stile, il testo e il titolo per provarla lui in Suno V6 (32, §3.11, in fondo), e
  l’ha portata subito (4:03, `CT-03-havela-suno.mp3`, accanto all’altra; misurata, nel registro): «dura più
  di 4 minuti ma poi quando saranno finiti i titoli la sfumiamo. Anche questa, che è bellissima, tienila da
  parte, domani decideremo il futuro di questi brani». **Le versioni da parte sono due**, e decide lui.
- **11 novembre 2026, seconda sessione: la revisione globale** (documento 37, chiesta dall’autore: «criticità
  gravissime, gravi, medie e lievi»). Nessuna gravissima; **3 gravi**, 26 medie, 40 lievi. Le gravi: dopo una
  «Nuova partita» spariscono dallo schermo «diario» e «menu» (il foglio di stile dell’intro vale per tutta la
  pagina; in tutte le beta); «La prima nota» riconosciuta in stiva è registrata come «Vivi» (una riga del ponte);
  il congedo dell’Anziano si può disfare, e nella fuga gli si può riparlare da capo (tocca `ponte.fav`: decide
  lui). Le correzioni le sceglie l’autore, lotto per lotto (documento 37, §8; il registro è il §9). **Le tre
  gravi sono corrette** lo stesso giorno, ognuna con la sua prova: G1 e G2 («Sì, correggile»; commit `d5ca287` e
  `39f6f4a`) e G3 (`2a089d7`), con la proposta che l’autore ha approvato («Procedi»): nessuna frase cambiata né
  aggiunta in `ponte.fav`; la fuga comincia al gesto «[Chiudi gli occhi e lascia andare.]», e il ponte tiene lo
  schermo e il suono com’erano fino a che William apre gli occhi; chi parla all’Anziano nella fuga legge «Non c’è
  più. La sua luce è dentro il seme.»; a occhi chiusi il pulsante «Chiudi la conversazione» non c’è. I percorsi del
  collaudo sono 17. Non sono ancora in una beta, e nell’eseguibile vanno ancora guardate (una partita nuova:
  «diario» e «menu» in alto; il congedo dell’Anziano).
  Lo stesso giorno l’autore ha detto che la musica di Alirio Bruni è un dono al progetto, con libertà d’uso: va
  scritto nei registri delle licenze (37, L26).
- **11 novembre 2026: il punto della situazione** (documento 36, chiesto dall’autore: tutto quello che è fatto e
  tutto quello che resta). Trovato rileggendo: **le prove su GitHub sono rosse** dai commit `34c936d` e `222f881`
  (7 novembre). `collaudo/eventi.py` importa `strumenti/audio/taglia_servizio.py`, che importa numpy, e `prove.yml`
  non lo installa. **Corretto lo stesso giorno** (`b62dbaf`, «Sì, correggile»): `nome_file` sta in
  `voce_servizio.py`, che usa soltanto la libreria standard; le prove su GitHub sono di nuovo verdi, e la beta 11 si
  può costruire.
- **La versione** pubblicata è la **0.2.5-beta.13** (16 novembre 2026, a notte: la voce di William nel gioco, l’intro con William e Yusuf, i titoli di testa nuovi; il canale `aggiornamenti-prova` la serve). Prima, la **0.2.5-beta.12** (14 novembre 2026: la cinematica d’apertura rifatta, cioè la nave vera, i titoli di testa, la pellicola, i loghi nel formato largo e di nuovo prima dell’intro, il titolo nuovo, il faro frontale; e il titolo del libro «Dal Registro della Santa Maria»), una pre-release nel canale di prova. Prima, la **0.2.5-beta.11** (13 novembre 2026: i quattro momenti animati, il suono della mappa, il cielo dell’intro, il computer di bordo, le correzioni della revisione 37 e «Ascolta il canto»), una pre-release nel canale di prova
  (`aggiornamenti-prova`), del 7 novembre: la voce di servizio. Prima: la beta.9 (7 novembre: la revisione
  narrativa e tutte le voci registrate), la beta.8 (30 ottobre: la voce di L.V. e il tema della Santa Maria
  nell’intro), la beta.7 (29 ottobre, notte: le scene definitive dell’intro), la beta.6 (29 ottobre: William racconta in prima
  persona, in tutto il gioco), la beta.5 (27 ottobre, la prima con la finestra delle novità).
- **La voce, più avanti.** Il 29 ottobre l’autore ha chiesto quanto lavoro sarebbe per **Leonardo Tomassetti**
  (il William del *Mistero della Santa Maria*) leggere il gioco. Divisione come nel Viaggiatore: Leonardo il
  racconto e le scelte (circa 14.500 parole tolti i doppioni, circa 1 ora e 50 di audio, 6–9 ore di sala,
  contro le circa 5.900 parole di William nel Santa Maria); le altre voci (Yusuf è l’autore, l’Anziano, le echi,
  L.V., le traduzioni) circa 2.300; una voce di servizio con la sintesi per i suggerimenti, le percentuali, i
  referti dello scanner e i messaggi del motore, meno di 1.000. Niente è deciso oltre la prima persona.
  **Rifatti il 7 novembre** (documento 33, RN-H4), dopo la revisione, con lo stesso strumento sui due testi: il
  racconto +4 %, e Leonardo legge anche le incisioni; alla misura del 29 ottobre circa 15.400 parole, 1 ora e 50 –
  2 ore di audio, 6 ore e mezza – 9 ore e mezza di sala. Le altre voci sono tutte registrate (documento 35).
- **L’intro ha le scene definitive** (29 ottobre, seconda sessione: l’autore ha chiesto di portarla «a livello
  top», con un tocco cinematografico, prima delle altre cose; documento 09, §12). La plancia intera a piena
  risoluzione con la vista fuori dal vivo nell’oblò, il cambio di fuoco vero, il radar a fosforo, il faro che cerca,
  i glifi che si tracciano, e la fine che vola nella lente del gioco mentre la partita parte sotto. È nella
  **0.2.5-beta.7**, pubblicata nel canale di prova la notte del 29.
- **La voce di L.V. e il tema della Santa Maria nell’intro** (notte del 29–30 ottobre; documento 09, §13): la voce
  l’ha generata l’autore con la sintesi vocale di Google (la voce «Elio», sul testo di L.V. rivisto e approvato il 30:
  nuovo anche nel prologo di `relitto.fav` e nella scatola nera di `vita.fav`), passata da una trasmittente leggera;
  il tema è «The Santa Maria Theme» di Alirio Bruni (non è musica generata). Statica continua, nessun testo di L.V.
  a schermo mentre parla: c’è solo il nastro della scatola nera, e la sua scritta prima che parli. L’intro dura
  3:02. È nella **0.2.5-beta.8**; l’ascolto è anche in `consegne/Ascolto intro 2026-10-30/`.
- **Le voci con ElevenLabs** (1–2 novembre, documento 32): L.V. resta «Elio»; l’Anziano parla nel gioco con il
  canto del primo contatto e tre battute (non ancora in una beta).
- **La lettura integrale e la valutazione** (3 novembre): la storia raccontata per intero, la valutazione come
  racconto e come gioco, e la roadmap della revisione narrativa (documento 33).
- **Il blocco A della revisione è deciso** (4 novembre; documento 33, §9 e §11): una cronologia privata (arrivo e
  semina circa quattro miliardi di anni fa, un’orbita che ripassa ogni centocinquant’anni); la semina resta un
  dubbio; la persona a cui va il seme appartiene al secondo gioco, e qui non compare; la cuccetta ha una branda
  sola e la plancia una poltrona sola, come nei racconti e nelle immagini; della morale detta resta una frase sola,
  dell’Anziano. Niente è ancora scritto nei `.fav`: si scrive dopo le decisioni.
- **Il blocco B è deciso** (4 novembre; documento 33, §9, e le schede del documento 34): quattordici persone e tre
  testi pubblici; la solennità resta soltanto alla Stele, al fregio, al sostegno, al Custode e all’Anziano; dei
  messaggi «a chi verrà» ne restano cinque; tre crepe (il «domani» del Navarca, l’errore delle teche dello
  xeno-botanico, la voce senza ruolo che non voleva partire); il «Seminare comunque» del capitano manda le navi di
  semina sul terzo pianeta con la nave che muore (l’autore: «è proprio qui che volevo arrivare»).
- **Il blocco C è deciso** (4 novembre; documento 33, §9): l’Anziano dice soltanto quello che William non sa
  (a chi ha letto la Stele: «Piangemmo»); tre gesti nuovi nel colloquio (il sonaglio, il Sintonizzatore, la cifra
  dell’aria); «[Posa il risuonatore.]» restituisce le voci e si vede nella fuga, nel vestibolo delle gole. E una
  regola nuova dell’autore per tutta la revisione: **nessun vincolo tecnico decide** («tutto si riscrive, codice o
  doppiaggio che sia»); le tre battute di ElevenLabs erano prove e si rifanno con nuovi crediti.
- **Il blocco D è deciso** (4 novembre; documento 33, §9): tre chiavi e mappa come sono, con tre fili fra le ali
  (la colpa delle teche che uccise L.V., la versione ufficiale della Stele, la semina); il Nucleo diventa la memoria
  dell’Anziano (la pazienza regala la cosa salvata dall’Archivista); la scelta fra forza e pazienza la vede
  chiunque; nella fuga la nave risponde, e fermarsi per i nomi è una scelta senza suggerimento.
- **Il diario di William** (RN-F7, idea dell’autore del 4 novembre, deciso): la storia fin qui e le cose da fare,
  nella sua voce, mai i gesti che contano; due pagine nuove nel diario che l’app ha già. I punti della revisione sono ora 37.
- **Il blocco E è deciso** (4 novembre; documento 33, §9 e §11, punti 6 e 7): i finali non giudicano più; «Vivi» è
  il finale del racconto e quello da cui parte «Il mistero della Santa Maria», per tutti, con il salvataggio del
  Relitto come dono che cambia i dettagli e mai la premessa (il seme in plancia); la Santa Maria ha 96 anni nel
  Relitto e il Mistero comincia al disarmo, a 99, tre anni dopo; il risveglio comune resta; Yusuf chiama durante la
  fuga; «Due lettere» dice quando a uccidere è il risuonatore.
- **Il blocco F è deciso** (4 novembre; documento 33, §9): l’aria si ritara a tavolino dopo la scrittura, con tre
  partite da principiante scritte da me (il curioso, il frettoloso, lo sperduto) e una regola (il curioso arriva alla
  Grande Porta con le tre chiavi sopra il 30%; ascoltare tutto non si può); le persone vere non sono garantite.
  Tradurre sotto il 18% non costa aria, con una frase di William al cilindro. «La prima nota» si apre anche
  riconoscendo il re in stiva. Dei 41 suggerimenti si toglie il comando soltanto dai due dell’eco della culla. Un
  invito nel bassorilievo e nelle capsule. Una riga alla fine della prima eco delle quattro voci a due strati, e
  una domanda nel diario.
- **Il blocco A è scritto** (5 novembre 2026, approvato dall’autore frase per frase): via i «secoli», la semina
  resta un dubbio nel nodo «sangue», della morale resta solo «Restare è già una risposta», una poltrona e una
  branda sole sulla Santa Maria. Prove tutte verdi; i salvataggi di prima si caricano «ricostruita».
- **Il blocco B è scritto** (5 novembre 2026, approvato voce per voce): la voce senza ruolo è chi non voleva
  partire; lo xeno-botanico ammette l’errore delle teche; lo Scriba parla da artigiano e la sua firma si ferma dove
  comincia il nome; il Custode ha inciso da solo l’ultima riga del fregio; l’Archivista ha salvato una cosa sola,
  e nel Nucleo c’è «qualcosa che la matrice non sa aprire» (la dirà l’Anziano, con il blocco D).
- **Il blocco C è scritto** (5 novembre 2026, approvato frase per frase): l’Anziano dice soltanto quello che
  William non sa («Piangemmo» a chi ha letto la Stele; la pioggia salvata dall’Archivista a chi ha avuto pazienza);
  tre gesti al posto di tre domande; il congedo è un saluto; «[Posa il risuonatore.]» restituisce le voci, che
  si sentono nella fuga e lasciano una riga in «Vivi» e «Mani vuote». La voce registrata del congedo non suona
  più finché non si registra di nuovo; il benvenuto e il Piccolo la tengono. I percorsi del collaudo sono 15.
- **Il blocco D è scritto** (5 novembre 2026, approvato): nell’arca della memoria la scelta fra forza e pazienza
  la vede chiunque (con la corrente il pilastro si sveglia in tre turni, 2 d’aria l’uno; la taglierina apre
  subito); nella fuga la voce dei nomi non ha più il suggerimento, e tace se William sale. Dopo il blocco la
  soluzione più corta finisce al 60%, «tutto» al 19%.
- **Il blocco E è scritto** (5 novembre 2026, approvato): i finali non giudicano più («a nessuno», «cioè
  sempre» e i vent’anni via); Yusuf chiama sullo scafo durante la fuga, e William non risponde (due battute
  da registrare con la voce dell’autore); «Due lettere» ha la sua riga quando uccide il risuonatore.
- **Il testo del blocco F è scritto** (5 novembre 2026, approvato): traduzioni gratis sotto il 18% con la frase
  al cilindro; il re riconosciuto in stiva; via il comando dall’eco della culla; gli inviti nel bassorilievo e
  nelle capsule; la riga dopo la prima eco delle voci a due strati. I percorsi del collaudo sono 16.
- **Il diario di William è fatto** (5 novembre 2026, approvato): nel diario dell’app le pagine «Appunti» (venti
  appunti, la storia fin qui) e «In sospeso» (quello che lo blocca e le sue domande), scritte dal ponte
  (`ponte.py`, `APPUNTI` e `SOSPESI`).
- **La taratura dell’aria è fatta** (5 novembre 2026; documento 33, §12): tre partite da principiante scritte a mano
  (`collaudo/principiante-*.txt`) e, dall’indicazione dell’autore («la combinazione che rende più verosimile il fatto
  che ce la possano fare»), centinaia di partite verosimili per carattere (`collaudo/verosimili.py`, con
  `collaudo/aria.py`), con la fuga giocata da principianti veri. I costi restano; l’avviso del Ponte scatta sotto il
  55 (prima 45) e c’è un preavviso al 40%. L’autore: «Oggi, più avvisi». Più si ascolta, più si rischia: il curioso
  torna in due partite su tre o quattro su cinque, chi vuole tutto in una su due o meno, chi ascolta poco quasi
  sempre. Il blocco F è finito.
- **Il blocco G è deciso** (5 novembre 2026, punto per punto, contato sul testo riscritto): restano otto antitesi «non
  X: Y» su venticinque, tre «come chi» su sei, tre chiuse secche su sei; via cinque luci di repertorio e nove frasi
  solenni; i motivi ripetuti contati e misurati («mezzo metro», «parte e non torna», «Da solo.», l’«aspettare» dei
  meccanismi). Nessuna frase da riscrivere è in una battuta registrata.
- **Il blocco G è scritto** (5 novembre 2026, approvato: cinquanta frasi): tre sessioni parallele, una per gruppo di
  file, con le skill di prosa, poi l’armonizzazione e il collaudo qui (`progettazione/stile-G/`). L’aria delle partite
  da principiante non cambia.
- **Le otto frasi fatte del G sono scritte** (6 novembre 2026, approvate una per una; documento 33, §9): i globi, i
  pilastri e la loro analisi, il cristallo e il dispositivo medico, la console del Ponte, il segno sulla capsula, le
  punte della porta tonda. Il blocco G è finito: viene il blocco H.
- **L’ultimo lavoro** (6 novembre 2026) è su GitHub, con l’albero pulito e `main` uguale a `origin/main`.
- **Il motore** è Favella1 1.6.1 (documento 29), pubblicata anche su GitHub, PyPI e favella.eu.
- **La revisione totale** (documento 25): i 30 problemi (5 gravi, 10 medi, 15 lievi) sono tutti
  corretti. Delle proposte estetiche sono fatte E1, E5, E6, E9 ed E10.
- **L’interfaccia viva** (documento 30): sono fatti il primo lotto (la grana, la luce della stanza, il
  segnale sui fili, il vetro del casco), i passaggi 2.1–2.5 e la scheda «Grafica», con tre livelli e un
  interruttore per effetto. A gioco fermo la scheda video lavora meno di prima del lotto.

## L’ordine del lavoro (deciso dall’autore il 27 ottobre; il punto 0 il 3 novembre)

0. **La revisione narrativa** (documento 33; l’autore, 3 novembre 2026: «Interverremo fortemente su tutto quello
   che allontana questo gioco da un’opera matura vera»). 37 punti in otto blocchi: A le fondamenta (cronologia,
   quanto dire della semina, William e la persona del racconto, la morale detta ad alta voce), B le voci della
   nave, C l’Anziano, D la struttura, E i finali, F il gioco (con una prova vera dell’aria), G lo stile, H le
   dipendenze (le voci già registrate di L.V. e dell’Anziano, il ponte, il collaudo, i salvataggi). Un blocco per
   sessione, una decisione per volta; poi la scrittura; lo stile per ultimo; una beta sola a lavoro finito. I
   `.fav` si cambiano per i punti che l’autore decide (un’eccezione al congelamento voluta da lui). Il racconto
   originale è la stella polare: William porta via soltanto il seme e lo condivide con una persona sola; Matthew
   è una dedica e non si spiega mai.
   **Il 7 novembre, blocco H** (documento 35): le quindici voci della nave sono disegnate, approvate e **nel
   gioco** (commit `31f4c8a`), con la pausa fra una voce e l’altra che l’autore ha chiesto; L.V. è un nastro
   vecchio che si rovina (approvato); le pause fra le voci approvate («vanno bene»); poi **nel gioco** anche
   tutte le 26 battute dell’Anziano e le 8 di Yusuf (documento 35, §8), e L.V. nella scatola nera della serra
   (§10, approvata: «Va bene»). Fatti anche H2–H6 (documento 33, il registro). **La beta 0.2.5-beta.9 è
   pubblicata** (7 novembre, canale di prova): la revisione narrativa è chiusa. Poi: le sue note sulla beta.9. **La
   voce di servizio** (documento 35, §11) è **nel gioco** dal 7 novembre: «Kira» di Google AI Studio, generata
   dall’autore, tagliata nelle 41 parti (`strumenti/audio/taglia_servizio.py`), in fila con le voci della nave e
   asciutta; l’ascolto (`consegne/Ascolto voce di servizio 2026-11-07/`) approvato: «capolavoro l’audio». Nella
   **0.2.5-beta.11**, pubblicata il 13 novembre nel canale di prova (la beta.10 è del 7). **Il copione di William** per Leonardo è pronto (7 novembre): `doppiaggio/william/`, un PDF di
   111 pagine (125 blocchi con due righe di contesto ciascuno, 605 prese, circa 16.000 parole), fatto da
   `strumenti/audio/copione_william.py` e `copione_pdf.py`; in fondo quattro punti aperti da decidere con l’autore
   (la lettura di TSC-1972, la firma sul registro, chi dice la riga del registro nei finali, la frase delle fasce
   del pilastro con una fascia sola). **Decisi** lo stesso giorno: «millenovecentosettantadue»; la firma «W. T.»;
   la riga del registro la dice la voce di servizio come computer di bordo (quattro parti nuove, `SV-42`…`SV-45`:
   generate dall’autore con Kira, tagliate e **nel gioco** il 7 novembre, documento 35, §11; la riga entra dopo il
   tempo di leggere il finale, 44 s in «Vivi»); la frase delle fasce corretta. **Non ancora in una beta** e non
   ancora ascoltate da lui: l’ascolto è pronto in `consegne/Ascolto computer di bordo 2026-11-07/`.
   *11 novembre:* quell’ascolto metteva in «Vivi» la riga della «Stiva piena» (solo l’ascolto: il gioco è giusto);
   rifatto con i cinque finali, ognuno con la sua riga e il suo ritardo (`consegne/Ascolto computer di bordo
   2026-11-11/`, 5:09), e fatto suonare all’autore («riproduci tu le situazioni»). **Approvato:** «voce computer
   perfetta». Ha chiesto se il respiro sintetizzato che si sente è quello di William: sì, il fiato nel casco del
   motore audio; nell’ascolto dura qualche secondo in più che nel gioco, perché `rendi_echi` non manda il casco tolto
   (nel gioco, al rientro in stiva, il colpo d’aria e il fiato che finisce). Rifare l’ascolto: «No». Se il respiro gli
   suona finto, è fra gli effetti da rifare più avanti (punto 5).
   **La prima sessione dell’11 novembre si è chiusa qui** («fai una verifica finale generale e salva… Poi torno»):
   tutto su GitHub, prove verdi. **La seconda è la revisione globale** (documento 37; vedi «Dove siamo»).
   **Alla prossima:** prima di tutto chiedergli quali altre correzioni del documento 37 fare (le tre gravi sono
   fatte; nella stessa scena del congedo resta M24, che vuole una frase nuova, da proporgli per intero); insieme, le sue note
   sulle beta (dalla 5 alla 10) e quello che resta nell’intro (la M7 del documento 37 può esserne una parte); poi la
   beta 11 (la firma «W. T.», le fasce, il computer di bordo, le tre gravi del documento 37, le altre correzioni scelte, più le sue
   note). Effetti e suoni d’ambiente rifatti, più avanti, quando ne riparla lui.

1. **Le sue note sulle beta, dalla 5 alla 10.** Prima cosa: chiedergli come gli sono sembrate nel gioco vero,
   con il suono, la prima persona, l’intro con la voce di L.V. e le voci registrate, e correggere quello che dice.
2. **Il resto dell’interfaccia** (documento 30). *L’autore, 24 novembre 2026: «Io non avevo chiesto di cambiare
   l’interfaccia, avevo chiesto a Fable di fare una revisione estetica per individuare in cosa, tra animazioni, look e
   quant’altro, potesse essere migliorato». Quello che segue è quindi una lista di proposte da mostrargli, non di
   lavori da fare:*
   - **i momenti con un’animazione loro** (30, §9; l’11 novembre l’autore ha chiesto un’analisi e una proposta
     di miglioramenti estetici): **l’apparizione dell’Anziano è fatta e approvata** («l’animazione è bellissima»,
     e con le parole che compaiono solo alla fine: «perfetto così»), **e anche la sua dissolvenza nel seme**
     («Sì, va bene»); **e la nascita della mappa stellare** (sua idea; rifatta lenta, senza scie e con due galassie: «animazione meravigliosa»), che poi resta nella lente del visore («lavoro eccellente»); **e la nave che si sveglia** quando torna l’energia («Sì, va bene»; 30, §9.5). I quattro momenti sono fatti, e **l’autore li ha guardati nell’eseguibile, con il suono**, la sera dell’11 novembre (30, §9.6): «trovo che questo gioco abbia una componente emotiva importante». Il suo unico appunto, il suono della mappa stellare («in modo delicato», quando si crea l’immagine, e il viaggio), è fatto e approvato la notte stessa, ascoltandolo nell’eseguibile («Sì, va bene»; 30, §9.4). Non sono in una beta. Nello stesso paragrafo
     la lista per l’interfaccia e l’estetica dell’intro;
   - i momenti 2.6–2.9: il cartello d’atto, l’ingresso nella protezione vitale, le crepe della fuga,
     l’ipossia;
   - il lotto 3, le rifiniture;
   - due decisioni sue: E7, la cornice sugli schermi 16:10; E4, la modalità scritta.
3. **L’intro, perfezionata**:
   - **l’estetica, con Fable 5.2** (documento 09, §14; cominciata il 13 novembre): ~~il cielo~~, fatto;
     **il modello della nave è cominciato il 14 novembre** (documento 40: la forma e una prima superficie;
     la forma, i tre pezzi chiesti e gli anni sono approvati; **la nave vera è nell’intro**, disegnata dal
     vivo, con i reattori che si spengono nella scena da dietro; si aspettano le sue note, e va guardata
     nell’eseguibile);
     **la Santa Maria nella luce**, ferma finché non c’è il modello in Blender (l’idea è dell’autore;
     Blender c’è, il collegamento MCP no e non serve; prima il progetto della nave: la scheda unica dai due
     giochi, le schematiche, poi il modello fatto da script, vedi 09, §14; il modello deve essere la nave
     della scheda 05B del seguito: scafo grigio consumato, strisce arancioni, TSC-1972 · SANTA MARIA, i pannelli sui
     fianchi, quattro scarichi a poppa, il faro; dal modello si rendono le due riprese dell’intro, da davanti
     di tre quarti per B e da poppa per E, con la luce dello scafo, delle finestre e dei reattori in immagini
     separate, perché il motore dell’intro le animi; prima di sostituire gli still, il confronto accanto a
     quelli di oggi, e decide lui); poi **il faro** (un cono di luce calda nella polvere, che si perde prima
     del nero) e **una fotografia sola** per tutte le scene;
   - ~~le scene definitive~~: fatte il 29 ottobre (documento 09, §12). Prima cosa, le sue note quando la vede
     nel gioco, con il suono: gli aggiustamenti, i titoli di testa «o altro»;
   - ~~la musica~~: il tema della Santa Maria e la voce di L.V. (§13) prendono il posto di `I-B`, `I-E` e `I-G`
     (documento 22, §5.8), che non servono più, se l’autore conferma.
   - ~~il testo di L.V., rivisto~~: approvato dall’autore il 30 ottobre e applicato, con la voce «Elio» (09, §13).
   - **c’è ancora da fare** (l’autore, 30 ottobre, chiudendo la sessione: «c’è ancora da fare nell’intro. Lo
     faremo prossimamente»). Non ha detto che cosa: chiederglielo, insieme alle note sulla beta.8, prima di
     toccare l’intro. Restano aperti anche i titoli di testa «o altro» e, se conferma, l’addio ai pezzi `I-B`,
     `I-E` e `I-G`. Gli attrezzi: `strumenti/intro/` (la voce, la trascrizione con Whisper, i momenti per
     rendere il suono) e `strumenti/misure/intro_voce.mjs` (l’intro nell’eseguibile, con i livelli del suono).
   - **le voci con ElevenLabs v4** (1° novembre, documento 32): l’autore vorrebbe una voce di qualità per L.V.,
     con la stanchezza, l’affanno e il respiro della fine dell’aria, e un’idea per la voce dell’Anziano. L’analisi
     è fatta (la voce disegnata sana e la fatica nei tag; l’Anziano senza traduttore, senza fiato, con il canto
     sotto); restano le decisioni D-V1–D-V5, a cominciare dalla descrizione della voce di L.V.
     Aggiornamento del 2 novembre: L.V. resta «Elio»; l’Anziano ha la sua voce («Edoardo Straniero») e il canto
     del primo contatto; l’ascolto di prova è in `consegne/Ascolto Anziano 2026-11-02/` (32, §3.4–3.7). Rimandati
     per i crediti: la canzone dei titoli con ElevenLabs (32, §3.8) e l’idea degli effetti sonori (32, §3.9).
     **L’Anziano è nel gioco** (2 novembre, «integra l’anziano che è approvato»; 32, §3.10): il canto al primo
     contatto e la voce nelle tre battute approvate, la musica dei letti 5 dB più bassa e fissa. Non è ancora in una
     beta. Le altre 28 battute restano scritte finché non ci sono i crediti (circa 4.700 per una presa).
     «Voice in the Deep» di Lyria, riascoltata, è approvata di nuovo.
4. **Il finale** (revisione 25, E2): una schermata vera per il finale, invece della casella che scorre.
   L’autore ha detto «una eventuale finale»: si propone, e decide lui. *24 novembre 2026: «il finale è un tema che
   dovremo affrontare seriamente ma non ora».*
5. **Il resto**, dopo:
   - **la canzone dei titoli di coda, rifatta con ElevenLabs** (l’autore, 11 novembre 2026, a notte: «sarebbe
     meraviglioso se rifacessimo la canzone dei titoli di coda con 11labs e il suo connettore magari come se
     fosse una loro canzone, un inno alla vita scritto dagli alieni stessi, con una lingua inventata»). Il
     documento 32, §3.8, la teneva rimandata per i crediti; oggi i titoli hanno «Voice in the Deep» di Lyria.
     **Generata il 12 novembre: «Havela»** (32, §3.11), nella lingua «morbida» scelta da lui. Gli piace
     («il brano è molto bello»), ma **non va al posto di «Voice in the Deep»**: è tenuta da parte, fuori dal
     gioco, e che cosa farne lo dice lui («Domani ti dico cosa ne faremo»). C’è anche la sua versione di
     Suno V6, di 4:03, «bellissima», da parte anche lei («domani decideremo il futuro di questi brani»);
   - **gli effetti e i suoni d’ambiente, rifatti** (l’autore, 7 novembre 2026: «ora teniamo buono questo
     environment sound ma credo che poi fx e suoni vadano rifatti, ma ci penseremo più in là»): dopo il blocco H
     e la beta, se ne riparla con lui (documento 35, §9). *24 novembre 2026: «Effetti sonori e ambientali li
     possiamo rifare da zero con 11labs e il connettore». Prima di generare: un piano stanza per stanza dalla bibbia
     sonora, e il conto dei crediti; si comincia quando lo dice lui;*
   - la colonna sonora ufficiale: le sue sette idee e le decisioni da prendere stanno nel documento 28,
     §1, ancora valide;
   - il logo nel menu (E3), la regola delle immagini (E8), la copertina (D42–D44 del documento 24);
   - **una sessione specifica per i brani e i suoni** (l’autore, 25 novembre 2026: «questa cosa dei brani e dei suoni
     richiederà una sessione specifica»): un posto per «Hull of the Ancient» (`T-01`; nel menu provato e tolto);
     ascoltare nel gioco come la musica si incontra con i momenti (le soglie degli atti, la Grande Porta, la mappa
     stellare, l’Anziano, i finali) e con le voci; insieme agli effetti e agli ambienti da rifare qui sopra, e alle
     due versioni di «Havela»;
   - Linux su una macchina vera;
   - la partita intera giocata a mano;
   - il primo rilascio pubblico, la 1.0: su GitHub prenderebbe il posto della `v1.5.3` del gioco originale;
   - l’inglese, con la 1.1.

## Dove sono le cose

| Documento | Che cosa |
|---|---|
| `sviluppo/STRUTTURA.md` | la mappa del progetto e i comandi |
| `sviluppo/VERSIONI.md` | le versioni, il CHANGELOG, l’aggiornamento automatico e il rilascio (§9) |
| `CHANGELOG.md` | le modifiche, versione per versione |
| `progettazione/25-revisione-totale.md` | la revisione totale; il §9 è il registro delle correzioni |
| `progettazione/29-favella-1-6-0.md` | Favella1 1.6 nel Relitto, la 1.6.1, l’aria fra 0 e 100 |
| `progettazione/30-interfaccia-viva.md` | il programma dell’interfaccia, il registro, la scheda «Grafica», le misure |
| `progettazione/28-prompt-prossima-sessione.md` | il prompt di prima; il §1 tiene i dettagli della colonna sonora |
| `progettazione/09-intro-storyboard.md`, `22-musica-con-lyria.md` | l’intro e la sua musica |
| `progettazione/43-le-scene-dei-finali.md`, `strumenti/finali/` | le scene dei sei finali: lo storyboard, le risposte dell’autore, «Vivi» costruito (§13: il codice, la scaletta, le prove, gli strumenti, il filmato), le sue note sul filmato (§14) e la nuova versione da vedere (§15: la stiva fuori fuoco, la chiusa sulle stelle) |
| `progettazione/36-punto-della-situazione.md` | il punto della situazione dell’11 novembre 2026: che cosa è fatto, che cosa resta, che cosa aspetta l’autore |
| `progettazione/37-revisione-globale.md` | la revisione globale dell’11 novembre 2026: 3 gravi, 26 medie, 40 lievi; il §8 è l’ordine consigliato, il §9 il registro delle correzioni |
| `progettazione/44-revisione-totale.md` | la revisione totale del 25 e 26 dicembre 2026: che cosa va bene, le tre gravi corrette, i 103 problemi aperti, il piano in sette blocchi |
| `progettazione/38-la-santa-maria.md`, `38-la-santa-maria-schizzo.png` | il progetto della nave, primo passo: la scheda unica dai due giochi, le otto decisioni (13 novembre 2026), lo schizzo (`strumenti/nave/schizzo.py`) |
| `progettazione/41-la-voce-di-william.md` | la voce di William nel gioco, come nel Viaggiatore (16 novembre 2026): le prese di Leonardo, il ponte, il motore audio, la pagina; `strumenti/audio/voce_william.py` |
| `progettazione/40-il-modello-della-santa-maria.md`, `40-modello/` | il terzo passo: il modello in Blender (14 novembre 2026), la forma e una prima superficie; i due fogli; che cosa è inventato lì e che cosa non va ancora; `strumenti/nave/modello.py`, `superficie.py`, `pelle.py`, `foglio.py` |
| `progettazione/39-schematiche-della-santa-maria.md`, `39-schematiche/` | il secondo passo: le tre tavole e da dove viene ogni misura; `strumenti/nave/misure.py` è la tabella, `schematiche.py` le disegna |
| `progettazione/33-revisione-narrativa.md` | la revisione narrativa: i 37 punti, il metodo, il registro delle decisioni, il calendario |
| `progettazione/34-schede-personaggi.md` | le schede delle voci della nave (blocco B della revisione narrativa) |
| `progettazione/32-voci-lv-e-anziano.md` | le voci di L.V. e dell’Anziano con ElevenLabs v4: l’analisi e le decisioni |
| `strumenti/prova_eseguibile.py`, `strumenti/misure/consumo.mjs` | le prove e le misure nell’eseguibile vero |
