// ============================================================================
//  La regia della scena di un finale (43-le-scene-dei-finali.md, §1, §4 e §5): da una fila di battute (quelle
//  che il motore ha stampato per quella partita) la scaletta: che inquadratura c'è a ogni secondo, quando
//  comincia ogni frase, e i momenti a cui si agganciano le immagini e i suoni («apro», «si accende», «rimetto»,
//  «si allontana»).
//
//  Il montaggio segue la lettura, non un orologio fisso: ogni frase dura quanto la voce ci mette a dirla
//  (`voci.ts`); senza voce (il parlato a zero, il suono che non c'è) resta ferma almeno quanto dice la regola
//  dell'intro (0,35 s a parola più due, mai meno di quattro). Una frase che la tabella non conosce si legge
//  sopra l'immagine di prima.
//  Pura: niente React, niente DOM. La prova `prove/finali.test.ts` ne controlla le regole.
// ============================================================================
import { DEL_COMPUTER, parole, type Battuta } from "./frasi.ts";
import { VOCI } from "./voci.ts";

/** Le inquadrature di «Vivi», di «La prima nota», di «Mani vuote», di «La stiva piena» e di «Doppio fondo» (e dell'apertura comune). */
export type Ripresa =
  | "nero" // siamo dentro di lui: il portello, il casco, il sonno
  | "risveglio" // la plancia che sale dal nero
  | "oblo" // l'oblò con le sole stelle, il radar che torna vuoto
  | "muso" // fuori: il muso della Santa Maria, il lanciarpioni chiuso
  | "sola" // fuori, campo lungo: la nave sola, dove c'era il fuso il cielo intero
  | "pugno" // il guanto chiuso che si apre, il seme
  | "plancia" // la plancia larga, con il punto verde
  | "ripiano" // il seme sul ripiano
  | "radio" // la spia della radio che chiama
  | "comandi" // la parete degli strumenti che si risveglia
  | "partenza" // fuori, da poppa: i reattori, il Sole, la nave che se ne va
  | "reattore" // «La prima nota»: lo schermo del reattore, la linea ambra che diventa onda
  | "accordo" // «La prima nota»: il seme sul ripiano e la luce ambra del reattore, che si mettono a tempo
  | "luci" // «La prima nota»: la plancia larga che si spegne, e restano le due luci
  | "mani" // «Mani vuote»: i due guanti che si aprono, e non c'è niente
  | "scanner" // «Mani vuote»: lo schermo della console, la memoria del multiscanner senza registrazioni
  | "radar" // «Mani vuote»: il radar da vicino, vuoto
  | "visore" // «Mani vuote»: il casco posato sulla console, con la cifra dell'aria di quella partita
  | "palmo" // «Mani vuote»: la mano di «Vivi», aperta, senza il seme
  | "finestra" // «Mani vuote»: dalla griglia dell'aria all'oblò con le stelle
  | "vuota" // «La stiva piena»: la stiva vuota, il risuonatore da solo sulla cassa rovesciata
  | "arnese" // «La stiva piena»: il risuonatore da vicino, le vene che si accendono
  | "margine" // «La stiva piena»: il quadrante del margine, la lancetta che dal rosso arriva al verde
  | "notte" // «La stiva piena»: la stiva di notte, le casse intorno al risuonatore, la sua luce che esce fra l'una e l'altra
  | "assente" // «La stiva piena»: fuori, il cielo dove c'era il fuso
  | "vendute" // «Doppio fondo»: il risuonatore da vicino, con tutte le vene accese, che si spegne
  | "affare" // «Doppio fondo»: il quadrante del margine, più in fretta
  | "cassetto" // «Doppio fondo»: il cassetto della plancia, da sopra e poi da dentro, accanto al seme, mentre si chiude
  | "teca" // «Doppio fondo»: la teca di notte, e ogni tanto un poco di luce verde
  | "zero" // «Due lettere»: con i suoi occhi, dentro il casco: la cifra dell'aria a zero, e il visore che si spegne
  | "siede" // «Due lettere»: lui seduto contro la parete della nave, o sullo scafo con il boccaporto giallo
  | "groviglio" // «Due lettere»: nella sala delle teche, i filamenti che si avvicinano
  | "incide" // «Due lettere»: la taglierina che incide le due lettere, da vicino
  | "grembo" // «Due lettere»: senza taglierina, le mani in grembo
  | "placca" // «Due lettere»: la placca nella serra, con le sue lettere accanto a quelle di L.V.
  | "fuga" // «Due lettere»: fuori, da lontano, il fuso nero che se ne va e la Santa Maria che resta
  | "faro" // «Due lettere»: le lettere nel buio, e la luce di un faro che arriva
  | "lettere" // «Due lettere»: senza parole, la camera che si avvicina alle due lettere finché riempiono lo schermo
  | "registro"; // la pagina del registro di bordo

/** A quale inquadratura appartiene ogni frase. */
const DI: Record<string, Ripresa> = {
  R1: "nero", R2: "nero", R3: "nero", R4: "nero",
  R5: "risveglio", R6: "oblo", R7: "muso", R8: "sola",
  V1: "pugno", V2: "pugno", V3: "pugno", V4: "pugno", V5: "pugno", V6: "pugno", V7: "pugno", V8: "pugno", V9: "pugno",
  V10: "plancia", V11: "ripiano", V12: "ripiano", V13: "radio", V14: "comandi", V15: "partenza", V16: "registro",
  N1: "reattore", N2: "accordo", N3: "luci", N4: "luci",
  M1: "mani", M2: "mani", M3: "scanner", M4: "radar", M5: "visore", M6: "palmo", M7: "palmo", M8: "radio", M9: "finestra", M10: "finestra", M11: "registro",
  S1: "vuota", S2: "arnese", S3: "radio", S4: "radio", S5: "radio", S6: "margine", S7: "notte", S8: "assente", S9: "registro",
  D1: "pugno", D2: "pugno", D3: "pugno", D4: "vendute", D5: "affare", D6: "cassetto", D7: "teca", D8: "teca", D9: "registro",
  L1: "zero", L2: "zero", L3: "siede", L4: "siede", L5: "groviglio", L6: "incide", L7: "incide", L8: "incide", L9: "incide", L10: "incide",
  L11: "grembo", L12: "placca", L13: "fuga", L14: "faro",
};

/** I tempi di un'inquadratura, in secondi: in quanto sale dal nero; quanto passa dallo stacco alla prima parola;
 *  quanto resta dopo l'ultima; in quanto va nel nero; quanto dura il nero dopo. */
interface Passo {
  entra: number;
  prima: number;
  dopo: number;
  esce: number;
  nero: number;
}
const PASSI: Record<Ripresa, Passo> = {
  nero: { entra: 0, prima: 2.4, dopo: 3.0, esce: 0, nero: 0 },
  risveglio: { entra: 4.0, prima: 1.8, dopo: 1.2, esce: 0, nero: 0 },
  oblo: { entra: 0, prima: 1.0, dopo: 1.8, esce: 0, nero: 0 },
  muso: { entra: 0, prima: 1.2, dopo: 1.6, esce: 0, nero: 0 },
  sola: { entra: 0, prima: 1.4, dopo: 2.2, esce: 1.6, nero: 0.5 },
  pugno: { entra: 2.0, prima: 2.2, dopo: 2.8, esce: 0, nero: 0 },
  plancia: { entra: 0, prima: 1.3, dopo: 1.8, esce: 0, nero: 0 },
  ripiano: { entra: 0, prima: 1.2, dopo: 1.8, esce: 0, nero: 0 },
  radio: { entra: 0, prima: 1.3, dopo: 2.4, esce: 0, nero: 0 },
  comandi: { entra: 0, prima: 0.7, dopo: 1.8, esce: 0, nero: 0 },
  partenza: { entra: 0, prima: 1.6, dopo: 13.0, esce: 2.6, nero: 0.7 },
  registro: { entra: 1.6, prima: 1.8, dopo: 3.8, esce: 2.6, nero: 1.0 },
  reattore: { entra: 0, prima: 1.6, dopo: 2.8, esce: 0, nero: 0 },
  // prima della frase le due luci battono ognuna per conto suo, e si mettono a tempo
  accordo: { entra: 0, prima: 7.4, dopo: 2.8, esce: 0, nero: 0 },
  // dopo «Basta così.» restano le due luci, e la nota
  luci: { entra: 0, prima: 1.8, dopo: 5.2, esce: 2.6, nero: 0.6 },
  mani: { entra: 2.0, prima: 2.4, dopo: 2.8, esce: 0, nero: 0 },
  // i tre strumenti sono una frase sola: gli stacchi cadono sulle sue virgole, e ognuno resta quanto serve a leggerlo
  scanner: { entra: 0, prima: 1.5, dopo: 1.4, esce: 0, nero: 0 },
  radar: { entra: 0, prima: 1.2, dopo: 1.4, esce: 0, nero: 0 },
  visore: { entra: 0, prima: 1.3, dopo: 2.8, esce: 0, nero: 0 },
  palmo: { entra: 0, prima: 1.6, dopo: 2.4, esce: 0, nero: 0 },
  // dopo «Per oggi, basta quella.» restano le stelle e l'aria
  finestra: { entra: 0, prima: 1.8, dopo: 4.6, esce: 2.6, nero: 0.6 },
  vuota: { entra: 2.2, prima: 3.0, dopo: 1.6, esce: 0, nero: 0 },
  arnese: { entra: 0, prima: 2.0, dopo: 3.4, esce: 0, nero: 0 },
  // dopo il quadrante passa la sera
  margine: { entra: 0, prima: 1.6, dopo: 3.0, esce: 1.8, nero: 0.7 },
  notte: { entra: 2.6, prima: 3.6, dopo: 3.6, esce: 0, nero: 0 },
  assente: { entra: 0, prima: 2.0, dopo: 3.4, esce: 2.4, nero: 0.6 },
  // un affare: stacchi netti, e nessuna attesa
  vendute: { entra: 0, prima: 1.2, dopo: 2.0, esce: 0, nero: 0 },
  affare: { entra: 0, prima: 0.9, dopo: 1.8, esce: 0, nero: 0 },
  // il nero, dopo, lo fa il cassetto
  cassetto: { entra: 0, prima: 1.5, dopo: 1.2, esce: 0, nero: 0 },
  teca: { entra: 2.8, prima: 2.8, dopo: 4.0, esce: 2.4, nero: 0.6 },
  // «Due lettere»: tutto più lento. Dal nero alla cifra a zero; poi lui seduto; l'incisione aspetta la mano (`LETTERE`)
  zero: { entra: 2.4, prima: 2.8, dopo: 2.2, esce: 1.4, nero: 0.5 },
  siede: { entra: 1.8, prima: 1.8, dopo: 2.2, esce: 0, nero: 0 },
  groviglio: { entra: 0, prima: 1.4, dopo: 2.8, esce: 0, nero: 0 },
  incide: { entra: 0, prima: 1.4, dopo: 0.6, esce: 1.8, nero: 0.5 },
  grembo: { entra: 0, prima: 1.4, dopo: 3.2, esce: 1.8, nero: 0.5 },
  placca: { entra: 1.6, prima: 1.6, dopo: 2.6, esce: 1.6, nero: 0.5 },
  fuga: { entra: 2.0, prima: 1.8, dopo: 7.5, esce: 2.4, nero: 0.8 },
  // nel buio la luce del faro arriva sulla frase; poi, senza stacco, le lettere
  faro: { entra: 2.6, prima: 2.4, dopo: 0.4, esce: 0, nero: 0 },
  lettere: { entra: 0, prima: 0, dopo: 0, esce: 3.2, nero: 1.6 },
};

/** Come si apre la scena: nel nero (lo storyboard, §4), o con la stiva della Santa Maria fuori fuoco, vista con gli
 *  occhi di lui (la proposta dopo la nota dell'autore del 5 dicembre 2026: i ventisei secondi neri gli sono sembrati
 *  un guasto). I tempi sono gli stessi: cambia solo quello che si vede. */
export type Apertura = "nero" | "stiva";
/** Come si chiude: sulla pagina di carta del registro (lo storyboard, §6), o sulle stelle (l'idea dell'autore, 5
 *  dicembre 2026: «la camera si volti dall'altra parte, verso lo spazio stellato e i titoli di coda partano lì»).
 *  Sulle stelle la partenza non va nel nero: quando la nave è lontana la camera si volta, la riga del registro si
 *  scrive sul cielo mentre William la dice, e i titoli salgono su quel cielo. Con «carta-stelle» (quella della
 *  partita) la riga si scrive prima sulla pagina di carta, e la carta diventa quel cielo. */
export type Chiusa = "carta" | "stelle" | "carta-stelle";

/** La camera che si volta, nella chiusa sulle stelle: comincia `dopo` secondi da quando la nave si è mossa (è già
 *  piccola, accanto al Sole), gira di `gradi` verso dritta in `dura` secondi; parte piano (`sale`, la parte del
 *  tempo in cui prende velocità), va a passo costante, e si ferma più piano ancora (`cala`). Il computer di bordo
 *  comincia `anticipo` secondi prima che sia ferma: la penna scrive mentre il cielo finisce di scorrere.
 *  Centotrenta gradi e non centottanta: il Sole e il suo bagliore sono usciti da un pezzo, e lì il braccio debole
 *  della Via Lattea entra da destra mentre la camera rallenta (a centottanta il cielo è quasi vuoto). In trenta
 *  secondi: a passo pieno una stella ci mette più di sei secondi ad attraversare il quadro, che è il passo di una
 *  panoramica lenta; più in fretta le stelle corrono. */
export const VOLTA = { dopo: 15.2, dura: 30, gradi: 130, sale: 0.12, cala: 0.34, anticipo: 3.0 };
/** I tempi che cambiano nella chiusa sulle stelle: la partenza non esce nel nero (quanto dura lo dice la volta), e
 *  la riga del registro non entra e non esce: dopo l'ultima parola c'è il tempo di `SCRITTA`. */
const PASSI_STELLE: Partial<Record<Ripresa, Passo>> = {
  partenza: { entra: 0, prima: 1.6, dopo: 13.0, esce: 0, nero: 0 },
  registro: { entra: 0, prima: 1.0, dopo: 8.0, esce: 0, nero: 0 },
};
/** La riga scritta sul cielo: dopo l'ultima parola resta ferma `resta` secondi, se ne va in `esce`; poi resta il
 *  cielo da solo, fino alla fine della scena, e lì salgono i titoli di coda. */
export const SCRITTA = { resta: 3.6, esce: 2.4 };
/** La chiusa «carta-stelle» (nota dell'autore, 6–7 dicembre 2026): la riga si scrive prima sulla carta,
 *  resta un respiro (`pausa`), poi la carta si dissolve nello spazio con la galassia mentre la scritta diventa
 *  bianca (`trasforma`), resta sospesa sulle stelle (`resta`), svanisce (`esce`) e lascia il cielo ai titoli (`cielo`). */
export const CARTA_STELLE = { pausa: 1.3, trasforma: 4.4, resta: 2.5, esce: 2.4, cielo: 1.8 };
const PASSI_CARTA_STELLE: Partial<Record<Ripresa, Passo>> = {
  partenza: { entra: 0, prima: 1.6, dopo: 13.0, esce: 2.4, nero: 0.5 },
  registro: {
    entra: 1.6,
    prima: 1.6,
    dopo: CARTA_STELLE.pausa + CARTA_STELLE.trasforma + CARTA_STELLE.resta + CARTA_STELLE.esce + CARTA_STELLE.cielo,
    esce: 0,
    nero: 0,
  },
};
/** La partenza: quanto dopo le braci scoppia la fiamma, e quanto dopo la fiamma la nave si muove. */
const FIAMMA_DOPO = 1.6;
const PARTE_DOPO = 1.2;
/** L'apertura con la stiva: l'immagine sale dal nero da `da` a `a` secondi; su «Dormo» si spegne in `buio`. */
const STIVA = { da: 0.3, a: 2.6, buio: 0.9 };

/** La pausa fra due frasi della stessa inquadratura, e quelle più lunghe (dopo la frase con questa sigla). */
const PAUSA = 0.9;
const PAUSE: Record<string, number> = { R1: 1.2, R2: 1.4, R3: 1.1, V2: 1.1, V4: 1.2, N3: 1.5, M1: 1.3, M6: 1.3, M9: 1.3, D2: 1.4, D7: 1.6 };
/** Dopo le frasi delle varianti il seme ha già battuto a lungo: il pugno resta meno. */
const DOPO_LE_VARIANTI = 1.4;

/** Il pugno si apre in quattro secondi (121 fotogrammi, `pugno.py`), dalla parola «apro»; la frase dopo aspetta
 *  che la mano sia quasi aperta. */
export const APERTURA = 4.0;
const ATTESA_DELLA_MANO = 3.3;

/** «Mani vuote»: i due guanti si aprono su «Sono vuote.», in tanti secondi (48 fotogrammi, `mani_vuote.py`); lo stacco
 *  aspetta che siano aperti, e fermi da `fermi` secondi. */
export const MANI = { dura: 3.2, fermi: 1.4 };

/** «La stiva piena» (43, §25): la lancetta del margine, in parti della scala (0 l'inizio del rosso, 1 il fondo del verde):
 *  parte dal rosso, dove sta da martedì, e quando lui dice «verde» ci è appena entrata (`verde`: dove il verde comincia);
 *  si ferma poco oltre. `sale`: in quanti secondi. */
export const LANCETTA = { da: 0.13, a: 0.67, verde: 0.56, sale: 5.4, inFretta: 3.0 };
/** «Doppio fondo» (43, §26). Il pugno si apre `apre` secondi dopo la prima frase, e la seconda aspetta la mano (`attesa`); il
 *  risuonatore si spegne in `spegne`. */
export const FONDO = { apre: 0.4, attesa: 3.0, spegne: 1.3 };
/** Il cassetto: su «prima» si passa dentro, `fermo` secondi dopo comincia a scorrere, in `dura` è chiuso (i fotogrammi di
 *  `cassetto.py`, a 24 al secondo), e resta il buio per almeno `buio`. */
export const CASSETTO = { fotogrammi: 78, dura: 3.25, fermo: 0.9, buio: 1.3 };
/** La luce nella teca: due battiti su «batte», poi niente per `ogni` secondi, poi uno. Ogni battito sale in `sale` e se ne va in
 *  `cala`; un poco di luce (`colmo`), non tutta. */
export const TECA = { periodo: 2.6, ogni: 6.4, sale: 0.75, cala: 1.8, colmo: 0.82, dopo: 1.6 };
/** «Due lettere» (43, §27). Il film della taglierina (`due_lettere.py`): 424 fotogrammi a 24 al secondo; la mano entra fino al
 *  fotogramma `incido` (che cade sulla parola «Incido»), la seconda lettera comincia a `seconda` (e lì comincia «Poi la
 *  seconda.»), la mano è uscita a `uscita` (e «Il nome intero» aspetta `respiro` secondi in più). Poi le lettere si
 *  raffreddano: in `fredda` secondi si passa all'immagine ferma. La cifra del visore va a zero `zero` secondi prima della
 *  voce; il visore si spegne in `spegne` dalla parola «niente». La chiusa senza parole: dal nero (`entra`, dopo la fuga),
 *  la camera si avvicina a passo costante per `avvicina` secondi finché le lettere riempiono lo schermo; dalla parte `sole`
 *  del suo cammino tutto sfuma, in `sfuma` secondi, e restano le lettere da sole; poi `restano` secondi, e vanno nel nero
 *  (`PASSI.lettere`). Con il faro la luce arriva in `arriva` secondi, e finisce sulle parole «faro acceso». */
export const LETTERE = {
  fotogrammi: 424, incido: 60, seconda: 258, uscita: 390, respiro: 0.6, fredda: 5.0,
  zero: 1.0, spegne: 1.6,
  entra: 2.4, avvicina: 15.0, sole: 0.62, sfuma: 3.6, restano: 2.2, arriva: 3.4,
  fuso: { dopo: 0.8, dura: 13.0 },
};
/** I fotogrammi del film della taglierina, in secondi. */
const al = (f: number) => f / 24;

/** La radio che chiama: la sua luce sale e scende una volta ogni tanti secondi; con la linea aperta resta accesa a `aperta`. */
export const RADIO = { periodo: 2.6, aperta: 0.8, apre: 0.6 };

/** I testi sullo schermo (quando la voce non si sente, o con i sottotitoli): entrano poco prima della prima
 *  parola, in nove decimi; escono in sette, prima che entri la frase dopo. */
const TESTO = { anticipo: 0.25, entra: 0.9, esce: 0.7, stacco: 0.3, coda: 1.8 };
/** La riga del registro in basso, una frase per volta (43, §28): la frase nuova comincia a entrare `anticipo` secondi
 *  prima che la penna la cominci, in `entra` secondi; quella di prima se n'è andata in `esce`. Fra le due non c'è
 *  sovrapposizione: due testi nello stesso posto non si leggono. */
const A_PEZZI = { anticipo: 0.15, entra: 0.45, esce: 0.3 };

/** Il battito del seme: da quando «torna», un colpo morbido ogni tanti secondi (mai più di uno al secondo:
 *  43, §2), che sale in fretta e cala piano, e non si spegne mai del tutto. */
export const BATTITO = { periodo: 2.1, sale: 0.22, fondo: 0.2, accende: 1.3, spegne: 1.0, torna: 1.1 };

/** «La prima nota» (43, §19): il reattore. La linea ambra sul suo schermo si alza su «ricomincia», in `sale` secondi; la
 *  sua luce respira un poco più piano del seme (`periodo`), e non si spegne mai del tutto (`fondo`). Nell'inquadratura
 *  del ripiano le due luci cominciano l'una contro l'altra (`contro`: a tanti secondi dallo stacco quando una è al
 *  colmo l'altra è al fondo); il seme, che va più in fretta, la raggiunge da sé, e da `lascia` secondi dopo prende il
 *  passo del reattore: a tempo `anticipo` secondi prima della frase. */
export const REATTORE = { periodo: 2.4, fondo: 0.34, sale: 4.2, contro: 1.2, lascia: 2.0, anticipo: 0.5 };
/** Lo schermo del reattore in «Vivi» (43, §21): la linea ambra si alza in un'onda mentre lui dà la spinta, `dopo` secondi
 *  da «do» (lo schermo si è appena acceso), ed è alta `prima` secondi avanti lo stacco; la sua luce sale con lei e resta. */
export const SPINTA = { dopo: 0.9, prima: 0.5, luce: 0.8 };
/** «La prima nota»: le luci della plancia che si spengono una dopo l'altra mentre lui parla: quante sono (gli schermi di
 *  sotto, il grafico di sopra, il radar, la console, le plafoniere), e in quanto si spegne ognuna. */
export const SPEGNE = { quante: 5, dura: 1.1 };

export interface Tratto {
  ripresa: Ripresa;
  inizio: number;
  fine: number;
  /** sale dal nero in tanti secondi, da `inizio` */
  entra: number;
  /** va nel nero in tanti secondi, e ci resta `nero` secondi prima di `fine` */
  esce: number;
  nero: number;
  /** quando comincia la sua prima frase e quando finisce l'ultima */
  voce: [number, number];
}

export interface Detta {
  id: string | null;
  testo: string;
  ripresa: Ripresa;
  /** la voce comincia e finisce */
  inizio: number;
  fine: number;
  /** la dice una voce che si sente (William; il computer di bordo, per la riga del registro): i tempi sono i suoi,
   *  e il testo compare solo a chi lo vuole anche scritto */
  sentita: boolean;
  /** quando comincia ogni parola, in secondi della scena */
  parole: number[];
  /** il testo sullo schermo: comincia a entrare, è pieno, comincia a uscire, è uscito */
  entra: number;
  pieno: number;
  esce: number;
  via: number;
  /** la frase che in basso non compare tutta insieme: la riga del registro, una frase per volta con la penna (43, §28).
   *  La voce, il suo file e i suoi tempi restano quelli della frase intera */
  pezzi?: Pezzo[];
}

/** Un pezzo di una frase mostrata a pezzi: il suo testo e i suoi quattro tempi sullo schermo, come quelli di una frase. */
export interface Pezzo {
  testo: string;
  entra: number;
  pieno: number;
  esce: number;
  via: number;
}

/** Una riga che la penna scrive sulla pagina del registro: da quando a quando. */
export interface RigaScritta {
  testo: string;
  da: number;
  a: number;
}

export interface Sottotitolo {
  inizio: number;
  fine: number;
  testo: string;
}

/** I momenti a cui si agganciano le immagini e i suoni. Quelli di una frase che in questa partita non c'è
 *  mancano (`null`). */
export interface Momenti {
  /** il portello che si chiude, nel nero */
  portello: number;
  /** i due fermi del casco */
  fermi: number[];
  /** «Mi strappo il casco»: il colpo d'aria */
  casco: number | null;
  /** «l'aria della stiva mi arriva addosso»: l'aria della stiva si fa sentire, e se ne va quando lui si addormenta */
  aria: [number, number] | null;
  /** il reattore tiene il suo re, «e per la prima volta lo sento» (solo se la nota è il sonaglio) */
  re: [number, number] | null;
  /** il radar gira e torna vuoto: da quando a quando si vede */
  radar: [number, number] | null;
  /** la musica del finale entra con il pugno */
  musica: number | null;
  /** il pugno si apre: da «apro», in quattro secondi */
  apre: [number, number] | null;
  /** «si accende un battito di luce verde. Si spegne. Torna.» */
  accende: number | null;
  spegne: number | null;
  torna: number | null;
  /** le frasi delle varianti: la camera si avvicina pianissimo, da quando a quando */
  avvicina: [number, number] | null;
  /** la spia della radio, da quando a quando si vede; se qualcuno chiama (in «Mani vuote» no, e nemmeno quando in «La
   *  stiva piena» è lui a chiamare Yusuf); e da quando la linea è aperta, se lo è */
  radio: [number, number] | null;
  chiama: boolean;
  linea: number | null;
  /** «Sblocco i comandi, rimetto in asse i giroscopi, do mezza spinta di prua.» */
  sblocco: number | null;
  rimetto: number | null;
  spinta: number | null;
  /** sullo schermo del reattore la linea ambra diventa un'onda, da quando a quando: in «Vivi» con la spinta, in «La
   *  prima nota» quando il reattore ricomincia a cantare */
  schermo: [number, number] | null;
  /** la partenza: le braci si scaldano, la fiamma cresce, la nave comincia ad andare; e quando l'ultima parola
   *  è detta (la musica sale) */
  braci: number | null;
  fiamma: number | null;
  parte: number | null;
  sola: number | null;
  /** «La prima nota»: il reattore. La linea sul suo schermo si alza (da quando a quando), e la nota con lei; `fase`: a
   *  che punto del suo respiro è la luce ambra al secondo zero; `accorda`: il seme si mette a tempo, da quando a
   *  quando; `tace`: la nota se ne va (quando la carta del registro diventa spazio: fuori non c'è suono) */
  reattore: { alza: [number, number]; fase: number; accorda: [number, number]; tace: [number, number] } | null;
  /** «La prima nota»: quando comincia a spegnersi ognuna delle luci della plancia (`SPEGNE`) */
  spengono: number[];
  /** «La prima nota»: la musica se ne va, da quando a quando, e resta la nota del reattore */
  congeda: [number, number] | null;
  /** «Mani vuote»: i due guanti si aprono, da quando a quando */
  mani: [number, number] | null;
  /** «Mani vuote»: non c'è musica. L'aria della plancia e la nota bassa del reattore, sempre uguali: cominciano, sono
   *  piene, cominciano ad andarsene, non ci sono più (quando la carta del registro diventa spazio) */
  quiete: [number, number, number, number] | null;
  /** «La stiva piena»: il brusio comincia e la luce con lui (`lume`); le tre luci delle vene, una, alcune, tutte (`vene`);
   *  e quando la musica, uscita prima della notte, torna per il
   *  suo accordo finale (`chiude`) */
  voci: { lume: number; vene: [number, number, number]; chiude: number } | null;
  /** la lancetta del margine parte e si ferma («La stiva piena», «Doppio fondo») */
  lancetta: [number, number] | null;
  /** «Doppio fondo»: le vene del risuonatore si spengono, da quando a quando (`spegne`); il cassetto visto da dentro, che
   *  comincia a scorrere, chiuso (`cassetto`); i battiti della luce nella teca, ognuno da quando comincia (`battiti`); la nave
   *  tace (`tace`) */
  fondo: { spegne: [number, number]; cassetto: [number, number, number]; battiti: number[]; tace: [number, number] } | null;
  /** la pagina del registro: le righe che la penna scrive */
  righe: RigaScritta[];
  /** la chiusa sulle stelle: la camera si volta, da quando a quando */
  volta: [number, number] | null;
  /** la chiusa «carta-stelle»: quando la pagina di carta si trasforma nello spazio con la galassia */
  trasforma: [number, number] | null;
  /** la chiusa sulle stelle (o carta-stelle): la riga scritta sul cielo se ne va, da quando a quando */
  sfuma: [number, number] | null;
  /** l'apertura con la stiva: l'immagine sale dal nero; «Il pavimento si avvicina» (il quadro si inclina e scende,
   *  da quando a quando); «Dormo» (si spegne, da quando a quando) */
  stiva: { sale: [number, number]; cade: [number, number] | null; buio: [number, number] | null } | null;
  /** «Due lettere»: sullo scafo o dentro la nave; la cifra che va a zero, il visore che si spegne e la ventola con lui; da
   *  quando si sente il brusio (se ha il risuonatore) e quando tace; il fotogramma zero del film della taglierina, e il
   *  passaggio alle lettere fredde; la nave che trema e si muove, il fuso che se ne va; la luce del faro che arriva; e la
   *  chiusa: la camera che si avvicina, tutto che sfuma nelle lettere sole, le lettere che vanno nel nero. `incise`: ci sono le
   *  lettere da guardare (senza taglierina no) */
  due: {
    scafo: boolean;
    incise: boolean;
    zero: number;
    spegne: [number, number];
    voci: [number, number] | null;
    film: number | null;
    fredda: [number, number] | null;
    trema: number | null;
    muove: number | null;
    fuso: [number, number] | null;
    faro: [number, number] | null;
    avvicina: [number, number] | null;
    sole: [number, number] | null;
  } | null;
}

export interface Regia {
  apertura: Apertura;
  chiusa: Chiusa;
  durata: number;
  tratti: Tratto[];
  dette: Detta[];
  momenti: Momenti;
  sottotitoli: Sottotitolo[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Quanto resta fermo un testo che si legge: la regola dell'intro (09, §2.1). */
export function fermoPer(testo: string): number {
  return Math.max(4, r2(0.35 * parole(testo).length + 2));
}

const liscia = (p: string) => p.toLowerCase().replace(/[^a-zà-ú0-9]/g, "");

/** Le frasi della riga del registro, come la penna le scrive, una per riga: si va a capo dopo un punto, ma non
 *  dopo un'iniziale («W. T. Eriksonn»). Per ognuna, a che parola comincia. */
export function righeDelRegistro(testo: string): { testo: string; prima: number }[] {
  const p = parole(testo);
  const righe: { testo: string; prima: number }[] = [];
  let da = 0;
  p.forEach((x, i) => {
    const chiude = /[.!?]$/.test(x) && !/^[A-Z]\.$/.test(x);
    if (chiude || i === p.length - 1) {
      righe.push({ testo: p.slice(da, i + 1).join(" "), prima: da });
      da = i + 1;
    }
  });
  return righe;
}

/** La scaletta di una scena: le battute della partita, in ordine. `voce`: la voce di William si sente (i tempi
 *  sono i suoi); se no, ogni sua frase resta almeno quanto serve a leggerla. `computer`: si sente il computer di
 *  bordo, che dice la riga del registro (`DEL_COMPUTER`); se non è detto, va con William. `apertura` e `chiusa`:
 *  come si apre e come si chiude (di base, nel nero e sulla pagina di carta). */
export function regia(battute: readonly Battuta[], opzioni: { voce?: boolean; computer?: boolean; apertura?: Apertura; chiusa?: Chiusa } = {}): Regia {
  const conVoce = opzioni.voce ?? true;
  const conComputer = opzioni.computer ?? conVoce;
  const apertura = opzioni.apertura ?? "nero", chiusa = opzioni.chiusa ?? "carta";
  const passi: Record<Ripresa, Passo> = chiusa === "stelle" ? { ...PASSI, ...PASSI_STELLE } : chiusa === "carta-stelle" ? { ...PASSI, ...PASSI_CARTA_STELLE } : PASSI;
  let volta: [number, number] | null = null;
  const tratti: Tratto[] = [];
  const dette: Detta[] = [];
  // le inquadrature: le frasi in fila con la stessa inquadratura; una frase senza nome resta su quella di prima
  const riprese: Ripresa[] = [];
  battute.forEach((b, i) => riprese.push((b.id && DI[b.id]) || riprese[i - 1] || "nero"));

  let t = 0;
  let apre: number | null = null;
  /** «Due lettere»: quando comincia il film della taglierina (il fotogramma zero) */
  let film: number | null = null;
  for (let i = 0; i < battute.length; ) {
    const rip = riprese[i];
    let j = i;
    while (j < battute.length && riprese[j] === rip) j++;
    const P = passi[rip];
    const inizio = t;
    t += P.prima;
    const prima = t;
    // quanto resta l'inquadratura dopo l'ultima frase (dopo le varianti il pugno resta meno)
    const dopoVarianti = rip === "pugno" && !["V3", "V4", "D3"].includes(battute[j - 1].id ?? "");
    const dopo = dopoVarianti ? DOPO_LE_VARIANTI : P.dopo;
    for (let k = i; k < j; k++) {
      const b = battute[k];
      const v = b.id ? VOCI[b.id] : undefined;
      const ultima = k === j - 1;
      const pausa = (b.id && PAUSE[b.id]) || PAUSA;
      const n = parole(b.testo).length;
      // quanto dura: la voce; senza voce, almeno quanto serve perché il testo resti fermo il suo tempo
      const coda = Math.min(dopo, TESTO.coda);
      const perLeggere = fermoPer(b.testo) + TESTO.entra - TESTO.anticipo + TESTO.esce - (ultima ? coda : pausa - TESTO.stacco);
      const voce = v?.dura ?? Math.max(1, 0.38 * n);
      const sentita = !!v && (DEL_COMPUTER.has(b.id!) ? conComputer : conVoce);
      const dura = sentita ? voce : Math.max(voce, perLeggere);
      const quando = v ? v.parole.map((x) => r2(t + x)) : parole(b.testo).map((_, q) => r2(t + (q / n) * voce));
      const d: Detta = { id: b.id, testo: b.testo, ripresa: rip, inizio: r2(t), fine: r2(t + voce), sentita, parole: quando, entra: 0, pieno: 0, esce: 0, via: 0 };
      dette.push(d);
      if (b.id === "V2") apre = d.parole[d.parole.length - 1];
      if (b.id === "D1") apre = r2(d.fine + FONDO.apre);
      if (b.id === "L8") film = r2(d.inizio - al(LETTERE.incido));
      t += dura;
      if (!ultima) {
        t += pausa;
        // dopo «Lo apro.» la frase che segue aspetta la mano
        if (b.id === "V2" && apre !== null) t = Math.max(t, apre + ATTESA_DELLA_MANO);
        if (b.id === "D1" && apre !== null) t = Math.max(t, apre + FONDO.attesa);
        // «Poi la seconda.» comincia con la seconda lettera; «Il nome intero» quando la mano se n'è andata
        if (film !== null && b.id === "L8") t = Math.max(t, film + al(LETTERE.seconda));
        if (film !== null && b.id === "L9") t = Math.max(t, film + al(LETTERE.uscita) + LETTERE.respiro);
      }
    }
    const ultimaVoce = t;
    t += dopo;
    // il pugno non se ne va prima di essersi aperto
    if (rip === "pugno" && apre !== null) t = Math.max(t, apre + APERTURA + 0.6);
    // e nemmeno le due mani
    const vuote = rip === "mani" ? dette.find((d) => d.id === "M2") : undefined;
    if (vuote) t = Math.max(t, vuote.inizio + MANI.dura + MANI.fermi);
    // «Doppio fondo»: il cassetto ha il tempo di chiudersi, e la luce nella teca di tornare
    if (rip === "cassetto") t = Math.max(t, cassettoDi(dette[dette.length - 1])[2] + CASSETTO.buio);
    if (rip === "teca") t = Math.max(t, battitiDi(dette[dette.length - 1])[2] + TECA.sale + TECA.cala + TECA.dopo);
    // «Due lettere»: la mano finisce di uscire, e le lettere si raffreddano
    if (rip === "incide" && film !== null) t = Math.max(t, film + al(LETTERE.fotogrammi) + LETTERE.fredda + 1.2);
    // la fuga: il fuso ha il tempo di andarsene
    if (rip === "fuga") {
      const muove = parolaDi(dette[dette.length - 1], "muove");
      t = Math.max(t, muove + LETTERE.fuso.dopo + LETTERE.fuso.dura * 0.85 - P.esce);
    }
    // la chiusa sulle stelle: la partenza dura finché la camera non ha quasi finito di voltarsi; il computer di
    // bordo comincia poco prima che sia ferma
    if (rip === "partenza" && chiusa === "stelle") {
      const parte = quandoParte(dette[dette.length - 1]);
      volta = [r2(parte + VOLTA.dopo), r2(parte + VOLTA.dopo + VOLTA.dura)];
      t = Math.max(t, volta[1] - VOLTA.anticipo - passi.registro.prima);
    }
    t += P.esce + P.nero;
    tratti.push({ ripresa: rip, inizio: r2(inizio), fine: r2(t), entra: P.entra, esce: P.esce, nero: P.nero, voce: [r2(prima), r2(ultimaVoce)] });
    i = j;
  }
  // «Due lettere»: la chiusa senza parole, sulle lettere incise (dopo la fuga sale dal nero; dopo il faro continua senza stacco)
  const ultimoTratto = tratti[tratti.length - 1];
  const incise = battute.some((b) => b.id === "L8");
  if (incise && ultimoTratto && (ultimoTratto.ripresa === "fuga" || ultimoTratto.ripresa === "faro")) {
    const P = passi.lettere, entra = ultimoTratto.ripresa === "fuga" ? LETTERE.entra : 0;
    const inizio = t;
    t += entra * 0.5 + LETTERE.avvicina * LETTERE.sole + LETTERE.sfuma + LETTERE.restano + P.esce + P.nero;
    tratti.push({ ripresa: "lettere", inizio: r2(inizio), fine: r2(t), entra, esce: P.esce, nero: P.nero, voce: [r2(inizio), r2(inizio)] });
  }
  // senza lettere da guardare, il faro resta sopra di lui ancora un poco, e va nel nero
  if (!incise && ultimoTratto?.ripresa === "faro") {
    const P = passi.lettere;
    t += 3.6 + P.esce + P.nero;
    Object.assign(ultimoTratto, { fine: r2(t), esce: P.esce, nero: P.nero });
  }
  const durata = r2(t);

  // i testi sullo schermo
  dette.forEach((d, i) => {
    const dopo = dette[i + 1];
    const tr = tratti.find((x) => d.inizio >= x.inizio && d.inizio < x.fine)!;
    d.entra = r2(Math.max(d.inizio - TESTO.anticipo, tr.inizio + 0.15));
    d.pieno = r2(d.entra + TESTO.entra);
    const stessa = dopo && dopo.ripresa === d.ripresa;
    // fino alla frase dopo; l'ultima di un'inquadratura, un poco oltre la voce (e mai oltre lo stacco)
    const fineLettura = d.inizio + (d.sentita ? d.fine - d.inizio : Math.max(d.fine - d.inizio, tr.voce[1] - d.inizio));
    d.via = r2(stessa ? dopo.inizio - TESTO.anticipo - TESTO.stacco + 0.25 : Math.min(tr.fine - tr.nero - tr.esce * 0.5, fineLettura + Math.min(passi[d.ripresa].dopo, TESTO.coda)));
    d.esce = r2(d.via - TESTO.esce);
  });

  // i momenti
  const frase = (id: string) => dette.find((d) => d.id === id) ?? null;
  const tratto = (r: Ripresa) => tratti.find((x) => x.ripresa === r) ?? null;
  /** quando comincia, nella frase `id`, la parola che comincia con `inizioParola` */
  const quando = (id: string, inizioParola: string): number | null => {
    const d = frase(id);
    if (!d) return null;
    const i = parole(d.testo).findIndex((p) => liscia(p).startsWith(inizioParola));
    return i < 0 ? d.inizio : d.parole[i];
  };
  const R2 = frase("R2"), R3 = frase("R3"), R4 = frase("R4"), V15 = frase("V15"), M2 = frase("M2");
  // la riga che William firma: ogni finale ha la sua
  const firma = dette.find((d) => d.id !== null && DI[d.id] === "registro") ?? null;
  const pugno = tratto("pugno"), oblo = tratto("oblo"), radio = tratto("radio"), partenza = tratto("partenza"), mani = tratto("mani");
  const varianti = dette.filter((d) => d.ripresa === "pugno" && !["V1", "V2", "V3", "V4", "D1", "D2", "D3"].includes(d.id ?? ""));
  const braci = quando("V15", "ricomincia");
  const dormo = quando("R4", "dormo");
  const righe: RigaScritta[] = [];
  if (firma) {
    const rr = righeDelRegistro(firma.testo);
    rr.forEach((x, i) => {
      const da = firma.parole[x.prima];
      const a = i + 1 < rr.length ? firma.parole[rr[i + 1].prima] - 0.35 : firma.fine + 0.3;
      righe.push({ testo: x.testo, da: r2(da), a: r2(Math.max(da + 0.8, a)) });
    });
    // in basso, una frase per volta: quella che la penna sta scrivendo. Tutta insieme, l'ultima («Carico: nessuno.») si
    // leggeva una decina di secondi prima che la penna ci arrivasse
    if (righe.length > 1) {
      const cambio = (k: number) => r2(righe[k].da - A_PEZZI.anticipo);
      firma.pezzi = righe.map((x, i) => {
        const ultimo = i + 1 === righe.length;
        const entra = i ? cambio(i) : firma.entra, via = ultimo ? firma.via : cambio(i + 1), lungo = via - entra;
        const sale = i ? A_PEZZI.entra : firma.pieno - firma.entra, cala = ultimo ? firma.via - firma.esce : A_PEZZI.esce;
        return { testo: x.testo, entra, pieno: r2(entra + Math.min(sale, lungo * 0.45)), esce: r2(via - Math.min(cala, lungo * 0.35)), via };
      });
    }
  }
  // «La prima nota»: la luce del reattore comincia contro quella del seme, e il seme la raggiunge
  const N2 = frase("N2"), N3 = frase("N3"), N4 = frase("N4"), accordo = tratto("accordo"), luci = tratto("luci"), carta = tratto("registro");
  const alza = quando("N1", "ricomincia"), torna = quando("V4", "torna");
  const daCarta: [number, number] | null =
    chiusa === "carta-stelle" && firma ? [r2(firma.fine + CARTA_STELLE.pausa), r2(firma.fine + CARTA_STELLE.pausa + CARTA_STELLE.trasforma)] : null;
  // la nave tace quando la carta del registro diventa spazio; sulla carta, con l'ultimo nero
  const tace: [number, number] = daCarta ?? [r2(durata - (carta?.nero ?? 0) - (carta?.esce ?? 0)), r2(durata - (carta?.nero ?? 0))];
  let reattore: Momenti["reattore"] = null;
  if (alza !== null) {
    const contro = (accordo ? accordo.inizio : alza) + REATTORE.contro;
    const giro = torna === null ? 0 : giroDelSeme(torna, contro);
    const aTempo = N2 ? N2.inizio - REATTORE.anticipo : contro + 6;
    reattore = {
      alza: [alza, r2(alza + REATTORE.sale)],
      fase: giro + 0.5 - contro / REATTORE.periodo,
      accorda: [r2(contro + REATTORE.lascia), r2(Math.max(contro + REATTORE.lascia + 2, aTempo))],
      tace,
    };
  }
  // «La stiva piena»: le voci
  const S2 = frase("S2"), S3 = frase("S3"), S4 = frase("S4");
  const vuota = tratto("vuota"), arnese = tratto("arnese"), margine = tratto("margine"), notte = tratto("notte"), assente = tratto("assente");
  const verde = quando("S6", "verde");
  const voci: Momenti["voci"] =
    vuota && arnese && S2
      ? {
          lume: quando("S1", "brusio") ?? vuota.voce[0],
          vene: [r2(arnese.inizio + 0.3), quando("S2", "voci")!, quando("S2", "tutte")!],
          chiude: tace[0],
        }
      : null;
  // «Doppio fondo»
  const D3 = frase("D3"), D4 = frase("D4"), D6 = frase("D6"), D8 = frase("D8"), affare = tratto("affare"), teca = tratto("teca");
  const verdeInFretta = quando("D5", "verde"), vendo = quando("D4", "vendo");
  const fondo: Momenti["fondo"] =
    D3 && D4 && D6 && D8 && teca && vendo !== null ? { spegne: [r2(vendo + 0.1), r2(vendo + 0.1 + FONDO.spegne)], cassetto: cassettoDi(D6), battiti: battitiDi(D8), tace } : null;
  // «Due lettere»
  const L1 = frase("L1"), zero = tratto("zero"), fuga = tratto("fuga"), faro = tratto("faro"), lettere = tratto("lettere");
  let due: Momenti["due"] = null;
  if (L1 && zero) {
    const niente = quando("L1", "niente")!;
    const chiusa = fuga ?? faro;
    const muove = quando("L13", "muove");
    const avvicina: [number, number] | null = lettere ? [r2(lettere.inizio + lettere.entra * 0.5), r2(lettere.inizio + lettere.entra * 0.5 + LETTERE.avvicina)] : null;
    const daSole = avvicina ? r2(avvicina[0] + LETTERE.avvicina * LETTERE.sole) : null;
    due = {
      scafo: dette.some((d) => d.id === "L3"),
      incise,
      zero: r2(L1.inizio - LETTERE.zero),
      spegne: [niente, r2(niente + LETTERE.spegne)],
      voci: frase("L2") ? [frase("L2")!.inizio, r2(chiusa ? chiusa.inizio : durata)] : null,
      film,
      fredda: film !== null ? [r2(film + al(LETTERE.fotogrammi) - 0.4), r2(film + al(LETTERE.fotogrammi) - 0.4 + LETTERE.fredda)] : null,
      trema: quando("L13", "trema"),
      muove,
      fuso: muove !== null ? [r2(muove + LETTERE.fuso.dopo), r2(muove + LETTERE.fuso.dopo + LETTERE.fuso.dura)] : null,
      faro: faro && frase("L14") ? [r2(quando("L14", "acceso")! - LETTERE.arriva), quando("L14", "acceso")!] : null,
      avvicina,
      sole: daSole !== null ? [daSole, r2(daSole + LETTERE.sfuma)] : null,
    };
  }
  const spinta = quando("V14", "do"), comandi = tratto("comandi");
  const spengono: number[] = [];
  if (luci && N3) for (let i = 0; i < SPEGNE.quante; i++) spengono.push(r2(N3.inizio + 0.2 + ((N3.fine - N3.inizio) * i) / (SPEGNE.quante - 1) - (i === SPEGNE.quante - 1 ? 0.4 : 0)));
  const momenti: Momenti = {
    portello: 0.5,
    fermi: R2 ? [r2(R2.inizio - 0.62), r2(R2.inizio - 0.3)] : [],
    casco: quando("R2", "casco"),
    aria: R2 ? [quando("R2", "aria")!, R4 ? (quando("R4", "dormo") ?? R4.fine) : r2(R2.fine + 2)] : null,
    re: R3 ? [R3.inizio, R4 ? R4.fine : R3.fine + 2] : null,
    radar: oblo ? [oblo.inizio, oblo.fine] : null,
    // in «La stiva piena» con «La nave non c'è più»: il coro è pieno su «tutte insieme»
    // in «Doppio fondo» con «Le voci le vendo.»: prima, nel silenzio della plancia, si sente il brusio
    // in «Due lettere» solo l'ultimo pezzo del suo brano, che finisce con la scena
    musica: fondo ? r2(D4!.inizio - 0.6) : pugno ? pugno.inizio : voci ? r2(S2!.inizio - 0.6) : due ? musicaDue(tratti, durata) : null,
    apre: apre === null ? null : [apre, r2(apre + APERTURA)],
    accende: quando("V4", "accende"),
    spegne: quando("V4", "spegne"),
    torna: quando("V4", "torna"),
    avvicina: varianti.length ? [varianti[0].inizio, pugno!.fine] : fondo && apre !== null ? [r2(apre + APERTURA + 0.4), pugno!.fine] : null,
    radio: radio ? [radio.inizio, radio.fine] : null,
    chiama: !!radio && !mani && !S4,
    linea: S3 ? quando("S3", "ha") : S4 ? r2(S4.inizio - 0.4) : null,
    sblocco: quando("V14", "sblocco"),
    rimetto: quando("V14", "rimetto"),
    spinta,
    schermo: reattore ? reattore.alza : spinta !== null && comandi ? [r2(spinta + SPINTA.dopo), r2(comandi.fine - SPINTA.prima)] : null,
    braci,
    fiamma: braci === null ? null : r2(braci + FIAMMA_DOPO),
    // la nave si muove poco dopo il colpo dell'accensione: su «si allontana» si sta già allontanando
    parte: braci === null ? null : r2(braci + FIAMMA_DOPO + PARTE_DOPO),
    sola: V15 ? V15.fine : null,
    reattore,
    spengono,
    // l'ultima nota della musica si spegne con le luci: su «Basta così.» c'è solo il reattore
    // quella di «La stiva piena» se ne va con il quadrante: la notte è del brusio; quella di «Doppio fondo» con la teca
    congeda: N3
      ? [r2(N3.inizio + (N3.fine - N3.inizio) * 0.45), r2((N4 ?? N3).fine + 0.6)]
      : voci && margine
        ? [r2(margine.voce[1] + 0.4), margine.fine]
        : fondo
          ? [r2(teca!.fine - teca!.nero - teca!.esce), teca!.fine]
          : null,
    mani: M2 ? [M2.inizio, r2(M2.inizio + MANI.dura)] : null,
    quiete: mani ? [mani.inizio, r2(mani.inizio + 4), ...tace] : null,
    voci,
    lancetta:
      margine && verde !== null
        ? lancettaPer(verde + 0.2, margine.inizio + 0.3, LANCETTA.sale)
        : affare && verdeInFretta !== null
          ? lancettaPer(verdeInFretta + 0.2, affare.inizio + 0.3, LANCETTA.inFretta)
          : null,
    fondo,
    righe,
    volta,
    trasforma: daCarta,
    sfuma:
      chiusa === "stelle" && firma
        ? [r2(firma.fine + SCRITTA.resta), r2(firma.fine + SCRITTA.resta + SCRITTA.esce)]
        : chiusa === "carta-stelle" && firma
          ? [
              r2(firma.fine + CARTA_STELLE.pausa + CARTA_STELLE.trasforma + CARTA_STELLE.resta),
              r2(firma.fine + CARTA_STELLE.pausa + CARTA_STELLE.trasforma + CARTA_STELLE.resta + CARTA_STELLE.esce),
            ]
          : null,
    stiva:
      apertura === "stiva" && tratto("nero")
        ? { sale: [STIVA.da, STIVA.a], cade: R4 && dormo !== null ? [R4.inizio, dormo] : null, buio: dormo === null ? null : [dormo, r2(dormo + STIVA.buio)] }
        : null,
    due,
  };

  // i sottotitoli dei suoni (43, §2): per chi non sente
  const s: Sottotitolo[] = [];
  const dice = (inizio: number | null | undefined, fine: number | null | undefined, testo: string) => {
    if (inizio === null || inizio === undefined || fine === null || fine === undefined || fine <= inizio) return;
    s.push({ inizio: r2(inizio), fine: r2(fine), testo });
  };
  const risveglio = tratto("risveglio"), muso = tratto("muso"), sola = tratto("sola"), registro = tratto("registro");
  if (tratto("nero")) dice(momenti.portello - 0.2, momenti.portello + 2.4, "il portello si chiude");
  if (momenti.fermi.length) dice(momenti.fermi[0] - 0.1, momenti.casco ?? momenti.fermi[0] + 2.2, "i fermi del casco");
  if (momenti.casco !== null) dice(momenti.casco, momenti.aria ? momenti.aria[0] : momenti.casco + 3, "un colpo d'aria");
  if (momenti.aria) dice(momenti.aria[0], momenti.aria[0] + 3.5, "l'aria della stiva");
  if (momenti.re) dice(momenti.re[0], momenti.re[1], "il reattore: una nota bassa, ferma");
  if (R4) dice(R4.fine + 0.6, risveglio ? risveglio.inizio : R4.fine + 3, "silenzio");
  if (risveglio) dice(risveglio.inizio + 0.3, risveglio.fine, "la ventilazione della plancia");
  if (oblo) dice(oblo.inizio, oblo.fine, "il radar, un tic a ogni giro");
  const daVicino = tratto("radar"), finestra = tratto("finestra");
  if (muso) dice(muso.inizio, (sola ?? muso).fine - 0.4, "fuori, nessun suono");
  else if (sola) dice(sola.inizio, sola.fine - 0.4, "fuori, nessun suono");
  if (pugno && !fondo) dice(pugno.inizio + 0.3, pugno.inizio + 4.3, "entra la musica");
  if (comandi) dice(comandi.inizio + 0.2, comandi.fine, "i relè dei comandi");
  if (partenza && momenti.sola !== null) dice(momenti.sola + 0.6, momenti.sola + 4.6, "la musica sale");
  if (reattore) {
    dice(reattore.alza[0] + 0.3, reattore.alza[0] + 5, "il reattore: una nota bassa, ferma");
    dice(reattore.accorda[1], reattore.accorda[1] + 4.2, "la musica, sulla stessa nota");
    if (momenti.congeda) dice(momenti.congeda[0] + 1.2, momenti.congeda[1] + 3.6, "la musica se ne va, resta la nota del reattore");
    if (registro) dice(registro.inizio + 0.4, registro.inizio + 4.4, "la nota del reattore");
    if (daCarta) dice(daCarta[1], daCarta[1] + 3, "silenzio");
  } else if (momenti.quiete) {
    dice(momenti.quiete[0] + 0.3, momenti.quiete[0] + 5.3, "la ventilazione, e il reattore: una nota bassa");
    if (daVicino) dice(daVicino.inizio, daVicino.fine, "il tic del radar");
    if (finestra) dice(finestra.inizio + 0.2, finestra.inizio + 5.2, "la ventilazione della plancia");
    if (registro) dice(registro.inizio + 0.4, registro.inizio + 4.4, "la ventilazione, e la nota del reattore");
    if (daCarta) dice(daCarta[1], daCarta[1] + 3, "silenzio");
  } else if (voci) {
    dice(voci.lume, voci.lume + 4.5, "un brusio: tante voci, nessuna intera");
    dice(momenti.musica! + 0.6, momenti.musica! + 5.2, "entra la musica: un coro");
    if (notte) dice(notte.inizio + 0.6, notte.fine, "il brusio, soffocato dalle casse");
    if (assente) dice(assente.inizio, assente.fine - 0.6, "fuori, nessun suono");
    if (registro) dice(registro.inizio + 0.4, registro.inizio + 4.4, "la ventilazione, e il brusio, da lontano");
    dice(voci.chiude + 1.4, voci.chiude + 5.4, "la musica: un ultimo accordo");
  } else if (fondo) {
    if (pugno) dice(pugno.inizio + 0.3, pugno.inizio + 4.3, "la ventilazione della plancia");
    dice(D3!.inizio, momenti.musica, "un brusio, da giù: tante voci, nessuna intera");
    dice(momenti.musica! + 0.1, fondo.spegne[0], "entra la musica");
    dice(fondo.spegne[0], fondo.spegne[1] + 2.4, "il brusio si spegne, resta la musica: fredda, con un battito lento");
    dice(fondo.cassetto[1], fondo.cassetto[2] + 1.2, "il cassetto scorre, e si chiude");
    if (registro) dice(registro.inizio + 0.4, registro.inizio + 4.4, "la ventilazione della plancia");
    if (daCarta) dice(daCarta[1], daCarta[1] + 3, "silenzio");
  } else if (due) {
    dice(0.4, due.spegne[1] + 0.6, "la ventola della tuta, e il respiro, corto");
    dice(due.spegne[0], due.spegne[1] + 4, "la ventola rallenta e si ferma");
    if (due.voci) dice(due.voci[0], due.voci[0] + 4.5, "nella mano il brusio: tante voci, nessuna intera");
    const siede = tratto("siede");
    if (siede) dice(siede.inizio + 0.4, siede.inizio + 4.4, due.voci ? "il respiro, sempre più lento; il brusio" : "il respiro, sempre più lento");
    const incide = tratto("incide");
    if (incide && due.film !== null) dice(due.film + al(LETTERE.incido) - 0.2, due.film + al(LETTERE.incido) + 3.5, "la taglierina non fa rumore");
    if (due.trema !== null) dice(due.trema, due.trema + 4.5, "la nave trema: un rombo basso");
    if (fuga) dice(r2((due.muove ?? fuga.inizio) + 3), fuga.fine - 0.6, "fuori, nessun suono");
    if (faro) dice(faro.inizio + 0.4, faro.inizio + 4.4, "silenzio");
    if (momenti.musica !== null) dice(momenti.musica + 0.4, momenti.musica + 4.6, "entra la musica");
  } else if (registro) dice(registro.inizio + 0.4, registro.inizio + 4.4, "la musica, piano");

  return { apertura, chiusa, durata, tratti, dette, momenti, sottotitoli: s };
}

/** Quando comincia, nella frase, la parola che comincia così (l'inizio della frase, se non c'è). */
function parolaDi(d: Detta, inizioParola: string): number {
  const i = parole(d.testo).findIndex((p) => liscia(p).startsWith(inizioParola));
  return i < 0 ? d.inizio : d.parole[i];
}

/** «Due lettere»: il suo brano (`C5`) suona solo il suo ultimo pezzo, da `MUSICA_DUE.da` secondi alla fine del file, e la
 *  fine del file cade sulla fine della scena; ma non entra prima della chiusa (la fuga, il faro). */
export const MUSICA_DUE = { da: 31.0, dura: 21.8, coda: 0.4 };
function musicaDue(tratti: readonly Tratto[], durata: number): number {
  const chiusa = tratti.find((x) => x.ripresa === "fuga" || x.ripresa === "faro");
  const t = durata - MUSICA_DUE.dura - MUSICA_DUE.coda;
  return r2(Math.max(chiusa ? chiusa.inizio + 1 : 0, t));
}

/** «Doppio fondo»: quando si passa dentro il cassetto (su «prima»), quando comincia a scorrere, quando è chiuso. */
function cassettoDi(d: Detta): [number, number, number] {
  const i = parole(d.testo).findIndex((p) => liscia(p) === "prima");
  const dentro = r2((i < 0 ? d.inizio : d.parole[i]) - 0.15);
  return [dentro, r2(dentro + CASSETTO.fermo), r2(dentro + CASSETTO.fermo + CASSETTO.dura)];
}

/** «Doppio fondo»: quando comincia ogni battito della luce nella teca: due dalla parola «batte», e uno dopo un pezzo. */
function battitiDi(d: Detta): number[] {
  const i = parole(d.testo).findIndex((p) => liscia(p) === "batte");
  const da = i < 0 ? d.inizio : d.parole[i];
  return [r2(da), r2(da + TECA.periodo), r2(da + TECA.periodo + TECA.sale + TECA.cala + TECA.ogni)];
}

/** Quanta luce verde c'è nella teca all'istante t (0–1). */
export function tecaA(m: Momenti, t: number): number {
  let l = 0;
  for (const b of m.fondo?.battiti ?? []) l = Math.max(l, t < b + TECA.sale ? morbido(fra(t, b, b + TECA.sale)) : 1 - morbido(fra(t, b + TECA.sale, b + TECA.sale + TECA.cala)));
  return TECA.colmo * l;
}

/** Quando parte e quando si ferma la lancetta del margine, perché entri nel verde all'istante `verde` (e non si muova prima
 *  di `mai`, che il quadrante si veda), salendo in `sale` secondi. */
function lancettaPer(verde: number, mai: number, sale: number): [number, number] {
  const L = LANCETTA, quota = (L.verde - L.da) / (L.a - L.da);
  let a = 0, b = 1;
  for (let i = 0; i < 20; i++) {
    const u = (a + b) / 2;
    if (morbido(u) < quota) a = u;
    else b = u;
  }
  const da = Math.max(mai, verde - a * sale);
  return [r2(da), r2(da + sale)];
}

/** Dov'è la lancetta del margine all'istante t (0–1 della scala). */
export function lancettaA(m: Momenti, t: number): number {
  const l = m.lancetta;
  return LANCETTA.da + (LANCETTA.a - LANCETTA.da) * (l ? morbido(fra(t, l[0], l[1])) : 0);
}

/** Quanta luce ha la spia della radio all'istante t (0–1): chiama, o la linea è aperta, o tace. */
export function radioA(m: Momenti, t: number): number {
  if (!m.radio || t < m.radio[0] || t >= m.radio[1]) return 0;
  const x = m.chiama ? 0.5 - 0.5 * Math.cos((2 * Math.PI * Math.max(0, t - m.radio[0] - 0.4)) / RADIO.periodo) : 0;
  const aperta = m.linea === null ? 0 : morbido(fra(t, m.linea, m.linea + RADIO.apre));
  return morbido(x) * (1 - aperta) + RADIO.aperta * aperta;
}

/** La luce del risuonatore mentre dice i nomi (0–1): un nome dopo l'altro, ognuno con il suo passo e la sua forza; sale e
 *  cala morbida, mai più di una volta al secondo (43, §2), e non si spegne mai. */
export function nomi(t: number): number {
  const passo = 2.3, n = Math.floor(t / passo);
  let l = 0;
  for (let k = n - 1; k <= n + 1; k++) {
    const caso = (a: number) => Math.abs((Math.sin((k + 11) * a) * 43758.5453) % 1);
    const colmo = (k + 0.35 + 0.3 * caso(12.9898)) * passo, forza = 0.45 + 0.55 * caso(78.233);
    const x = t < colmo ? fra(t, colmo - 0.9, colmo) : 1 - fra(t, colmo, colmo + 1.5);
    l = Math.max(l, forza * morbido(x));
  }
  return 0.3 + 0.7 * l;
}

/** Quando la nave si muove, dalla frase della partenza («Il reattore ricomincia a cantare…»): le braci si scaldano
 *  su «ricomincia», poi la fiamma, poi lei. */
function quandoParte(d: Detta): number {
  const i = parole(d.testo).findIndex((p) => liscia(p).startsWith("ricomincia"));
  return (i < 0 ? d.inizio : d.parole[i]) + FIAMMA_DOPO + PARTE_DOPO;
}

/** Quanta parte del suo giro ha fatto la camera che si volta (0–1), a una parte `u` del suo tempo (0–1): la
 *  velocità sale morbida, resta costante, cala morbida fino a zero. */
export function voltata(u: number): number {
  const a = VOLTA.sale, c = VOLTA.cala, tutto = 1 - a / 2 - c / 2;
  const S = (x: number) => x * x * x - (x * x * x * x) / 2; // l'integrale del gradino morbido
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < a) return (a * S(u / a)) / tutto;
  if (u <= 1 - c) return (a / 2 + (u - a)) / tutto;
  const x = (u - (1 - c)) / c;
  return (a / 2 + (1 - a - c) + c * (x - S(x))) / tutto;
}

/** Di quanti gradi la camera si è voltata all'istante t (0 se la scena si chiude sulla carta). */
export function giroA(m: Momenti, t: number): number {
  return m.volta ? VOLTA.gradi * voltata(fra(t, m.volta[0], m.volta[1])) : 0;
}

/** Quanto si vede la riga scritta sul cielo all'istante t (0–1): piena, finché non se ne va. */
export function scrittaA(m: Momenti, t: number): number {
  return m.sfuma ? 1 - morbido(fra(t, m.sfuma[0], m.sfuma[1])) : 1;
}

/** A che punto è la trasformazione dalla carta allo spazio con la galassia (0 carta, 1 spazio pieno). */
export function metamorfosiA(m: Momenti, t: number): number {
  return m.trasforma ? morbido(fra(t, m.trasforma[0], m.trasforma[1])) : 0;
}

/** L'inquadratura dell'istante t (l'ultima, oltre la fine). */
export function trattoA(r: Regia, t: number): Tratto {
  return r.tratti.find((x) => t < x.fine) ?? r.tratti[r.tratti.length - 1];
}

/** Quanta luce ha l'immagine di un'inquadratura all'istante t (0–1): sale dal nero, ci torna. */
export function luceDelTratto(x: Tratto, t: number): number {
  let l = 1;
  if (x.entra > 0) l = Math.min(l, morbido(fra(t, x.inizio, x.inizio + x.entra)));
  if (x.esce > 0) l = Math.min(l, 1 - morbido(fra(t, x.fine - x.nero - x.esce, x.fine - x.nero)));
  if (x.nero > 0 && x.esce === 0 && t >= x.fine - x.nero) l = 0;
  return l;
}

/** Quanto si vede il testo di una frase all'istante t (0–1). */
export function opacitaDetta(d: Pick<Detta, "entra" | "pieno" | "esce" | "via">, t: number): number {
  if (t < d.entra || t >= d.via) return 0;
  return t < d.pieno ? morbido(fra(t, d.entra, d.pieno)) : t > d.esce ? 1 - morbido(fra(t, d.esce, d.via)) : 1;
}

/** Una scritta della banda in basso: una frase intera, o un pezzo della riga del registro. `sale`: entra salendo
 *  appena, come ogni frase; i pezzi dopo il primo si danno solo il cambio, senza muoversi. */
export interface Scritta extends Pezzo {
  detta: Detta;
  sale: boolean;
}

/** Le scritte della banda in basso, in ordine: una per frase, e per la riga del registro una per pezzo. */
export function scritteInBasso(r: Regia): Scritta[] {
  return r.dette.flatMap((d) =>
    d.pezzi ? d.pezzi.map((x, i) => ({ ...x, detta: d, sale: i === 0 })) : [{ testo: d.testo, entra: d.entra, pieno: d.pieno, esce: d.esce, via: d.via, detta: d, sale: true }],
  );
}

export function fra(t: number, a: number, b: number): number {
  return Math.max(0, Math.min(1, (t - a) / (b - a)));
}
export function morbido(x: number): number {
  return x * x * (3 - 2 * x);
}

/** Un colpo di luce, a una parte del suo giro: sale in fretta, cala piano (0–1). */
function colpo(giro: number): number {
  const B = BATTITO, fase = giro - Math.floor(giro);
  return fase < B.sale ? morbido(fase / B.sale) : Math.pow(1 - morbido((fase - B.sale) / (1 - B.sale)), 1.35);
}
/** A che giro del suo battito è il seme, da quando la luce «torna» (al primo colmo è a `BATTITO.sale`). */
function giroDelSeme(torna: number, t: number): number {
  return (t - torna - BATTITO.torna) / BATTITO.periodo + BATTITO.sale;
}
/** Quanta luce ambra ha il reattore all'istante t (0–1; zero finché la linea sul suo schermo è piatta). */
export function respiro(m: Momenti, t: number): number {
  const r = m.reattore;
  if (!r || t <= r.alza[0]) return 0;
  return morbido(fra(t, r.alza[0], r.alza[1])) * (REATTORE.fondo + (1 - REATTORE.fondo) * colpo(r.fase + t / REATTORE.periodo));
}

/** Lo schermo del reattore all'istante t: quanto si è alzata la sua onda, e quanta luce fa (0–1). */
export function ondaA(m: Momenti, t: number): [number, number] {
  const alta = m.schermo ? morbido(fra(t, m.schermo[0], m.schermo[1])) : 0;
  return [alta, m.reattore ? respiro(m, t) : SPINTA.luce * alta];
}

/** Quanta luce verde ha il seme all'istante t (0–1): si accende, si spegne, torna; da lì batte piano, e in «La prima
 *  nota» si mette a tempo con il reattore. */
export function battito(m: Momenti, t: number): number {
  if (m.accende === null || t < m.accende) return 0;
  const B = BATTITO;
  const spegne = m.spegne ?? m.accende + 3.4;
  const torna = m.torna ?? spegne + 1.7;
  if (t < spegne) return morbido(fra(t, m.accende, m.accende + B.accende));
  if (t < torna) return 1 - morbido(fra(t, spegne, spegne + Math.min(B.spegne, torna - spegne)));
  const pieno = torna + B.torna;
  if (t < pieno) return morbido(fra(t, torna, pieno));
  // il battito regolare, dal suo colmo
  let giro = giroDelSeme(torna, t);
  const r = m.reattore;
  if (r && t > r.accorda[0]) giro += (r.fase + t / REATTORE.periodo - giro) * morbido(fra(t, r.accorda[0], r.accorda[1]));
  return B.fondo + (1 - B.fondo) * colpo(giro);
}

/** Le inquadrature da fuori: nel vuoto non c'è suono (43, §2), si sentono solo la musica e la voce. */
const FUORI: readonly Ripresa[] = ["muso", "sola", "partenza", "assente", "fuga"];
/** «La stiva piena» e «Doppio fondo»: quanto è forte il brusio in ogni posto, in dB, e quanto è sordo (0 accanto a lui, 1 da dietro le casse
 *  e due paratie). */
const BRUSIO = { nasce: [-16, 0.15], pieno: [-9.5, 0], notte: [-10.5, 0.75], registro: [-20, 1], plancia: [-12, 0.85], mano: [-13, 0.1], lontano: [-16, 0.2] } as const;

/** Quello che serve al motore audio (mondo/finale.rs) per suonare la scena con il suo orologio: le voci con i
 *  loro tempi, la musica, i pochi suoni della nave. */
export function datiPerIlSuono(r: Regia) {
  const m = r.momenti;
  const tratto = (x: Ripresa) => r.tratti.find((y) => y.ripresa === x) ?? null;
  const oblo = tratto("oblo"), registro = tratto("registro"), risveglio = tratto("risveglio"), pugno = tratto("pugno");
  // il radar: un tic a ogni giro (tre secondi), finché il suo schermo è nel quadro
  const tic: number[] = [];
  for (const x of [oblo, tratto("radar")]) if (x) for (let t = x.inizio + 0.9; t < x.fine - 0.3; t += 3) tic.push(r2(t));
  // l'aria della nave, dove si sente: nella stiva, dal casco tolto al sonno (se ne va piano, con lui); in plancia,
  // dal risveglio a quando si esce dalla nave (allo stacco: fuori non c'è suono) o a quando entra la musica
  const aria: { da: number; a: number; entra: number; esce: number }[] = [];
  if (m.aria) aria.push({ da: m.aria[0], a: m.aria[1], entra: 1.2, esce: 2.6 });
  if (risveglio) {
    const fuori = r.tratti.find((x) => x.inizio >= risveglio.fine && FUORI.includes(x.ripresa));
    const fino = Math.min(fuori ? fuori.inizio : r.durata, pugno ? pugno.inizio : r.durata);
    aria.push({ da: r2(risveglio.inizio + 0.3), a: r2(fino), entra: 3.5, esce: fuori && fuori.inizio === fino ? 0.08 : 2 });
  }
  // «La stiva piena»: il brusio, e l'aria della nave sotto di lui; con la musica non c'è né l'uno né l'altra, e fuori nemmeno
  const brusio: { t: number; livello: number; sordo: number; in: number }[] = [];
  const vuota = tratto("vuota"), arnese = tratto("arnese"), notte = tratto("notte");
  const va = (t: number, [livello, sordo]: readonly [number, number], in_: number) => brusio.push({ t: r2(t), livello, sordo, in: in_ });
  const via = (t: number, in_: number) => brusio.push({ t: r2(t), livello: -120, sordo: 1, in: in_ });
  // «Doppio fondo»: in plancia il brusio arriva da sotto il pavimento; accanto al risuonatore è pieno, e su «vendo» finisce
  const D3 = r.dette.find((d) => d.id === "D3"), vendute = tratto("vendute");
  if (m.fondo && pugno && D3 && vendute) {
    aria.push({ da: r2(pugno.inizio + 0.2), a: r2(m.musica! + 1), entra: 2.5, esce: 4 });
    va(D3.inizio - 0.5, BRUSIO.plancia, 3.5);
    va(vendute.inizio, BRUSIO.pieno, 0.4);
    via(m.fondo.spegne[0], FONDO.spegne);
    if (registro) aria.push({ da: r2(registro.inizio + 0.2), a: m.fondo.tace[0], entra: 2.5, esce: 3 });
  }
  if (m.voci && vuota && arnese) {
    va(m.voci.lume - 0.6, BRUSIO.nasce, 5);
    va(m.voci.vene[1], BRUSIO.pieno, 2.5);
    via(arnese.fine - 0.4, 3);
    aria.push({ da: r2(vuota.inizio + 0.2), a: r2(m.musica! + 1), entra: 2.5, esce: 4 });
    if (notte) {
      va(notte.inizio, BRUSIO.notte, 3.5);
      via(notte.fine, 0.08);
      aria.push({ da: notte.inizio, a: notte.fine, entra: 2.5, esce: 0.08 });
    }
    if (registro) {
      va(registro.inizio + 0.2, BRUSIO.registro, 2.5);
      via(m.voci.chiude, 3);
      aria.push({ da: r2(registro.inizio + 0.2), a: m.voci.chiude, entra: 2.5, esce: 3 });
    }
  }
  // «Due lettere»: il brusio nella mano, vicino; quando lo si vede da lontano un poco più giù; tace con la chiusa
  const due = m.due;
  if (due?.voci) {
    va(due.voci[0] - 0.4, BRUSIO.mano, 2.5);
    const siede = tratto("siede");
    if (siede) va(siede.inizio, BRUSIO.lontano, 2.0);
    via(due.voci[1], 2.6);
  }
  return {
    durata: r.durata,
    // le frasi che una voce dice davvero: quelle di William, e la riga del registro del computer di bordo
    voci: r.dette.filter((d) => d.id && d.sentita).map((d) => ({ sigla: d.id!, t: d.inizio })),
    portello: m.portello,
    fermi: m.fermi,
    casco: m.casco,
    aria,
    re: m.re,
    tic,
    musica: m.musica,
    // «La prima nota»: la sua musica, con il re tenuto che cade quando le due luci vanno a tempo, e se ne va prima
    // della fine; la nota del reattore, dalla linea che si alza alla carta che diventa spazio
    brano: m.reattore ? "C2" : m.voci ? "C3" : m.fondo ? "C4" : due ? "C5" : "C1",
    accordo: m.reattore ? m.reattore.accorda[1] : null,
    congeda: m.congeda,
    canto: m.reattore ? [...m.reattore.alza, ...m.reattore.tace] : null,
    // «Mani vuote»: senza musica, l'aria della plancia e la nota bassa del reattore
    quiete: m.quiete,
    // «La stiva piena»: il brusio del risuonatore; la sua musica se ne va prima della notte (`congeda`), e torna per l'accordo
    // con cui finisce quando la carta del registro diventa spazio
    brusio,
    chiude: m.voci ? m.voci.chiude : null,
    // «Doppio fondo»: il cassetto comincia a scorrere, è chiuso
    cassetto: m.fondo ? [m.fondo.cassetto[1], m.fondo.cassetto[2]] : null,
    // la musica sale quando la voce tace sulla partenza, e torna sotto prima della riga del registro
    sale: m.sola !== null && registro ? [r2(m.sola + 0.6), r2(registro.inizio - 0.4)] : null,
    rele: [m.sblocco, m.rimetto].filter((x): x is number => x !== null),
    spinta: m.spinta,
    // «Due lettere»: niente portello; la ventola della tuta e gli ultimi respiri dall'inizio, la ventola si ferma con il visore;
    // la nave che trema e poi si muove
    ...(due ? { portello: null, ventola: due.spegne[0], respiro: 0.2, trema: due.trema, muove: due.muove } : {}),
  };
}

/** I secondi come li mostra la barra di revisione. */
export const formatoTempo = (t: number) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0").replace(".", ",")}`;
};
