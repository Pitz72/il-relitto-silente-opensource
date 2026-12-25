# La revisione totale (44)

Cominciata il 25 dicembre 2026. Chiesta dall’autore: «una nuova revisione totale del codice alla ricerca di problemi di sicurezza, criticità gravissime, gravi, medie e lievi e una analisi profonda delle meccaniche di gioco per vedere se è tutto connesso e interattivo in modo giusto. Ogni problema deve essere prima analizzato ed esposto e poi proposto il piano di fix». È la terza, dopo il documento 25 (ottobre) e il 37 (novembre). Fotografa il commit `df53559` (la 0.2.5-beta.18, mai pubblicata, più tutto quello che sta in «Non rilasciato»).

**A che punto è.** La ricerca è finita in sei aree su diciotto: la sicurezza; l’avvio, il menu e l’aggiornamento; che cosa offrono i pulsanti; le meccaniche degli atti I e II; quelle della serra, delle teche e del laboratorio; quelle dell’alloggio, dei bassorilievi e dell’archivio. Finora nessuna gravissima e **tre gravi**, corrette lo stesso giorno su indicazione dell’autore («Prima i tre gravi»). I rilievi medi e lievi aspettano un secondo controllo indipendente: stanno in `consegne/Revisione totale 2026-12-25/` (fuori da git), e qui entrano quando sono verificati. La scala delle gravità è quella dei documenti 25 e 37.

**Le aree che mancano**: il processo Tauri e i salvataggi; la regia del suono e le voci; la musica e la sintesi; il ponte; la partita, i pannelli e il diario; l’interfaccia per chi vede poco; le scene dei finali; la cinematica d’apertura; le meccaniche del Ponte, dell’Anziano, della fuga e dei finali; l’esplorazione automatica di tutta la partita; le voci registrate contro il testo; le prove, il rilascio e i documenti.

## 1. Che cosa è già misurato, e va bene

- Tutte le prove del progetto passano sul commit di partenza: i 20 percorsi (regressioni con le riprese, pulsanti, menu, eventi, diario, comandi scritti), i sei finali con i soli menu, 715 salvataggi, la tipografia, i riconoscimenti, le versioni.
- Le 160 prove in Rust passano anche con i controlli di traboccamento e le asserzioni accesi, che nel gioco pubblicato sono spenti; così le 20 partite rese dal motore audio.
- **I salvataggi delle beta pubblicate**: 1.573 salvataggi fatti con i motori e le storie delle beta 10, 15 e 17 si riaprono tutti nello stesso punto (stanza, turno, aria, cose portate, chiavi). La revisione 37 (M25) lo aveva lasciato da rimisurare.
- `cargo audit` e `npm audit`: nessuna vulnerabilità nota; un avviso su una libreria non più mantenuta (`chrono`, che arriva da altre).
- Nella storia ogni stato e ogni contatore che qualcuno scrive ha qualcuno che lo legge.

## 2. Le tre gravi

### G1 · I pulsanti promettevano costi d’aria falsi — corretta

**Che cosa succedeva.** Nella sala delle teche con il faro al massimo si esamina qualcosa, e in quel turno il groviglio afferra William: l’aria scende di otto. Da lì in poi, in ogni stanza e fino alla fine, il petalo diceva «Esamina −8» su tutte le cose, dove esaminare non costa niente. Lo stesso con «Prendi −2» dopo aver allungato la mano sul risuonatore, «Usa −10» dopo aver dato corrente al pannello, «Usa +25» dopo la cella. In un gioco dove l’aria è tutto, chi crede al pulsante smette di guardarsi intorno. Sul percorso del principiante curioso, 604 note false su 612.

**Perché.** La pagina ricordava il costo per verbo e prendeva la differenza d’aria del turno intero, che comprende quello che bevono il groviglio, il risuonatore, il pilastro e la fuga; e non toglieva mai la nota. Trovata da due letture indipendenti, vista nella pagina vera.

**La correzione.** Il ponte misura l’aria tolta dal comando prima che il turno passi (`_aria_a_comando_fatto` in `ponte.py`) e prova se rifarlo costerebbe lo stesso. La pagina (`app/src/gioco/ramo/costi.ts`) ricorda il costo per la cosa su cui si è provato, finché quella cosa resta com’era e finché non si carica un’altra partita, e mai i guadagni. La stima per verbo decisa dall’autore (D16) resta per `sintonizza` e `traduci`, che bevono per natura; ma su una cosa mai provata può non esserci nessuna voce, e allora provare non costa niente: la nota lo dice, «forse −4».

**La prova.** `collaudo/menu.mjs` impara le note come la pagina, lungo i venti percorsi, e confronta ognuna con l’aria che quel comando toglierebbe davvero (`rel_costo`): nessuna falsa. Una prova in `app/prove/ramo.test.ts`, e una in `collaudo/eventi.py` che tiene d’occhio il punto dove il ponte legge l’aria nel motore. Rigiocata con i clic nella pagina vera a 1280 × 720.

### G2 · «Usa con…» diceva di no anche alla coppia giusta — corretta

**Che cosa succedeva.** Si tocca il cristallo («gli serve uno stimolo per svegliarsi»), si sceglie «Usa con…» e si tocca il dispositivo medico: «Usare il cristallo con il dispositivo medico non ha alcun effetto particolare.» Nell’altro verso il cristallo si sveglia, ed è un passo obbligato di tutti i finali tranne la morte. Chi si è sentito dire di no non riprova. Lo stesso per la tuta con la cella e con la scatola nera, la chiavetta con la sua cassetta, il Sintonizzatore con tutte le cose che hanno una voce, la taglierina con le quattro cose dove si può incidere e, nella fuga, con il groviglio (dove il «no» costava anche quattro d’aria).

**Perché.** I menu offrono ogni coppia, per scelta (documento 12, §4.2), e la storia aveva la regola in un verso solo.

**La correzione.** Nove regole in fondo a `santamaria.fav`, `vita.fav` e `fuga.fav`, con le parole che c’erano già, copiate dall’altro verso: nessuna frase nuova. Il copione rifatto e confrontato sigla per sigla con quello di prima: nessuna spostata, nessun testo cambiato, 617 prese come prima; quelle già registrate suonano anche nel verso nuovo. Per i due attrezzi la correzione è nel modello dei pulsanti (`USO_DEGLI_ATTREZZI` in `modello.ts`): usare il Sintonizzatore su una cosa la sintonizza, usare la taglierina dove l’autore ha previsto un segno la incide.

**La prova.** `nei_due_versi()` in `collaudo/pulsanti.py`: ogni regola «usa A su B», con B che si prende, ha la sua gemella; e giocate davvero, le due dicono le stesse parole e portano allo stesso stato. Sulla storia di prima cade in undici punti.

**Resta fuori**: nei **comandi scritti** «usa il sintonizzatore con le piante» e «usa la taglierina con la placca» rispondono ancora che non hanno effetto. Con i pulsanti non succede; per chi scrive servirebbe un indizio nuovo, cioè parole dell’autore.

### G3 · La domanda dell’aggiornamento senza i suoi pulsanti — corretta

**Che cosa sarebbe successo.** Alla prossima versione, chi ha installata una beta apre il gioco e la domanda «È uscita la versione…» compare da sola, con le sue novità: 27 righe. Il riquadro scorreva tutto intero e le barre nell’app sono nascoste: «Aggiorna» e «Più tardi» stavano oltre 1.700 punti sotto il bordo, il menu coperto, niente che dicesse che si scorre. Con il solo mouse, un muro di testo senza uscita, a ogni avvio.

**Perché.** È lo stesso difetto delle Opzioni (revisione 25, M2), che nella conferma non era arrivato.

**La correzione**, in due parti. Nel codice: scorre l’elenco, e la domanda e i pulsanti restano fermi (`Conferma`, `pannelli/foglio.ts`). Ma la domanda la mostra la versione **già installata**, che non si può più correggere: per lei il corpo della release porta al più sette titoli e quante novità restano (`perLaDomanda` in `strumenti/changelog.mjs`), e le righe per intero stanno sotto, dove le legge chi apre la pagina su GitHub.

**La prova.** Misurata nella pagina a 1093 × 614, 1280 × 720 e 1920 × 1080, con i due caratteri e con il testo grande: il riquadro vecchio con il corpo nuovo, e quello nuovo con tutte le righe intere. I pulsanti sono sempre in vista. Prove in `app/prove/menu.test.ts` e `pannelli.test.ts`.

Nella stessa finestra, corretto un difetto piccolo: la data delle novità, tagliata a metà.

## 3. Che cosa non è verificato

Niente di questo è stato guardato nell’eseguibile, né ascoltato: le prove sono nel motore, nei collaudi e nella pagina di sviluppo. La domanda dell’aggiornamento si vedrà davvero alla prossima beta.
