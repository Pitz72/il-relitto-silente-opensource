// ============================================================================
//  Le battute dei finali (43-le-scene-dei-finali.md, §4, §5, §19 e §24–§27): il risveglio comune, «Vivi», «La prima nota»,
//  «Mani vuote», «La stiva piena», «Doppio fondo» e «Due lettere», divisi nelle frasi a cui si aggancia ogni immagine. Le parole sono quelle di
//  `relitto-silente/finali.fav`, lettera per lettera: una prova le confronta con il file del gioco.
//
//  La scena non ha un testo suo: legge quello che il motore ha stampato per quella partita (le varianti
//  comprese) e ci riconosce le battute, in ordine. Quello che non riconosce (un testo cambiato dopo) resta una
//  battuta senza nome: si legge sopra l'immagine di prima, con la regola dei tempi dell'intro.
//  Puro: niente React, niente DOM.
// ============================================================================

/** I finali che hanno la loro scena, con il nome che dà loro il gioco. */
export const CON_LA_SCENA = ["vivi", "prima-nota", "mani-vuote", "stiva-piena", "doppio-fondo", "due-lettere"] as const;
export type FinaleInScena = (typeof CON_LA_SCENA)[number];
export const haLaScena = (finale: string): finale is FinaleInScena => (CON_LA_SCENA as readonly string[]).includes(finale);

export interface Frase {
  /** la sigla: R il risveglio, V «Vivi», N «La prima nota», M «Mani vuote», S «La stiva piena», D «Doppio fondo», L «Due
   *  lettere»; è anche
   *  il nome del file della voce (`FP-R1.mp3`; la riga del registro no, `DEL_COMPUTER`) */
  id: string;
  testo: string;
  /** c'è solo in certe partite: che cosa deve essere successo */
  se?: string;
  /** c'è quando non c'è quella con questa sigla (l'altra metà di un «altrimenti» del testo) */
  invece?: string;
  /** c'è quando c'è una di queste (il seguito di una frase che ha due varianti) */
  con?: readonly string[];
  /** c'è solo in questi finali (se non è detto, in tutti quelli con il risveglio: «Due lettere» non ce l'ha) */
  solo?: readonly FinaleInScena[];
}

/** i due finali con il seme nel pugno: «La prima nota» comincia come «Vivi» */
const COL_SEME = ["vivi", "prima-nota"] as const;
/** il finale senza il risveglio: William resta dove l'aria è finita */
const DUE = ["due-lettere"] as const;

/** Il risveglio comune (finali.fav, il demone prima dei «vinci»), «Vivi», «La prima nota», «Mani vuote», «La stiva
 *  piena» e «Doppio fondo», nell'ordine in cui si dicono. */
export const FRASI: readonly Frase[] = [
  { id: "R1", testo: "Il portello interno si chiude alle mie spalle." },
  { id: "R2", testo: "Mi strappo il casco prima che la pressione sia pareggiata, e l'aria fredda della stiva mi entra nei polmoni tutta insieme. È aria di casa." },
  { id: "R3", testo: "Sotto il pavimento il reattore tiene il suo re, e per la prima volta lo sento: è lo stesso del sonaglio, nella cella del Piccolo.", se: "la nota è il sonaglio" },
  { id: "R4", testo: "Il pavimento si avvicina. Dormo." },
  { id: "R5", testo: "Mi sveglio in plancia, sulla mia poltrona. Non ricordo di esserci salito." },
  { id: "R6", testo: "Fuori dall'oblò non c'è niente: il radar batte il vuoto e ridà vuoto." },
  { id: "R7", testo: "I cavi degli arpioni risultano riavvolti, e non ricordo di averli mollati." },
  { id: "R8", testo: "Forse la massa nera è andata alla deriva. Forse non c'è mai stata, e un uomo solo, con poca aria e meno sonno, si è inventato una compagnia." },
  { id: "V1", testo: "Mi accorgo di avere il pugno chiuso, e non so da quanto.", solo: COL_SEME },
  { id: "V2", testo: "Lo apro.", solo: COL_SEME },
  { id: "V3", testo: "Dentro c'è il seme, scuro, piccolo, di nessun valore per nessun compratore al mondo.", solo: COL_SEME },
  { id: "V4", testo: "E allora, come se aspettasse proprio questo, dentro il seme si accende un battito di luce verde. Si spegne. Torna.", solo: COL_SEME },
  { id: "V5", testo: "Ho rifatto la strada di un altro, dalla giuntura alla serra, e anche il mezzo metro che a lui è mancato.", se: "le tracce sono almeno quattro", solo: COL_SEME },
  { id: "V6", testo: "Su una placca, laggiù, accanto a due lettere ce ne sono altre due.", se: "il segno è la firma", solo: ["vivi"] },
  { id: "V7", testo: "Su una placca, laggiù, una frase adesso arriva in fondo.", se: "il segno è la parola", solo: ["vivi"] },
  { id: "V8", testo: "Da qualche parte una domanda ha smesso di ricominciare.", se: "la risposta è vera", solo: ["vivi"] },
  { id: "V9", testo: "Le voci le ho lasciate laggiù, ai piedi di chi le aveva.", se: "la restituzione è fatta", solo: ["vivi"] },
  { id: "V10", testo: "Non c'è nessuno a cui dirlo, e il silenzio della plancia, per la prima volta, non mi basta.", solo: COL_SEME },
  { id: "V11", testo: "Lo appoggio sul ripiano, proprio davanti alla poltrona, in un punto dove mi cadrà l'occhio ogni volta.", solo: COL_SEME },
  { id: "V12", testo: "Prima o poi gli troverò un posto più sicuro, una teca, qualcosa di stagno: alla prima sosta.", solo: COL_SEME },
  { id: "V13", testo: "Yusuf aspetta la mia chiamata. Non lo chiamerò.", se: "la promessa è il carico", solo: ["vivi"] },
  { id: "V14", testo: "Sblocco i comandi, rimetto in asse i giroscopi, do mezza spinta di prua.", solo: COL_SEME },
  { id: "V15", testo: "Il reattore ricomincia a cantare il suo re, sotto il pavimento, e la Santa Maria si allontana.", solo: ["vivi"] },
  { id: "N1", testo: "Il reattore ricomincia a cantare il suo re, sotto il pavimento.", solo: ["prima-nota"] },
  { id: "N2", testo: "Nel seme, la luce verde batte a tempo.", solo: ["prima-nota"] },
  { id: "N3", testo: "Due cose che non si sono mai conosciute tengono la stessa nota, e nessuno le sente tranne me.", solo: ["prima-nota"] },
  { id: "N4", testo: "Basta così.", solo: ["prima-nota"] },
  { id: "V16", testo: "Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Rotta ripresa. Carico: nessuno.", solo: COL_SEME },
  { id: "M1", testo: "Mi guardo le mani.", solo: ["mani-vuote"] },
  { id: "M2", testo: "Sono vuote.", solo: ["mani-vuote"] },
  // una frase sola in tre prese: a ogni virgola uno strumento diverso
  { id: "M3", testo: "Lo scanner non ha registrazioni,", solo: ["mani-vuote"] },
  { id: "M4", testo: "il radar non ha tracce,", solo: ["mani-vuote"] },
  { id: "M5", testo: "il visore ha la cifra dell'aria che ho consumato e nessuna spiegazione.", solo: ["mani-vuote"] },
  { id: "M6", testo: "Il seme l'ho lasciato dov'era. L'ultima voce mi aveva chiesto di non prendere, o forse no: fra un vuoto e l'altro, non lo saprò mai.", se: "il seme è nel santuario centrale", solo: ["mani-vuote"] },
  { id: "M7", testo: "Il risuonatore l'ho posato ai piedi del sostegno, e le voci sono rimaste a casa loro.", se: "la restituzione è fatta", solo: ["mani-vuote"] },
  { id: "M8", testo: "Restano sei settimane di stiva vuota, e Yusuf da chiamare.", solo: ["mani-vuote"] },
  { id: "M9", testo: "L'aria della plancia è buona.", solo: ["mani-vuote"] },
  { id: "M10", testo: "Per oggi, basta quella.", solo: ["mani-vuote"] },
  { id: "M11", testo: "Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Nessun evento da registrare.", solo: ["mani-vuote"] },
  { id: "S1", testo: "Poi lo sento: un brusio che viene da giù, dalla stiva, dove ho lasciato il risuonatore.", solo: ["stiva-piena"] },
  { id: "S2", testo: "La nave non c'è più, ma le sue voci sì, tutte insieme.", solo: ["stiva-piena"] },
  { id: "S3", testo: "Yusuf richiama prima che io lo chiami. Ha già un compratore, su Ganimede, uno che paga e non chiede da dove arriva la roba.", se: "la promessa è carico", solo: ["stiva-piena"] },
  { id: "S4", testo: "Chiamo Yusuf. Non mi chiede da dove arriva la roba: in due giorni ha un compratore, su Ganimede, uno che paga e non fa domande.", invece: "S3", solo: ["stiva-piena"] },
  { id: "S5", testo: "A qualcuno, laggiù, avevo detto che ero venuto per vendere. Almeno quello era vero.", se: "l'onestà è detta", solo: ["stiva-piena"] },
  { id: "S6", testo: "Quando chiudo, il margine sul quadrante è verde per la prima volta in un anno.", solo: ["stiva-piena"] },
  { id: "S7", testo: "La notte, in stiva, il risuonatore continua a dire nomi.", solo: ["stiva-piena"] },
  { id: "S8", testo: "Il seme è rimasto su una nave che non c'è più.", solo: ["stiva-piena"] },
  { id: "S9", testo: "Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Carico: un manufatto, origine non dichiarata. Destinazione: Magazzino Quattro.", solo: ["stiva-piena"] },
  { id: "D1", testo: "Mi accorgo di avere il pugno chiuso.", solo: ["doppio-fondo"] },
  { id: "D2", testo: "Dentro c'è il seme, scuro.", solo: ["doppio-fondo"] },
  { id: "D3", testo: "Da giù, dalla stiva, sale il brusio del risuonatore.", solo: ["doppio-fondo"] },
  { id: "D4", testo: "Le voci le vendo.", solo: ["doppio-fondo"] },
  { id: "D5", testo: "Yusuf trova il compratore in due giorni, su Ganimede, e il margine torna verde.", solo: ["doppio-fondo"] },
  // una frase sola in due prese: il cassetto, e poi la teca
  { id: "D6", testo: "Il seme lo tengo: prima in un cassetto della plancia,", solo: ["doppio-fondo"] },
  { id: "D7", testo: "poi in una teca, e a nessuno dico che esiste.", solo: ["doppio-fondo"] },
  { id: "D8", testo: "Ogni tanto, quando sono solo, nella teca batte un poco di luce verde.", solo: ["doppio-fondo"] },
  { id: "D9", testo: "Registro di bordo, TSC-1972. Operatore W. T. Eriksonn. Carico: un manufatto. Nient'altro da dichiarare.", solo: ["doppio-fondo"] },
  // «Due lettere»: l'aria a zero. Niente risveglio e niente registro: la scena comincia dalla cifra del visore, e finisce
  // con la nave che se ne va o con chi passerà di qui fra centocinquant'anni. Le frasi divise come le prese del copione
  // (FI-007a…k), tranne la taglierina, che qui è in quattro perché la voce aspetti la mano che incide
  { id: "L1", testo: "La cifra sul visore è a zero, e il visore non ha più niente da dirmi.", solo: DUE },
  { id: "L2", testo: "Nella mano il brusio continua: le voci hanno bevuto anche l'ultima aria, e vanno avanti senza di me.", se: "ho il risuonatore", solo: DUE },
  { id: "L3", testo: "Mi siedo sullo scafo nero, e i magneti degli stivali mi tengono giù. A pochi metri il boccaporto della Santa Maria fa la sua luce gialla.", se: "sono sullo scafo", solo: DUE },
  { id: "L4", testo: "Mi siedo. La schiena trova una parete, le gambe si allungano da sole.", invece: "L3", solo: DUE },
  { id: "L5", testo: "Intorno, nel buio, il groviglio si avvicina piano al poco calore che mi resta.", se: "sono nella sala delle teche", solo: DUE },
  { id: "L6", testo: "Regolo la taglierina al minimo, l'ultima volta, e la porto allo scafo, accanto alla mano.", se: "ho la taglierina, sullo scafo", solo: DUE },
  { id: "L7", testo: "Regolo la taglierina al minimo, l'ultima volta, e la porto alla parete accanto alla spalla.", se: "ho la taglierina, non sullo scafo", solo: DUE },
  { id: "L8", testo: "Incido una lettera, piano.", con: ["L6", "L7"], solo: DUE },
  { id: "L9", testo: "Poi la seconda.", con: ["L6", "L7"], solo: DUE },
  { id: "L10", testo: "Il nome intero, a chi lo direi?", con: ["L6", "L7"], solo: DUE },
  { id: "L11", testo: "Non ho niente con cui incidere. Resto con le mani in grembo, e va bene anche così.", invece: "L8", solo: DUE },
  { id: "L12", testo: "Nella serra, su una placca, le mie due lettere ci sono già, accanto alle sue.", se: "il segno è la firma", solo: DUE },
  { id: "L13", testo: "Sotto di me la nave trema, e poi, dopo tanto tempo, si muove. Mi porta con sé.", se: "la fuga è iniziata", solo: DUE },
  { id: "L14", testo: "Fra centocinquant'anni, forse, qualcuno passerà di qui con un faro acceso, e si chinerà a leggere.", invece: "L13", solo: DUE },
];

/** Le frasi dette dal computer di bordo invece che da William. Nessuna per «Vivi»: per decisione dell'autore
 *  (6 dicembre 2026, documento 43 §16, omaggio a Star Trek) la riga del registro di bordo la scrive e la legge
 *  sempre William. Resta il meccanismo vuoto per eventuali voci di servizio future. */
export const DEL_COMPUTER: ReadonlySet<string> = new Set();

/** Una battuta della scena: una frase riconosciuta (con la sua sigla) o un testo che la tabella non conosce. */
export interface Battuta {
  id: string | null;
  testo: string;
}

/** Il testo come lo confronta la scena: gli apostrofi dritti, gli spazi in fila ridotti a uno. */
export const piano = (testo: string) => testo.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

/** Dove comincia la scena nel testo dell'ultimo turno: la prima frase del risveglio. */
const INIZIO = FRASI[0].testo;
/** «Due lettere» comincia dalla cifra del visore, e finisce con la sua ultima frase (dopo, il motore dice che la partita è
 *  finita, e come ripartire). */
const INIZIO_DUE = FRASI.find((f) => f.id === "L1")!.testo;
const FINE_DUE = FRASI.filter((f) => f.id === "L13" || f.id === "L14").map((f) => f.testo);
/** Dove finisce: la riga che William firma, che nel testo è una riga a sé. */
const RIGA = /^Registro di bordo, /;

/** Il testo dell'ultimo turno come lo vuole `battuteDelTesto`: quello di tutti i suoi eventi, in fila. */
export const testoDelTurno = (eventi: readonly { testo: string }[]) => eventi.map((e) => e.testo).join("\n");

/** Le battute della scena nel testo che il motore ha stampato per l'ultimo turno (tutti i suoi eventi, in fila):
 *  dal portello che si chiude alla riga del registro (quello che il motore stampa dopo non è della scena).
 *  `null` se il testo non è quello di un finale con il risveglio: allora la scena non si fa, e il finale resta
 *  com'era, nel diario. */
export function battuteDelTesto(testo: string): Battuta[] | null {
  const intero = piano(testo);
  const due = intero.indexOf(INIZIO_DUE);
  if (due >= 0 && intero.indexOf(INIZIO) < 0) {
    let fine = -1;
    for (const f of FINE_DUE) {
      const i = intero.indexOf(f, due);
      if (i >= 0) fine = Math.max(fine, i + f.length);
    }
    return fine < 0 ? null : riconosci(intero.slice(due, fine));
  }
  const righe = testo.split("\n");
  const ultima = righe.findIndex((r) => RIGA.test(r.trim()));
  if (ultima < 0) return null;
  const tutto = piano(righe.slice(0, ultima + 1).join("\n"));
  const da = tutto.indexOf(INIZIO);
  if (da < 0) return null;
  return riconosci(tutto.slice(da));
}

/** Le battute di un pezzo di testo che comincia con una frase nota: le frasi della tabella, in fila, e quello che la
 *  tabella non conosce fra l'una e l'altra. */
function riconosci(testo: string): Battuta[] {
  let resto = testo.trim();
  const fuori: Battuta[] = [];
  while (resto.length) {
    const nota = FRASI.find((f) => resto.startsWith(f.testo));
    if (nota) {
      fuori.push({ id: nota.id, testo: nota.testo });
      resto = resto.slice(nota.testo.length).trimStart();
      continue;
    }
    // un testo che la tabella non conosce: fino alla prossima frase nota, o fino in fondo
    let fine = resto.length;
    for (const f of FRASI) {
      const i = resto.indexOf(f.testo);
      if (i > 0 && i < fine) fine = i;
    }
    fuori.push({ id: null, testo: resto.slice(0, fine).trim() });
    resto = resto.slice(fine).trimStart();
  }
  return fuori;
}

/** Le parole di una frase, come le conta la regola dei tempi (e come le segna la voce). */
export const parole = (testo: string) => testo.split(/\s+/).filter(Boolean);

/** Il testo con gli apostrofi tipografici, come si mostra sullo schermo (la sola trasformazione permessa: 06, §7). */
export const tipografico = (testo: string) => testo.replace(/'/g, "’");

/** Le frasi che un finale può dire, varianti comprese. */
export const frasiDi = (finale: FinaleInScena) => FRASI.filter((f) => (f.solo ? f.solo.includes(finale) : finale !== "due-lettere"));

/** Le battute di una partita scelta a mano (per la revisione e per il filmato): quali varianti ci sono, e di quale
 *  finale. */
export function battuteDi(varianti: readonly string[], finale: FinaleInScena = "vivi"): Battuta[] {
  // in ordine: una frase con `invece` o `con` guarda quelle che la precedono
  const ci = new Set<string>();
  for (const f of frasiDi(finale)) if (f.con ? f.con.some((x) => ci.has(x)) : f.invece ? !ci.has(f.invece) : !f.se || varianti.includes(f.id)) ci.add(f.id);
  return frasiDi(finale)
    .filter((f) => ci.has(f.id))
    .map((f) => ({ id: f.id, testo: f.testo }));
}
