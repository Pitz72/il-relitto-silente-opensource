# 32 — Le voci di L.V. e dell’Anziano (ElevenLabs v4)

Scritto il 1° novembre 2026. L’autore: «in Il Viaggiatore abbiamo fatto la stragrande maggioranza del
doppiaggio con Eleven Labs tramite il connettore per Claude […] Dove non abbiamo trovato la voce giusta,
l’abbiamo disegnata. Vorrei sostituire la voce di L.V. con una voce di qualità ma solo se sai come facciamo a
dare quel tocco di stanchezza, affanno e respirazione alla fine dell’ossigeno e della vita di L.V.» E poi
l’Anziano: «come parla, con che voce? deve essere qualcosa di evocativo o esoterico? deve parlare nella sua
lingua e noi sentiamo le parole dal traduttore?»

È un’analisi: non è stato generato né cambiato niente. Le decisioni sono al §5.

## 0. In sintesi

- **L.V.: sì, si può fare.** Quattro mosse insieme: (1) una voce **disegnata sana**, un uomo sui trentacinque
  anni; (2) la fatica **scritta nel testo** con i tag di recitazione di v4, che salgono di blocco in blocco;
  (3) i **tre corpi** che il testo dà già, la sete, il freddo e l’aria; (4) i **respiri dosati dopo**, uno per
  uno, con Whisper e la catena radio che c’è già. Niente panico e niente rantoli: un uomo calmo che si spegne.
- **L’Anziano: niente traduttore.** L’ha già deciso il testo: «le parole mi si aprono dentro la testa, limpide e
  intere». In tutto il gioco è l’unica voce che arriva intera, e il suo valore sta in questo. **Né esoterico né
  solenne**: una voce semplice, calda, lenta, vicinissima, senza stanza e senza fiato. La sua lingua vera, il
  canto, si sente **sotto**, con il coro che il gioco ha già, e soltanto al primo contatto **prima** delle parole.

## 1. Lo strumento

Il connettore ElevenLabs di questa sessione ha:

- **eleven_v4**, il modello predefinito per il parlato. Capisce l’italiano e i **tag fra parentesi quadre**,
  messi prima delle parole che colorano: valgono fino al tag dopo. Quelli che servono qui: `[tired]`,
  `[breathless]`, `[raspy]`, `[trembling voice]`, `[softly]`, `[whispers]`, `[slowly]`, `[warmly]`,
  `[exhales]`, `[sighs]`, `[swallows]`, `[pause]`, `[long pause]`. I tag descrivono **come** si dice una
  frase, non che cosa fa chi parla. Le ellissi (…) danno pause più lunghe delle virgole.
- Due regolazioni: la **stabilità** (0–1: alta = prese uguali fra loro, bassa = più varie e più vive) e la
  **somiglianza** alla voce scelta. v4 non ha la velocità: il passo si fa con `[slowly]`, `[pause]` e le ellissi.
- **Il disegno di una voce** (eleven_ttv_v3): una descrizione (età, timbro, modo di parlare) e una frase da
  100 a 1000 caratteri; restituisce tre anteprime fra cui scegliere, e quella scelta si salva fra le voci del suo
  spazio di lavoro. È quello che si è fatto nel Viaggiatore quando la voce giusta non c’era.
- **I costi** sono piccoli: il prologo di L.V. è di circa 400 caratteri, i quattro pezzi della scatola nera di circa 540,
  l’Anziano di 917 parole (circa 5500 caratteri). Prima di ogni lotto si può chiedere il preventivo
  (`estimate_only`).

## 2. L.V.

### 2.1 Che cosa succede al suo corpo

La regia c’è già nel testo approvato. Il prologo (`relitto.fav`) e la scatola nera (`vita.fav`) dicono tre cose
del suo corpo, e ognuna ha un suono:

| Nel testo | Nel corpo | Nella voce |
|---|---|---|
| «L’acqua è finita ieri» | la gola secca | ruvida, qualche deglutizione: `[raspy]`, `[swallows]` (una o due in tutto) |
| «Il riscaldamento stanotte» | il freddo | un tremito appena, non i denti che battono: `[trembling voice]`, poco |
| «diciannove» | l’aria che manca | frasi spezzate, il fiato preso a metà: `[breathless]`, `[exhales]` |
| «prima di dirlo, l’ho già perso» | la mente che si annebbia | più lento, le parole che scivolano via, la voce che cala a fine frase |

**La curva vera della fine dell’aria.** In una tuta che non rinnova più l’aria viene prima l’affanno (il fiato
corto, la fame d’aria), poi il torpore: la mente si confonde e rallenta, il respiro si fa piccolo, viene sonno.
Chi muore così non grida. È anche la scelta che tiene lontano il «pacchiano»: un uomo lucido che si stanca, non
un attore che ansima. La placca graffiata fa la stessa curva: «I primi solchi sono profondi, decisi; gli ultimi
appena accennati, di quando la mano non teneva più». La voce deve fare come la mano.

### 2.2 La curva, blocco per blocco

Il nastro è uno solo: il prologo dell’intro ne è l’inizio, la scatola nera nella Serra ne fa sentire altri pezzi,
più avanti nel tempo. Conviene generarlo **tutto adesso, con la stessa voce**, anche i pezzi della Serra che oggi
il gioco scrive soltanto: serviranno quando il gioco avrà le voci, e la stanchezza resterà coerente.

| Blocco | Dove | Com’è | Tag | Stabilità |
|---|---|---|---|---|
| 1. «…la spia è verde» → «diciannove» | intro B1–B4; Serra, primo pezzo | stanco ma lucido; gola secca; fiato corto a fine frase | `[tired] [raspy]`, un `[exhales]` | 0,5 |
| 2. «Ho firmato…» / «…volevo andarmene» | intro B5–B6; Serra, secondo pezzo | la confessione: più lento, più basso | `[tired] [softly]` | 0,5 |
| 3. «Qui dentro c’è una cosa viva» / «…la chiave della teca» | intro B7–B9; Serra, terzo pezzo | la fatica del corpo: il fiato preso dentro la frase | `[breathless]`, `[pause]` a metà frase | 0,4 |
| 4. «…Matthew. Se mi senti» | Serra, quarto pezzo | il torpore: quasi un sussurro, le parole lontane fra loro | `[whispers] [trembling voice]`, `[long pause]` | 0,3 |
| 5. «dice ancora qualcosa, troppo piano» | Serra, la fine | una frase vera, sussurrata, poi abbassata sotto la statica finché non si capisce più | `[whispers]` | 0,3 |

Il blocco 5 può avere una frase che nessuno capirà mai: se l’autore vuole, la sceglie lui e resta un segreto del
gioco.

**Le parole non cambiano.** Si aggiungono soltanto i tag e qualche ellissi, nel testo che si dà a ElevenLabs;
il testo del gioco resta quello approvato il 30 ottobre. Un esempio per il prologo:

```
[tired] [raspy] …la spia è verde. [exhales] Allora registra… o almeno così dice.
[long pause]
L'acqua è finita ieri. [pause] Il riscaldamento… stanotte. [breathless] Il numero dell'aria lo leggo
sul visore e… prima di dirlo, l'ho già perso. [exhales] Lo rileggo… [pause] diciannove.
[long pause]
[softly] Ho firmato tutte le carte che servivano per partire da solo. [pause] Ho insistito io.
[long pause]
[breathless] Qui dentro c'è una cosa viva. [exhales] Sta dietro un vetro… a mezzo metro da me.
[whispers] La vedo pulsare… e quel vetro… non lo so aprire.
```

E per Matthew:

```
[whispers] [trembling voice] …Matthew. [long pause] Se mi senti… [exhales] ci ho provato.
[pause] Con te, dico. [long pause] Non so se è servito…
```

**Le prese.** Il nastro si genera in una presa continua per registrazione (il prologo, la scatola nera), perché
la stanchezza cresca da sola dentro la stessa recitazione; tre o quattro prese per volta. Se un blocco non va, si
rifà soltanto quello. Whisper (`strumenti/intro/trascrivi.py`) controlla che ogni parola ci sia e si capisca e
che il modello non abbia letto ad alta voce un tag (con «Elio» era successo con «lunga pausa»). L’autore ascolta
le due migliori e sceglie.

### 2.3 La voce: disegnata, e sana

Una voce già pronta della libreria si può provare, ma L.V. è una persona precisa: italiano, sui trentacinque
anni («di uno che a vederlo vivo avrei detto sui trentacinque anni»), intelligente, uno che è partito da solo e
se n’è pentito. Va **disegnata**, come nel Viaggiatore.

E va disegnata **sana**: la fatica la mettono i tag. Una voce nata già morente sarebbe stanca dalla prima parola,
e la curva del §2.2 non avrebbe dove salire. Del corpo resta nel timbro soltanto un poco di raucedine, che c’è
dall’inizio (l’acqua è finita ieri).

**Bozza della descrizione** (da approvare o cambiare: il disegno parte dalle sue parole):

> Italian man in his mid-thirties, native speaker with neutral standard Italian. Medium-low voice, warm, slightly
> hoarse, intelligent and understated. He speaks close to the microphone and quietly, like a man recording a
> private log for himself. Never theatrical.

La frase delle anteprime è il prologo approvato (circa 400 caratteri, nei limiti).

**La voce scelta (1° novembre 2026).** L’autore ha approvato la bozza così com’è; il disegno (eleven_ttv_v3,
italiano) ha dato tre anteprime di 29, 33 e 31 secondi. L’autore ha scelto **la seconda** e l’ha salvata nel suo
spazio ElevenLabs con il nome «Leonard De Rossi» (`voice_id` `R1Pl0D3WybQUkHdcw5HK`).

### 2.4 Il respiro, dopo

v4 respira da sé (con `[breathless]` ed `[exhales]` respira di più), ma quanti respiri e dove non si decide
prima. Con «Riko» l’autore aveva chiesto di togliere i respiri sintetizzati; con «Elio» sono rimasti. Qui si
tengono quelli della recitazione e si **dosano uno per uno**: Whisper dà dove sta ogni parola, i respiri sono
quello che sta in mezzo. Un piccolo attrezzo nuovo in `strumenti/intro/` misura ogni respiro e lo lascia, lo
abbassa o lo toglie secondo la curva: pochi all’inizio, di più verso la fine. Nessun respiro preso da altrove.

La catena radio (`strumenti/intro/voce_lv.py`, approvata) resta com’è. Il suo compressore lento alza i respiri:
va controllato che con la voce nuova non diventino troppi.

### 2.5 Che cosa cambia intorno

- **I tempi dell’intro** cambiano di nuovo: Whisper, poi `VOCE` in `scaletta.ts`, poi le prove, e le finestre di
  `strumenti/misure/intro_voce.mjs` (oggi tarate su 182,12 secondi).
- **La Dichiarazione sull’IA, i titoli di coda e `audio/LICENZE.md`** (voce LV) oggi dicono «Google TTS, voce
  Elio»: diventerebbero ElevenLabs v4, voce disegnata. Il piano ElevenLabs dell’autore deve permettere l’uso
  commerciale (con il Viaggiatore è già così, da verificare).
- **«Elio» resta** finché la voce nuova non lo convince all’ascolto.

### 2.6 La prova, e la decisione (1° novembre 2026)

Tre prese del prologo con i tag del §2.2 e la voce «Leonard De Rossi» (eleven_v4, 1674 crediti). Whisper:
tutte le 77 parole in tutte e tre, nessun tag letto ad alta voce, nessuna parola incerta (una sola, «una», nella
terza). Durano 38, 40 e 36 secondi, contro gli 86,6 della ripresa «Elio». Dentro le frasi il passo è simile a
quello di «Elio» o più svelto (fino a 3 parole al secondo in B3, B5, B7 e B8); i `[long pause]` hanno dato pause
di un secondo e mezzo al massimo, e i respiri sono brevi: la misura ne trova, ma sono prese di fiato corte, non i
respiri lunghi di «Elio».

L’autore: «sono tutte e tre di grande qualità. Ma per quanto la qualità di 11labs sia superiore al tts di
google, a Google resta tutta la parte di respiri che qui praticamente non c’è. Credo che teniamo quella di
Google senza spendere altri soldi.» **L.V. resta «Elio»** (D-V1). La voce «Leonard De Rossi» resta salvata nel
suo spazio ElevenLabs, non usata.

**Che cosa insegna per l’Anziano.** v4 respira poco e corre: per L.V. è un difetto, per l’Anziano, che non
respira e non ha fretta, la prima metà è un pregio. La seconda va corretta già nel disegno: la descrizione deve
chiedere un passo molto lento, e nel testo servono ellissi, non soltanto i tag delle pause.

## 3. L’Anziano

### 3.1 Che cosa dice già il testo

Da `ponte.fav`:

- «La figura non muove le labbra, ma le parole mi si aprono dentro la testa, limpide e intere.»
- «La nostra lingua era un canto. Le tue macchine traducono le parole, e le parole ne erano la parte più piccola.»
- «più vecchio del Navarca, con paramenti da cerimonia e un’espressione di calma profonda. Non minaccia: aspetta.»
- «i bordi che si sfanno appena, come una fotografia esposta troppe volte»
- «Sono quello che resta quando il cantastorie è svanito: l’ultima frase, scritta nella luce.»

### 3.2 Il traduttore: no

Il gioco ha già un arco di voci, e l’Anziano ne è la cima:

1. il traduttore al 4 %: «una voce metallica, distorta» (la lastra dati);
2. al 18 %: «più chiara, più personale» (il cilindro);
3. al 75 %: «quasi perfetta, malinconica» (la stele);
4. le echi, prese dal Sintonizzatore; L.V., da una radio rovinata;
5. **l’Anziano: l’unica voce intera**, senza macchine in mezzo;
6. subito dopo, l’ultima voce: «la più rovinata di tutte», piena di vuoti.

Se a parlare per lui fosse il traduttore, si contraddirebbe il testo e si perderebbe la cima. Le sue parole sono
in italiano perché arrivano nella testa di William come significato, nella lingua di William.

### 3.3 La sua lingua: il canto, sotto

Quello che è evocativo non sta nella voce, ma sotto. Il gioco ha già un **coro sintetizzato** (`musica.rs`,
`Coro`: cinque voci che cantano un accordo, ognuna sulla sua vocale) e ogni nodo dell’Anziano ha la sua scena,
dal sol♯ al re (`SCENE`). Due usi:

- **Il primo contatto.** Al nodo «benvenuto» (oggi senza coro), prima delle parole, il coro canta due o tre
  secondi l’accordo della scena: è la sua lingua vera. Poi il canto sfuma mentre la voce entra, e le parole «si
  aprono» dal canto, come dice il testo. Soltanto la prima volta: dopo, l’orecchio ha capito.
- **I bordi che si sfanno.** Sulla coda dell’ultima parola di ogni battuta, un alone brevissimo, come i bordi
  della figura. Facoltativo, e leggero.

Alla dissolvenza il suono c’è già: la luce entra nel seme sulla nota di vetro in re.

### 3.4 La voce

- **Né esoterico né solenne.** Niente riverbero da cattedrale, niente voce abbassata di tono, niente sussurro
  misterioso, niente effetti «alieni». Il testo è già solenne («Creatura di carbonio. Figlio delle stelle»): una
  voce solenne sopra lo raddoppia e diventa il saggio alieno che si è già sentito cento volte. Meglio il
  contrario: semplice, calda, bassa, lenta, quasi tenera. Un vecchio che parla di notte a chi gli si è seduto
  accanto. «Non minaccia: aspetta.»
- **Dentro la testa.** Asciutta, al centro, vicinissima, senza l’eco della stanza: l’unica voce del gioco senza
  stanza e senza radio. L’orecchio capisce «dentro la testa» da questo, senza effetti.
- **Non respira.** È una memoria fatta di luce: nei suoi testi non si mettono tag di fiato. (Che i respiri si
  tolgano dopo, tagliando, è superato: l’autore li accetta, e i tagli dentro la presa rovinano le parole, §3.7.) L.V. è tutto fiato, l’Anziano non ne ha. Al nodo «silenzio» si sente soltanto il fiato di William
  nel casco: il testo lo fa già.
- **L’età nel timbro, non nella debolezza.** Vecchio, più del Navarca, ma non fragile né tremante: è durato.
- **Stabilità alta** (0,7): le sue 31 battute devono essere della stessa persona, uguale a sé. Lui non cambia,
  aspetta. I tag pochi: `[softly]`, `[warmly]`, `[pause]` dove il testo dice «(Una pausa.)», `[long pause]` per
  «(Una pausa lunga.)»; per «(E poi, più piano:) Grazie di essere rimasto.» un `[softly]` più basso.
- **Non deve somigliare** alla voce di William (Leonardo Tomassetti, nella versione doppiata) né al traduttore.

**Bozza della descrizione** (da approvare o cambiare; rivista dopo la prova di L.V., §2.6: il passo molto lento
e il fiato che non si sente sono scritti nella descrizione):

> Very old man, calm, unhurried and deeply patient; his age is in the timbre, not in weakness. Deep, warm voice
> with a soft grain. He speaks very slowly and quietly, very close, as if right beside the listener, leaving long
> silences between sentences. No audible breathing. Gentle and kind; never solemn, never theatrical, never
> mysterious, never frail or trembling. Native Italian, clear standard diction.

La frase delle anteprime: il primo e l’ultimo saluto, «benvenuto» e «congedo», perché si senta la voce
all’inizio e alla fine del colloquio (circa 470 caratteri): «Creatura di carbonio. Figlio delle stelle, forse.
Benvenuto. So cosa cerchi: una risposta. Ma io non sono che la memoria di una domanda. Sono quello che resta
quando il cantastorie è svanito: l’ultima frase, scritta nella luce. La nostra canzone è finita. Le ultime
armonie si sciolgono adesso, in questo istante. A chi viene dopo abbiamo sempre chiesto una cosa sola: che la
musica fosse suonata, con forza, fino all’ultima nota. Vivi. Sarà il suono più bello.»

**La voce scelta (2 novembre 2026).** L’autore ha approvato la descrizione rivista; il disegno (eleven_ttv_v3,
italiano) ha dato tre anteprime di 56, 64 e 59 secondi: il passo lento chiesto nella descrizione è arrivato (con
il passo di L.V. lo stesso testo durerebbe circa 35 secondi). L’autore ha scelto **la terza** e l’ha salvata con il
nome «Edoardo Straniero» (`voice_id` `iTY5K16b3692EfhKhm8M`): «il suo suono profondo quasi da subwoofer lo rende
qualcosa che è oltre un suono in una stanza. Perfetta».

**Il basso è la sua firma, e non si taglia.** Nessun passa-alto su questa voce, né nella lavorazione né nel gioco
(il canale del parlato, oggi, è soltanto un guadagno: va bene così). Due attenzioni: sotto di lui suonano il re
grave della scena e i letti A1–A4, che possono impastarsi con la sua voce, quindi sotto la voce la musica scende
nel grave più che nel resto; e le parole devono capirsi anche dagli altoparlanti di un portatile, dove il grave
non arriva (si prova anche lì).

**Quanto è.** 917 parole in 31 battute diverse (23 righe, con le varianti che dipendono da quello che il
giocatore ha fatto). Una voce, una sessione.

**Dove suona.** Oggi nel gioco l’Anziano è testo da leggere con la musica sotto (`LIVELLO_ANZIANO`); la regia
segue già i nodi uno per uno, e la voce entrerebbe lì. Sarebbe il primo dialogo con la voce dentro il gioco, una
parte della versione doppiata.

### 3.5 Le battute di prova

Tre battute, scelte perché fanno sentire tre registri: il primo contatto («benvenuto», senza le varianti delle
echi e del risuonatore), il calore («piccolo», nella variante della risposta vera, la più ricca) e l’addio
(«congedo», nella variante dell’ascolto dato, che finisce con «Grazie di essere rimasto»). Soltanto le sue parole,
quelle fra «»; le indicazioni fra parentesi del testo diventano tag: «(Una pausa lunga.)» è `[long pause]`,
«(E poi, più piano:)» è `[softly]`. Niente `[slowly]`: la voce è già lenta di suo. Le parole non cambiano;
si aggiungono soltanto i tag e due ellissi.

```
[softly] Creatura di carbonio… Figlio delle stelle, forse. [pause] Benvenuto. [long pause] So cosa cerchi:
una risposta. [pause] Ma io non sono che la memoria di una domanda. [pause] Sono quello che resta quando il
cantastorie è svanito… l'ultima frase, scritta nella luce.

Era l'unico nato durante il viaggio. Non vide mai i tre soli: disegnava quello verso cui andavamo. Quando la
nave si fermò, chiese perché, e nessuno di noi ebbe il coraggio di rispondergli. [long pause] [warmly] Glielo
hai detto tu. Siete arrivati. [pause] Era vero, ed era la sola cosa che avesse bisogno di sentire.

La nostra canzone è finita. Le ultime armonie si sciolgono adesso, in questo istante. A chi viene dopo abbiamo
sempre chiesto una cosa sola: che la musica fosse suonata, con forza, fino all'ultima nota. [pause] Vivi.
[pause] Sarà il suono più bello. [long pause] [softly] Grazie di essere rimasto.
```

Due prese delle tre battute insieme, in una presa sola ciascuna: preventivo 1830 crediti.

**Le due prese (2 novembre 2026)**, 69 secondi l’una, misurate con Whisper e con
`esamina_anziano.py` (nella cartella di lavoro della sessione):

| | Presa 1 | Presa 2 |
|---|---|---|
| Parole | tutte, più una ripetuta: «adesso **in in** questo istante» (a 52 s) | tutte, nessuna differenza |
| Tag letti ad alta voce | nessuno | nessuno |
| Passo (parole al secondo) | benvenuto 1,65 · piccolo 2,27 · congedo 1,99 | 1,73 · 2,25 · 1,92 |
| Pausa più lunga | 1,5 s | 1,5 s |
| Fiato | cinque prese brevi, da −10 a −15 dB sotto la voce | sei, da −14 a −22 dB |
| Il grave | fondamentale 90 Hz; il 68 % dell’energia sotto i 150 Hz | 91 Hz; 69 % |

Raccomandazione: **la seconda**, intera e pulita. **L’autore ha scelto la seconda** (2 novembre). Il grave misurato conferma l’orecchio dell’autore: una
fondamentale intorno ai 90 Hz, più bassa della voce maschile comune, e due terzi dell’energia sotto i 150 Hz.

**Che cosa resta da fare dopo, e perché è facile** (superato: l’autore non vuole tagli dentro la presa, §3.7). I `[long pause]` danno al massimo un secondo e mezzo, poco
per «(Una pausa lunga.)». Ma l’Anziano non respira: le poche prese di fiato stanno nei vuoti e si tolgono, e
un vuoto senza fiato si allunga quanto si vuole aggiungendo silenzio, senza che si senta il taglio. Le pause
lunghe si fanno al montaggio, come chiede la regola dei tempi lunghi (respiri e pause veri, mai accorciati).

### 3.6 La musica di ElevenLabs: come funziona, e i tempi (2 novembre 2026)

L’autore: «Attenzione che 11labs genera anche musica. Ma dovresti documentarti come questa versione viene gestita
o con che sintassi e se è possibile dare il timing che si vuole.» Fonti: la documentazione ufficiale (le
*composition plans*, l’*inpainting*, le buone pratiche, il registro delle modifiche del 22 giugno 2026) e lo
schema del connettore.

**I modelli.** `eleven_music_v1`, `v2` e `v2.5`; il più avanzato è il **v2.5**. Si scrive come suona la musica,
non che cosa racconta: genere, umore, strumenti, tempo, produzione, in una-tre frasi; per i pezzi lunghi, come
cambia l’energia nel tempo. Tonalità e BPM scritti nel testo («in A minor», «130 BPM») vengono tenuti con
precisione, abbastanza da sovrapporre il pezzo ad altro materiale.

**Due strade, e il controllo dei tempi è diverso.**

| | Il connettore (quello che usiamo) | Le API, con la chiave |
|---|---|---|
| Che cosa si dà | la descrizione; `duration_seconds` (da 3 a 600); `lyrics_type` (`auto`, `custom`, `instrumental`) e `lyrics`; un audio di riferimento facoltativo (circa 30 secondi, solo musica propria, con un controllo dei diritti) | un **piano di composizione**: una lista `chunks` di blocchi, fino a 30 |
| La durata totale | esatta | esatta (da 3 secondi a 10 minuti) |
| I tempi dentro | solo a parole: «le voci entrano a 15 secondi», «solo strumentale dopo 1:45»; il modello li segue, ma niente li garantisce, e i silenzi vanno scritti, altrimenti li riempie | **ogni blocco ha la sua durata in millisecondi** (`duration_ms`, da 3.000 a 120.000), e con v2 e v2.5 la durata è sempre rispettata |
| Altro | | `with_timestamps` dà i tempi di ogni parola cantata; l’*inpainting* (sotto) |

**La sintassi di un blocco** (`chunks`): `text` con il nome della sezione fra quadre, le righe del testo
separate da a capo, le indicazioni brevi fra graffe e i suoni senza parole fra tonde, per esempio
`"[Canto]\n(ooh)\n(aah)"` o `{instrumental break}`; `duration_ms`; `positive_styles` e `negative_styles` (fino a
50 parole ciascuno: «a cappella», «G sharp», «no percussion»…); `context_adherence` (`low`, `medium`, `high`:
quanto il blocco segue quelli accanto). Gli stili del primo blocco danno il tono a tutto il pezzo.

**L’inpainting** (v2 e v2.5): un brano si conserva (`song_id`) e si ricompone con un piano che mescola pezzi
tenuti uguali (`range`, `start_ms`–`end_ms`, al minimo 50 millisecondi) e blocchi nuovi. Così si rifà una
finestra precisa, si allunga un pezzo o se ne fa un giro che si ripete.

**Quindi: si può dare il tempo che si vuole?** Sì, a blocchi di almeno 3 secondi, al millisecondo, con le API;
dentro un blocco no. Con il connettore è esatta soltanto la durata totale, e il resto si chiede a parole. Le API
vogliono la chiave del suo account ElevenLabs: per le sue regole gli preparo uno script e un solo comando, e la
chiave resta fuori da git, come i segreti dell’aggiornamento (revisione 25, G4).

**Che cosa può dare all’Anziano: il canto del primo contatto (§3.3).** È un pezzo corto con una forma sola,
quindi basta il connettore: una durata esatta di 7 secondi, voci senza parole (`lyrics_type` `custom`, `lyrics`
solo vocali fra tonde: `(ooooh)`, `(aaaah)`, come vuole la documentazione per i suoni senza parole), e la
sfumatura finale si rifinisce al montaggio. In sol♯, la nota della scena «benvenuto»: il letto A1 è «il sol♯ da
solo, e il re sotto», e il coro sintetico del gioco canta l’accordo «clic» sul sol♯. La descrizione, scritta come
una partitura (la regola dei prompt di musica):

> A cappella wordless choir, about twelve low male and female voices on sustained open vowels, centred on G sharp
> with a minor seventh and an open fifth. No pulse, no rhythm: a very slow swell from silence to a soft, warm
> chord, then the voices thin out to a single held note and fade. Distant and airy, as if heard from far inside a
> vast, empty ship. Science fiction, ancient and gentle; not religious, not gregorian, not a horror or mystery
> choir. No lyrics, no instruments, no percussion. 7 seconds.

Il nodo è pronto nel suo spazio ElevenLabs («Canto del primo contatto (prova)», v2.5, 7 secondi), non generato.
**Preventivo: 350 crediti per due versioni** (circa 25 crediti al secondo di musica). Nel montaggio di prova si
mettono a confronto, sotto la stessa voce, il canto di ElevenLabs e il coro sintetico che il gioco ha già: decide
l’orecchio. Se resta il canto di ElevenLabs, è un file di musica come i letti A1–A4: va nel registro della musica
(`audio/musica-ia/REGISTRO.md`), nella Dichiarazione sull’IA e nei titoli di coda.

### 3.7 Il canto e l’ascolto di prova (2 novembre 2026)

**Il canto.** Due versioni, chieste di 7 secondi: ne sono arrivate una di 7,03 e una di 9,02 (la durata del
connettore non è sempre esatta). Nessuna delle due è in sol♯, nonostante la descrizione: la prima sta su **re e
la**, la quinta vuota di re (nel gioco è l’accordo «ReVuoto», «la quinta vuota di casa»); la seconda su re con
mi♭, si♭, sol e fa. L’autore: «la prima è indubbiamente più evocativa mentre la seconda già partiva un qualcosa
di simil gregoriano. Quindi la prima per me è perfetta ed è incredibile». **Resta la prima, così com’è.** Due
lezioni: la tonalità scritta nella descrizione non è garantita (come con Lyria e Suno: in A3 manca il fa♯, in A4
il sol♯), quindi ogni file si misura; e il re, per caso, è la nota d’arrivo del colloquio («dal sol♯ al re»,
06, §18): il primo contatto canta la casa che il colloquio raggiunge alla fine. Sotto il benvenuto suona però A1,
in sol♯, a un tritono dal re: nell’ascolto la musica della scena entra a 4 secondi, mentre il canto sfuma, e i
due si toccano piano per due o tre secondi. Il coro sintetico non è servito: l’autore ha scelto a orecchio.

**L’ascolto** sta in `consegne/Ascolto Anziano 2026-11-02/` (fuori da git): «1 - Benvenuto, con il canto»,
«2 - Il Piccolo (la risposta vera)», «3 - Congedo (con l’ascolto)», circa 35 secondi l’uno.

- **La voce:** la presa 2, battuta per battuta, pulita dai fiati (21 vuoti dove la presa di fiato è diventata
  silenzio vero), con le pause allungate fino alla misura della punteggiatura e delle indicazioni: 2,6 secondi
  dopo «Benvenuto.», 3,2 prima di «Glielo hai detto tu», 3,0 prima di «Grazie di essere rimasto». A circa
  −20 dBFS di valore efficace, al centro, asciutta.
- **I tagli** non seguono i tempi di Whisper, che sbagliano di qualche centesimo (la prima prova spezzava le
  parole: «tu. Tu siete arrivati», «Sì, era vero»), ma l’inviluppo della voce: si taglia dove il suono si spegne
  davvero, 35 dB sotto le parole, e dove ricomincia. Nella presa le battute sono attaccate («…di sentire la
  nostra canzone»): lì si taglia sull’attacco di Whisper, mai dentro la parola dell’altra battuta.
- **La musica** è quella del gioco, resa dal motore (`rendi_musica` e una prova temporanea, ora fuori dal repo):
  i letti A1, A3 e A4 dai file. Il dialogo si apre sempre dal benvenuto, che precarica i letti; aprirlo a freddo
  su un altro nodo, nella resa più veloce del tempo reale, dà silenzio, perché il file non è ancora pronto. Sotto
  la voce la musica scende di 7 dB, e il grave sotto i 200 Hz di altri 5.
- **Il canto** entra a 0,3 secondi, la voce a 4,6, mentre il canto sfuma.

**Le note dell’autore e la seconda versione (2 novembre 2026).** Sul canto: «Sotto non si tratta di un coro ma
di un brano armonioso e molto spazio misterioso. Per me è un capolavoro.» Sulla voce: «nello spezzone 2 e 3 la
voce è tagliata malissimo. Le prese di fiato non c’erano e anche se ci fossero stati erano accettabili. Così si
sentono alcune parole tagliate e un briciolo di quello che è tagliato riparte più avanti.» Sulla musica:
«preferisco che abbassi un po’ la musica e che togli il ducking che fa troppo radio.» Rifatto così: **la voce
intera**, com’è nella presa, tagliata soltanto ai due capi di ogni battuta (nessun fiato tolto, nessuna pausa
allungata: le pause sono quelle che ha recitato); **la musica fissa**, 5 dB sotto il livello del motore, senza
abbassarsi quando lui parla. Le battute durano 21,6, 22,7 e 23,4 secondi, come nella presa; Whisper ci sente
tutte le parole, senza frammenti. Per il team c’è anche un file solo, «L’Anziano - ascolto di prova
(integrale)», 1:28, MP3 a 256 kbps nella stessa cartella: le tre battute in fila, 2,5 secondi di silenzio fra
l’una e l’altra, la musica della seconda e della terza che entra in un secondo.

**L’ultima correzione.** L’autore: «quando dice "avesse bisogno di sentire" il re è spezzato e si riprende nel
segmento finale». Whisper aveva messo l’attacco di «La nostra canzone» a 45,32 secondi della presa, dentro il
«re»; in realtà «sentire» finisce a 45,58, segue più di un secondo di silenzio vero, e «La» comincia a 46,68. Il
taglio fra due battute ora cade nel silenzio vero più lungo che le separa (almeno 80 ms, 45 dB sotto le parole),
non sui tempi di Whisper: il Piccolo finisce a 45,63, il Congedo comincia a 46,63. L’integrale dura 1:26; Whisper
ci sente tutte le 138 parole (più un «Grazie a tutti» inventato a 85,5 secondi, sulla musica che sfuma: la voce
finisce a 82,9). Per il resto l’autore: «tutto perfetto direi». Le regole che ne
vengono, per tutte le voci: una presa non si taglia dentro, e sotto una voce la musica non fa ducking. Il resto
di questo paragrafo descrive la prima versione, scartata.

**La verifica con Whisper** della prima versione, sul missaggio pieno e sullo stesso senza il grave (un passa-alto a 250 Hz, come da
un portatile): tutte le parole delle tre battute, in tutti e due i casi, e nessun frammento ai tagli. L’unica
mancanza è un «è» («il cantastorie è svanito») nel missaggio pieno del benvenuto, che senza il grave c’è: una
svista di Whisper su una parola di una sillaba, non un taglio. Le parole si capiscono anche senza il grave.

### 3.8 La canzone dei titoli di coda con ElevenLabs? (proposta, 2 novembre 2026)

L’autore: «dato che lyria e suno tendono ad usare sempre le stesse canzoni e dato che qui con il connettore puoi
comunicare perfettamente quello che vuoi e come lo vuoi dalla canzone, che ne pensi di provare a generarla se
avanzano crediti per farla esattamente come la vuoi per metterla a confronto con quella che abbiamo?»

Pronta nel suo spazio ElevenLabs, non generata (nodo «Titoli di coda: Voice in the Deep (prova ElevenLabs)»,
v2.5): **lo stesso testo e lo stesso stile** del §5.9 del documento 22, perché il confronto con «Voice in the
Deep» sia alla pari; la stessa durata, **178 secondi**, perché il nastro dei titoli resti con l’orologio della
canzone; le indicazioni del testo fra graffe, come vuole ElevenLabs (`{low strings enter}`, `{voice alone}`), e
nella descrizione, a parole, «a 2:40 la voce canta da sola l’ultima riga». Che cosa non è garantito: i tempi
interni e la tonalità (§3.6, §3.7). **Preventivo: 8900 crediti per due versioni**, 4450 per una.

**Rimandata** (l’autore, 2 novembre): «mi sono rimasti 1.700 crediti, non ce la facciamo. Questa cosa la
aggiorneremo.» Il nodo resta pronto nel suo spazio ElevenLabs, con il testo e la durata: quando ci sono i
crediti, basta generarlo.

**«Voice in the Deep», riascoltata e approvata**: la canzone di **Lyria** 3.5 del 19 ottobre, che c’è già (l’impronta
del file è quella del registro; la versione di ElevenLabs non è mai stata generata). L’autore, 2 novembre, dopo averla
risentita da sola: «la
canzone è meravigliosa, degna di un grande film di fantascienza evocativa e riflessiva. Approvato.» Resta nei
titoli di coda; la prova con ElevenLabs, se un giorno si fa, è soltanto un confronto.

**Aggiornamento del 12 novembre 2026.** Quella prova non si è fatta. Con i crediti nuovi l’autore ha chiesto
un’altra canzone, l’inno degli alieni nella loro lingua: è il §3.11. Il nodo di questa prova resta nel suo
spazio ElevenLabs, non generato.

### 3.9 Gli effetti sonori con ElevenLabs (idea, 2 novembre 2026)

L’autore: «appuntiamoci anche che possiamo rifare tutto il reparto sound fx con 11labs, vedo che si possono fare
anche effetti sonori.» Oggi tutti i suoni del gioco sono sintetizzati nel motore in Rust (bibbia sonora, §10 e
§11: 23 stanze, 85 eventi), da quando, il 15 ottobre, l’autore ha scartato i campioni di prova scaricati; aveva
detto che dei suoni veri sarebbero potuti arrivare più avanti. Che cosa offre ElevenLabs (il modello
`eleven_text_to_sound_v2`, dal connettore): un suono per volta, descritto in una frase concreta (che cos’è, la
grana, l’altezza, l’attacco, lo spazio: «close-mic», «distant»); `duration_seconds` da 0,5 a 30; `loop`, per un
suono che si ripete senza giunture (i fondi delle stanze); `prompt_influence`, quanto segue la descrizione. Le
regole della guida: niente parole visive, un suono per generazione (gli strati si fanno a parte), clip corte.
Niente è deciso: se si fa, è un lavoro a sé, da progettare con la bibbia sonora (quali suoni, quali restano
sintetici, come entrano nel motore), e ha bisogno di crediti.

### 3.10 L’Anziano nel gioco (2 novembre 2026)

L’autore: «ok... integra l’anziano che è approvato» (D-V3 e D-V5 decise così: il canto al primo contatto, e la voce
subito, con quello che c’è). Che cosa c’è nel gioco:

- **I file** (`audio/musica-ia/AN/`, nelle risorse dell’app): `AN-00-canto.mp3` (il canto scelto, intatto) e le tre
  battute, tagliate dalla presa 2 soltanto ai due capi, nei punti dell’ascolto approvato (`AN-01-benvenuto.mp3`,
  21,6 s; `AN-02-piccolo-vera.mp3`, 22,8 s; `AN-03-congedo-ascolto.mp3`, 22,0 s). Le sorgenti (la presa intera, le
  due versioni del canto) in `audio/sorgenti/voce/`, fuori da git.
- **Il ponte** (`ponte.py`, `VOCI_ANZIANO`): agli eventi «dialogo» e «nodo» dell’Anziano aggiunge `voce`, il nome
  della battuta, solo se le parole fra «» a schermo sono proprio quelle registrate. Così il benvenuto con le echi
  (almeno otto) o con il risuonatore, il Piccolo senza la risposta vera, il congedo senza l’ascolto, e tutte le
  altre battute restano scritte. Sui percorsi del collaudo il benvenuto parla in otto partite su dieci.
- **Il motore audio** (`musica.rs`): un lettore dei file per la voce, sul cursore del parlato, asciutto. La battuta
  parte 0,4 s dopo il suo testo; se si passa a un altro nodo mentre lui parla, sfuma in 0,3 s. Al primo contatto
  (il dialogo che si apre, non un caricamento), una volta per partita: il canto subito, il primo letto a 4 s mentre
  il canto sfuma, la voce a 4,6 s. Il canto si chiede al decodificatore prima dei letti, che durano due minuti
  l’uno: dopo di loro arrivava tardi, e il primo letto lo scartava (l’ha trovato la resa con il motore vero).
- **I livelli**, come nell’ascolto approvato: i letti a −5 dB (la musica sintetizzata di ripiego da +3 a −2), fissi;
  la voce a +4 dB sul livello del lettore, il canto a +1. Misurato con il motore vero, sul missaggio intero: la
  voce a −19,9 dBFS di valore efficace, la musica sotto a −30,5, il canto a −25,5; Whisper ci sente tutto il
  benvenuto.
- **Le prove**: due nuove in Rust (il canto, il letto e la voce al primo contatto, con la battuta che lascia il
  posto alla nuova e il canto una volta sola; il caricamento che non canta e non parla); il collaudo degli eventi
  controlla che le tre battute siano ancora nel gioco parola per parola.
- **I registri**: la voce in `audio/LICENZE.md` (AN), il canto in `audio/musica-ia/REGISTRO.md`; nei titoli di
  coda, nel file dei riconoscimenti, e nella dichiarazione d’apertura, che ora dice anche ElevenLabs.

**Dal 23 dicembre 2026**, con le prese di Leonardo, l’Anziano e William si alternano (documento 41, §5): la registrazione
si ferma nel silenzio dove William racconta, e la voce sale di 5 dB (da +4 a +9 sul livello del lettore), perché accanto a
lui restava bassa. I file sono gli stessi.

Restano senza voce le altre 28 battute dell’Anziano (circa 780 parole: intorno ai 4.700 crediti per una presa):
quando ci sono i crediti, si generano con la stessa voce e si aggiungono a `VOCI_ANZIANO` e ai pezzi `AN`.

### 3.11 L’inno degli alieni, «Havela» (12 novembre 2026)

L’autore, la notte dell’11 novembre, dopo aver guardato nell’eseguibile i quattro momenti animati: «sarebbe meraviglioso se rifacessimo la canzone dei titoli di coda con 11labs e il suo connettore magari come se fosse una loro canzone, un inno alla vita scritto dagli alieni stessi, con una lingua inventata».

**Che cosa dice già il gioco.** Il canto c’è nella storia, e l’inno è quello: «Mettemmo quello che eravamo in un
canto e in un seme, e facemmo il Grande Salto»; al congedo, «La nostra canzone è finita da tempo; a te resta del
fiato. […] Vivi.»; con il Sintonizzatore, «le parole erano la parte più piccola»; sul fregio, «Vedemmo i tre soli
sanguinare e non maledicemmo il cielo. Piantammo dove non avremmo raccolto. Salimmo sapendo di non arrivare. Non
fu una fuga: fu una semina.» e «giardino: qui, se da qualche parte.» Il testo dell’inno è fatto soltanto di
queste frasi.

**La lingua.** Proposte due, con la stessa frase: «la morbida» (vocali e consonanti dolci) e «la dura»
(consonanti secche, da rito). L’autore: «la morbida va bene». Le sue regole:

- soltanto sillabe aperte; le consonanti sono l, m, n, r, s, v, h, e la t nel numero;
- le parole piene hanno tre sillabe, come i tre soli;
- «seme» e «canto» sono quasi la stessa parola (*selana*, *selano*), e «la semina» viene dal seme (*selanave*);
- i verbi al passato, «noi», finiscono in *-ane* (*lovane*, piantammo); il comando è *havela*, «vivi», ed è
  l’ultima parola dell’inno;
- non ci sono congiunzioni: le frasi stanno una accanto all’altra.

| Loro | Italiano | | Loro | Italiano |
|---|---|---|---|---|
| tire | tre | | sivane | vedemmo |
| nime | uno, uno solo | | hurane | maledicemmo |
| oruma | sole | | lovane | piantammo |
| selana | seme | | homane | raccogliemmo |
| selano | canto | | alane | salimmo |
| selanave | semina | | revane | arrivammo |
| menuri | giardino | | rosime | che sanguina |
| ulame | cielo | | lemora | resta |
| ahena | fiato | | veluna | finita |
| sohura | fuga | | havela | vivi |
| nahemo, nahema | noi, nostro | | na | non |
| isena | a te | | eno | qui |

**Il testo.** Nella prova mostrata all’autore la prima riga diceva «tre soli, tre semi»; nel gioco il seme è uno
solo, e l’inno dice «un seme».

| | Loro | Italiano |
|---|---|---|
| Strofa | Tire oruma, nime selana. | Tre soli, un seme solo. |
| | Sivane oruma rosime, | Vedemmo i soli sanguinare, |
| | na hurane ulame. | non maledicemmo il cielo. |
| | Lovane, lovane. | Piantammo, piantammo. |
| Ritornello | Nahemo selano, | Noi siamo un canto, |
| | nahemo selana. | noi siamo un seme. |
| | Havela, menuri, | Vivi, giardino, |
| | havela. | vivi. |
| Strofa | Lovane, na homane. | Piantammo, e non raccogliemmo. |
| | Alane, na revane. | Salimmo, e non arrivammo. |
| | Na sohura, na sohura: | Non fu una fuga, non fu una fuga: |
| | selanave. | fu una semina. |
| Ritornello | (uguale) | |
| Congedo | Selano nahema veluna, | Il nostro canto è finito, |
| | isena lemora ahena. | a te resta il fiato. |
| | Menuri eno. | Il giardino è qui. |
| | Havela. | Vivi. |

**La generazione.** L’autore aveva 7.000 crediti; una versione intera ne chiedeva 4.450 di preventivo, quindi una
sola, e senza la prova di trenta secondi che avevo proposto: «falla direttamente tu senza test e via». Dal
connettore, `eleven_music_v2_5`, `duration_seconds` 178 (come «Voice in the Deep», perché il nastro dei titoli va
con l’orologio della canzone), `lyrics_type` `custom`, una versione. Alla partenza il connettore ha segnato 2.670
crediti, meno del preventivo; il saldo da qui non si legge. La descrizione, esatta:

> A cinematic science-fiction end-credits song, slow (about 60 BPM), spacious and luminous: the song of life of an ancient, gentle people from very far away, tender like a lullaby and solemn like an anthem. Sung in an invented language, pronounced like Italian with pure open vowels and soft consonants, every syllable clear and unhurried. One calm, warm, low androgynous voice sings the verses alone, close and breathy; a small mixed choir joins softly in the choruses, in unison and open fifths, and grows warmer and brighter the second time. Under everything, from the first second to the last, a deep analog drone on an open fifth (G-sharp and D-sharp); a slow, wide analog pad; long crystalline glass tones, like a struck singing bowl, in the intro and in the outro; low strings with long bows from the second verse. A simple, memorable major pentatonic melody. No drums, no beat, no percussion, no guitar, no piano, no pop production, no autotune, no vocoder. Not gregorian, not church music, not tribal or ethnic; never suspense, never mystery, never horror. Huge, dark, long reverb. After the second chorus everything thins out; around 2:40 the solo voice sings the last word alone, then the drone fades into complete silence.

Il testo dato al modello, esatto (i nomi delle sezioni fra quadre e le indicazioni fra graffe non si cantano):

```
[Intro]
{instrumental: deep drone, slow glass tones}

[Verse 1]
{solo voice}
Tire oruma, nime selana.
Sivane oruma rosime,
na hurane ulame.
Lovane, lovane.

[Chorus]
{the choir joins softly}
Nahemo selano,
nahemo selana.
Havela, menuri,
havela.

[Verse 2]
{solo voice, low strings enter}
Lovane, na homane.
Alane, na revane.
Na sohura, na sohura:
selanave.

[Chorus]
{full choir, warm and bright}
Nahemo selano,
nahemo selana.
Havela, menuri,
havela.

[Outro]
{solo voice, almost alone}
Selano nahema veluna,
isena lemora ahena.
Menuri eno.
{voice alone}
Havela.
{the drone fades to silence}
```

**Il file.** `audio/musica-ia/CT/originali/CT-02-havela.mp3`, fuori da git come tutti gli `originali/`
(l’impronta è nel registro della musica). Nello spazio ElevenLabs dell’autore è il nodo «Inno dei titoli di coda:
Havela». Le misure:

- 178,0 secondi, MP3 a 192 kbps, 48 kHz, stereo; −13,5 LUFS, con 3,9 LU di escursione (più forte e più uniforme
  di «Voice in the Deep», che sta a −16,0 con 10,4); picco reale −0,9 dBFS;
- **non è sul sol diesis** chiesto: sta sul la con il mi (la quinta vuota di la; il 45 e il 17 per cento
  dell’energia), poi il do e il si. La tonalità scritta non è garantita, come per il canto (§3.7);
- parte dal silenzio ed è piena da 8 secondi; la voce entra a 18; i ritornelli cominciano a 54 e a 119 secondi;
  il congedo va da 146 a 168;
- **resta piena fino a 170 secondi**, poi sfuma in cinque (silenzio a 175): il bordone lungo alla fine non c’è, e
  l’ultima parola cantata da una voce sola non è verificata. Se un giorno entra nei titoli, `ARRIVO_S` in
  `Titoli.tsx` (oggi 160,5) va ritarato a orecchio su questo file;
- Whisper non conosce la lingua, ma in maori (che ha le sillabe aperte) sente le sillabe scritte: «Si vane oru
  maro si me» per «Sivane oruma rosime», «selana», «sela nave». In italiano inventa («Grazie per la visione!»).

**Il giudizio dell’autore** (12 novembre, nella notte, dopo averla ascoltata): «il brano è molto bello. Tienilo ma non sostituirlo a quello che c’è ora nei titoli di coda. Domani ti dico cosa ne faremo. Per oggi ci fermiamo qui». Quindi nei titoli di
coda resta «Voice in the Deep»; «Havela» è da parte e non è nel gioco, né nei riconoscimenti né nella
Dichiarazione sull’IA. Che cosa farne lo dice lui. Se entra nel gioco: la copia di lavoro in git con i suoi tag,
il registro della musica, i riconoscimenti, la Dichiarazione, e le prove.

**La stessa canzone per Suno.** Prima di chiudere, l’autore: «sono curioso di sapere come verrebbe in Suno V6.
Scrivimi il prompt sonoro e il testo del brano e il titolo, cosi ci provo io manualmente». Il titolo è «Havela».
Il testo è lo stesso, con le indicazioni fra quadre invece che fra graffe (in Suno le quadre non si cantano, e le
tonde diventano seconde voci), e `[End]` in fondo. Lo stile:

> Cinematic science-fiction end-credits hymn, slow 60 BPM, spacious and luminous, tender like a lullaby and solemn
> like an anthem. Sung in an invented language with Italian pronunciation, pure open vowels, every syllable clear.
> A calm, warm, low androgynous solo voice, close and breathy, sings the verses; a small mixed choir joins softly
> in the choruses, in unison and open fifths. Deep analog drone on G-sharp, slow wide analog pad, long crystalline
> glass tones like a singing bowl, low strings with long bows from the second verse. Simple major pentatonic
> melody. No drums, no beat, no guitar, no piano, no pop production, no autotune. Not gregorian, not church music,
> not tribal. Awe and vastness, never suspense, mystery or horror. Huge dark reverb. Ends with the solo voice
> alone on the last word, then the drone fades to silence.

Da escludere, se Suno lo chiede a parte: *drums, percussion, guitar, piano, pop, autotune, gregorian chant,
tribal*. Se ne tiene una, il file e il prompt usato vanno nel registro della musica.

**La versione di Suno** (12 novembre, nella notte). L’autore l’ha generata con lo stile e il testo qui sopra e
l’ha portata subito: «dura più di 4 minuti ma poi quando saranno finiti i titoli la sfumiamo. Anche questa, che è bellissima, tienila da parte, domani decideremo il futuro di questi brani».
Il file: `audio/musica-ia/CT/originali/CT-03-havela-suno.mp3`, fuori da git (nei suoi Download si chiama
`request_31144_audio_b9848288ee144f0a9235a0d4937617c2.mp3`, ed è rimasto lì). Le misure:

- 243,2 secondi (4:03), MP3 a 183 kbps, 48 kHz, stereo; −14,8 LUFS con 7,6 LU di escursione, picco reale
  −1,2 dBFS: respira più di quella di ElevenLabs (3,9 LU);
- sta intorno al sol (do, re, si, sol e mi: sol maggiore), nemmeno questa sul sol diesis;
- comincia subito, senza silenzio; due passaggi piano, a 64–70 e a 98–112 secondi; piena da 120 a 190;
- si assottiglia da 192 secondi e resta piano fino a 227; poi un’ultima onda grave (228–238) e la fine a 242;
- nei tag ha il titolo e il testo, non il nome del servizio: che sia Suno V6 lo dice l’autore.

Dura un minuto più dei titoli di oggi (2:58): se entra lì, la sua idea è sfumarla quando i titoli finiscono.
**Tutte e due le versioni sono da parte**; che cosa farne lo decide lui.

## 4. L’ordine proposto

1. **L.V., la voce.** L’autore approva la descrizione (§2.3); tre anteprime sul prologo; sceglie lui; si salva.
2. **L.V., il nastro.** Il prologo e la scatola nera intera, in v4, tre o quattro prese; Whisper; le due
   migliori all’ascolto in `consegne/`. Poi i respiri dosati, la catena radio, `VOCE`, le prove, la beta.
3. **L’Anziano, la voce.** Descrizione (§3.4), tre anteprime su «benvenuto», sceglie lui; poi tre battute di
   prova (benvenuto, piccolo, congedo) montate con la loro scena e il coro del primo contatto, in un ascolto in
   `consegne/`.
4. **L’Anziano nel gioco**: subito, o insieme alla versione doppiata (D-V5).

## 5. Le decisioni (una per volta)

| | Domanda | Raccomandazione |
|---|---|---|
| D-V1 | Sostituire «Elio» con ElevenLabs? | **Decisa** il 1° novembre: no, L.V. resta «Elio», che ha i respiri (§2.6). |
| D-V2 | La descrizione della voce di L.V. | **Decisa** il 1° novembre: la bozza del §2.3; scelta la seconda anteprima, «Leonard De Rossi». |
| D-V3 | Il canto prima delle parole, al primo contatto con l’Anziano | **Deciso** il 2 novembre: sì, il canto di ElevenLabs, una volta per partita (§3.7, §3.10). |
| D-V4 | La descrizione della voce dell’Anziano | **Decisa** il 2 novembre: la bozza rivista del §3.4; scelta la terza anteprima, «Edoardo Straniero». |
| D-V5 | L’Anziano con la voce subito, o con la versione doppiata? | **Deciso** il 2 novembre: subito, con le tre battute approvate; le altre quando ci sono i crediti (§3.10). |

### 3.12 «Ascolta il canto»: l'inno nel gioco (13 novembre 2026)

La mattina del 13 novembre l'autore ha deciso che cosa farne dei due inni: «dei due inni che abbiamo creato voglio che nel
gioco ci sia un momento di ascolto e il brano scelto è quello che dura di meno». Il più corto è quello di ElevenLabs
(178,0 s, contro 243,2 di Suno): **entra «Havela» di ElevenLabs**; la versione di Suno resta da parte. I titoli di
coda non cambiano.

**Dove.** Ha scelto «dentro la partita», con le parole e la traduzione. Il posto che il testo prepara già è il nodo
«musica» del colloquio con l'Anziano: «aggancia […] il canto del primo momento, basso, che non si era mai fermato.»
L'autore: «noi abbiamo già la musica sotto la voce dell'Anziano, non voglio togliere quella che c'è. Poi sì, è giusto
che il giocatore possa interrompere», e ha approvato il comando «Ascolta il canto».

**Come è fatto.**
- **Il comando**, sotto le parole dell'Anziano, solo al nodo «musica» (`Dialogo.tsx`): è un controllo dell'app e non una
  risposta della storia, così i `.fav` restano congelati. Chi non lo preme non sente niente di diverso.
- **L'ascolto** (`Inno.tsx`, `testoInno.ts`): il dialogo si scurisce, in alto «Havela», poi le strofe una alla volta,
  ogni riga nella loro lingua e sotto l'italiano. Un clic, un tasto qualunque o «Smetti di ascoltare» lo chiudono; a
  schermo intero nessun tasto arriva al gioco. Al ritorno il fuoco è sul comando.
- **Il suono** (`Musica::inno`, comando `inno`): il letto dell'Anziano sfuma in tre secondi mentre l'inno entra; finito
  l'inno, o interrotto, il letto del nodo (il terzo) torna. Non suonano insieme: i letti stanno sul re, e il bordone
  dell'inno è su sol♯ e re♯, a un semitono. L'inno si decodifica già quando si arriva al nodo «musica» (circa 30 MB,
  liberati con gli altri pezzi), così non c'è attesa. Passa dal cursore «Musica».
- **I tempi** delle strofe sono misurati sul file (la voce entra a 18 s, i ritornelli a 55 e a 119,5, il congedo a
  148; dopo 170 sfuma); dentro ogni strofa, le righe sono a orecchio. Ogni riga resta a schermo fino alla fine della
  strofa, quindi qualche secondo di scarto non si vede. Se l'orecchio dell'autore dice altro, i numeri stanno in
  `testoInno.ts`.
- **Le scelte che restano**: il livello dell'inno (oggi come «Voice in the Deep», 0 dB sopra il lettore), che si
  decide ascoltandolo nell'eseguibile; se «Havela» entri anche nei titoli di coda (no, per ora).

**Il testo mostrato** è quello del §3.11, con la traduzione accanto. Dice che «havela» vuol dire «vivi»: l'autore ne
era avvertito.

**Registro e prove.** Il file è `audio/musica-ia/CT/CT-02-havela.mp3` (in git e nel pacchetto), scheda `HV` del registro
della musica; il riconoscimento dice «ElevenLabs Music», uso «Ascolta il canto». Prove: tre nel motore (`inno` in
`musica.rs`: prende il posto del letto e il letto torna; l'interruzione; senza colloquio o senza file non parte) e
`app/prove/inno.test.ts` (i numeri uguali nel motore e nell'app, il file nel pacchetto, le strofe, il testo). Guardato
nel browser dello sviluppo (`?gioco&percorso=prima-nota.txt&fino=128`): il comando, l'ascolto, l'interruzione con un tasto;
il suono no, perché fuori da Tauri tace. **Non ascoltato nell'eseguibile e non in una beta.**
