// ============================================================================
//  L'app, dall'avvio alla partita (06-app-desktop.md, §4.6, §10, §18.3; gli
//  appunti dell'autore del 15 ottobre 2026).
//    all'avvio      lo schermo intero, nero; il motore comincia a caricarsi,
//                   dietro. Dopo un attimo il cartello fermo: una produzione
//                   Runtime Multimedia, realizzato con Favella1, con i due
//                   marchi (loghi/Cartello.tsx; l'autore, 16 novembre 2026:
//                   i loghi animati passano soltanto prima dell'intro; Esc lo
//                   salta). Poi la dichiarazione su come è nato il gioco. I
//                   riconoscimenti non ci sono più (decisione dell'autore,
//                   19 ottobre 2026): sono i titoli di coda
//    il menu        Continua, Nuova partita, Carica, Opzioni, Registro dei
//                   finali, Riconoscimenti, Esci, sopra la scena finale
//                   dell'intro
//    Nuova partita  i loghi animati e l'intro (Esc li salta), poi la plancia
//    il gioco       dalla pausa si torna al menu: la partita resta nel motore,
//                   e Continua la riprende
//    i titoli       dopo un finale («Titoli di coda») o da «Riconoscimenti»
//                   nel menu: scorrono con la loro musica, poi il menu
//  I finali raggiunti si scrivono nel registro dei finali, su disco.
//  RELITTO_PROVA=finali (o ?prova=finali nel browser): la prova dei sei finali
//  attraverso l'interfaccia (prova/finali.ts), con il seme 1; alla fine il
//  rapporto, e nell'eseguibile si esce.
// ============================================================================
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { avviaMotore, MOTORE_FALLITO, usaPassoMotore } from "./motore/condiviso";
import { tavolozza, variabiliCss } from "./stile/atmosfere";
import { attributiSchermo, opzioniRicordate, qualitaDi, useMovimentoRidotto, useOpzioni } from "./stile/opzioni";
import { comando, dentroTauri } from "./lib/tauri";
import { ricordaSchermoIntero, schermoIntero } from "./lib/finestra";
import { mosseGiocate, salvaUscendo, type Uscita } from "./gioco/uscita";
import Riparo from "./riparo/Riparo";
import { maiuscola } from "./lib/italiano";
import { ANNULLATO, cercaAggiornamento, FERMO, FINTO, FIRMA, type Esito, type Segnale } from "./aggiornamenti";
import { DEMO } from "./demo";
import Aggiornamento from "./menu/Aggiornamento";
import FinestraNovita from "./menu/FinestraNovita";
import { daMostrare, leggiVista, ricordaVista, righeDalleNote, type Novita as NovitaVersione } from "./menu/novita";
import type { Avanzamento } from "./menu/avanzamento";
import { avviaSuono, menuSuono, mixSuono, suonaTocco, suonoVivo, vociDelFinale } from "./gioco/suono";
import { battuteDelTesto, CON_LA_SCENA, DEL_COMPUTER, frasiDi, haLaScena, type Battuta, type FinaleInScena } from "./finali/frasi";
import { gestoDelClic } from "./gioco/tocco";
import { clicDiTroppo } from "./gioco/gesti";
import { archivio, domandaDiCarica, sorteDellaPartita, type Posto } from "./gioco/salvataggi";
import type { Inizio } from "./gioco/Gioco";
import { Avviso, Conferma, PannelloOpzioni, Salvataggi, useAvviso, type Domanda } from "./gioco/pannelli/Pannelli";
import Menu, { type VoceMenu } from "./menu/Menu";
import RegistroFinali from "./menu/RegistroFinali";
import { automaticoDaPerdere, daContinuare, dettaglioDi } from "./menu/continua";
import { conFinale, type VoceRegistro } from "./menu/registro";
import { leggiRegistro, scriviRegistro } from "./menu/registroSuDisco";
import "./stile/base.css";
import "./menu/menu.css";
import "./loghi/caratteri.css";

const Gioco = lazy(() => import("./gioco/Gioco"));
const Intro = lazy(() => import("./intro/Intro"));
const Finale = lazy(() => import("./finali/Finale"));
const Titoli = lazy(() => import("./riconoscimenti/Titoli"));
const Loghi = lazy(() => import("./loghi/Loghi"));
const Cartello = lazy(() => import("./loghi/Cartello"));
const Dichiarazione = lazy(() => import("./riconoscimenti/Dichiarazione"));
const FineDemo = lazy(() => import("./riconoscimenti/FineDemo"));

/** Il nero prima del cartello: «avvii il gioco, va in fullscreen nero; dopo un secondo…» */
const NERO = 400;
/** I loghi prima dell'intro aspettano che l'intro sia pronta (vedi sotto), ma non più di così (ms). */
const ATTESA_INTRO = 8000;

const VERSIONE = __VERSIONE__;
type VersioneNuova = Extract<Esito, { tipo: "nuova" }>;
/** La partita in corso non si è salvata prima di aggiornare: il segno, davanti al motivo, nell'errore del pannello. */
const PARTITA_NON_SALVATA = "partita-non-salvata: ";
const NOVITA = __NOVITA__;
/** Lo sviluppo, con ?novita: la finestra delle novità con le righe della prossima versione. */
const PROVA_NOVITA = import.meta.env.DEV && new URLSearchParams(location.search).has("novita");
/** Lo sviluppo, con ?nuova: dritti all'intro di una partita nuova (con &da=150, da quel secondo), per
 *  provare la fine dell'intro, che si apre sul gioco. */
const PROVA_NUOVA = import.meta.env.DEV && new URLSearchParams(location.search).has("nuova");

type Schermata =
  | { tipo: "nero" }
  | { tipo: "cartello" }
  | { tipo: "titoli" }
  | { tipo: "finedemo" }
  | { tipo: "avvisodemo" }
  | { tipo: "dichiarazione" }
  | { tipo: "menu" }
  | { tipo: "intro" }
  | { tipo: "gioco"; inizio: Inizio; chiave: number };

type PannelloMenu = null | "carica" | "opzioni" | "registro" | "novita";

/** Il clima del menu, della dichiarazione e dei titoli: il relitto, nella membrana. */
const STILE = variabiliCss(tavolozza({ atmosfera: "relitto", forma: "membrana", stanza: null, protezione: false, ipossia: false }), null) as CSSProperties;

export default function Relitto({ prova }: { prova?: "finali" } = {}) {
  const [opzioni, cambiaOpzioni] = useOpzioni();
  const ridotto = useMovimentoRidotto(opzioni.movimento);
  const passo = usaPassoMotore();
  const [schermata, setSchermata] = useState<Schermata>({ tipo: "nero" });
  /** c'è una partita nel motore, non finita: Continua la riprende */
  const [inCorso, setInCorso] = useState(false);
  const [registro, setRegistro] = useState<VoceRegistro[]>([]);
  const registroRef = useRef<VoceRegistro[]>([]);
  const [posti, setPosti] = useState<Posto[] | null>(null);
  const [dove, setDove] = useState("");
  /** l'elenco dei salvataggi non si è letto: il motivo (revisione 44, PAG-4) */
  const [erroreDeiPosti, setErroreDeiPosti] = useState<string | null>(null);
  const postiRef = useRef<Posto[] | null>(null);
  postiRef.current = posti;
  const [pannello, setPannello] = useState<PannelloMenu>(null);
  const [domanda, setDomanda] = useState<Domanda | null>(null);
  const [avviso, mostraAvviso, chiudiAvviso] = useAvviso();
  /** l'aggiornamento in corso: il pannello con la barra (menu/Aggiornamento.tsx), e il suo «Annulla» (revisione 37, M2). Il
   *  segnale sta con il suo scaricamento: uno solo per tutti fermava sempre l'ultimo, e gli altri installavano (revisione 44, PAG-8) */
  const [aggiornamento, setAggiornamento] = useState<{ versione: string; avanzamento: Avanzamento; errore: string | null; segnale: Segnale } | null>(null);
  /** una versione trovata, che aspetta di essere chiesta */
  const [trovata, setTrovata] = useState<{ nuova: VersioneNuova; aMano: boolean } | null>(null);
  /** chi gioca ha chiesto di cercare una versione nuova, e la rete non ha ancora risposto */
  const [cerco, setCerco] = useState(false);
  /** la partita non si è salvata: uscire lo stesso? Sta sopra qualunque schermata, anche il gioco e le scene */
  const [domandaDiUscita, setDomandaDiUscita] = useState<Domanda | null>(null);
  /** le novità da mostrare (menu/FinestraNovita.tsx), e se si è già deciso, in questo avvio */
  const [novita, setNovita] = useState<NovitaVersione[]>([]);
  const [novitaDecise, setNovitaDecise] = useState(false);
  const partite = useRef(0);

  // all'avvio: il nero, poi il cartello; il registro dei finali si legge
  useEffect(() => {
    const t = setTimeout(() => setSchermata((s) => (s.tipo === "nero" ? (PROVA_NUOVA ? { tipo: "intro" } : DEMO ? { tipo: "avvisodemo" } : { tipo: "cartello" }) : s)), NERO);
    if (PROVA_NUOVA) void avviaMotore().catch(() => undefined);
    void leggiRegistro().then((r) => {
      registroRef.current = r;
      setRegistro(r);
    });
    return () => clearTimeout(t);
  }, []);

  const lettura = useRef<Promise<void>>(Promise.resolve());
  const leggiPosti = useCallback(() => {
    lettura.current = (async () => {
      try {
        const a = archivio();
        setDove(await a.dove());
        setPosti(await a.elenco());
        setErroreDeiPosti(null);
      } catch (e) {
        // una cartella che non risponde (negata, su un disco che non c'è, tenuta dall'antivirus) dava il menu di chi non ha
        // mai giocato, senza una parola: si dice, e resta scritto (revisione 44, PAG-4)
        const motivo = String(e instanceof Error ? e.message : e);
        setPosti([]);
        setErroreDeiPosti(motivo);
        mostraAvviso(`Non riesco a leggere i salvataggi: ${motivo}. Le partite di prima non sono perse: chiudi il gioco e riaprilo.`, true, true);
      }
    })();
    return lettura.current;
  }, [mostraAvviso]);
  useEffect(() => {
    if (schermata.tipo === "menu") void leggiPosti();
  }, [schermata.tipo, leggiPosti]);

  // ---- le novità dopo un aggiornamento (nota dell'autore del 19 ottobre 2026; menu/novita.ts): al
  // primo arrivo al menu con una versione diversa dall'ultima vista. Si decide quando i salvataggi
  // sono letti: con il registro dei finali e le opzioni dicono se qui si era già giocato. Le prove
  // non le vedono e non le ricordano
  useEffect(() => {
    if (schermata.tipo !== "menu" || novitaDecise || posti === null) return;
    setNovitaDecise(true);
    if (prova !== undefined || DEMO) return;
    if (PROVA_NOVITA) {
      setNovita([{ versione: "non ancora rilasciata", data: "", righe: NOVITA.prossima }]);
      setPannello("novita");
      return;
    }
    const tracce = registroRef.current.length > 0 || posti.some((p) => p.presente) || opzioniRicordate();
    const { mostra, ricorda } = daMostrare(NOVITA.elenco, leggiVista(), VERSIONE.gioco, tracce);
    if (ricorda) ricordaVista(VERSIONE.gioco);
    if (mostra.length) {
      setNovita(mostra);
      setPannello("novita");
    }
  }, [schermata.tipo, novitaDecise, posti, prova]);

  /** la scena del finale, sopra il gioco (documento 43): le battute di questa partita, e chi si sente (William
   *  nelle sue frasi, il computer di bordo nella riga del registro) */
  const [scena, setScena] = useState<{ finale: FinaleInScena; battute: Battuta[]; voce: boolean; computer: boolean; aria: number | null } | null>(null);
  /** cresce quando la scena non si è potuta fare: il gioco fa suonare il suo ultimo turno com'era */
  const [scenaMancata, setScenaMancata] = useState(0);

  const gioca = useCallback((inizio: Inizio) => {
    setPannello(null);
    setScena(null);
    setSchermata({ tipo: "gioco", inizio, chiave: ++partite.current });
  }, []);

  // la fine dell'intro (09-intro-storyboard.md, H): la partita parte sotto l'intro, che resta sopra
  // finché la plancia non è andata nella lente del gioco, e poi si apre su di lui. Saltata prima, la
  // partita parte quando l'intro se ne va
  const [introSopra, setIntroSopra] = useState(false);
  // i loghi passano di nuovo subito prima dell'intro: sono l'inizio della cinematica d'apertura (documento
  // 09, §16; l'autore, 14 novembre 2026). L'intro è già montata sotto, ferma, e parte quando finiscono
  const [loghiPrima, setLoghiPrima] = useState(false);
  const finitiILoghi = useCallback(() => setLoghiPrima(false), []);
  // e partono quando l'intro è pronta: la sua preparazione (la nave e i cieli nella scheda video, Intro.tsx) tiene
  // fermo il disegno per qualche secondo, e il logo di Runtime restava nero mentre il suo suono andava avanti
  // (l'autore, 16 novembre 2026: «si sente l'audio ma parte in nero e il logo non appare fino a che l'animazione
  // non è finita»). Prima, qualche istante di nero
  const [introPronta, setIntroPronta] = useState(false);
  const pronteLeImmagini = useCallback(() => setIntroPronta(true), []);
  // e quando il motore del gioco ha finito di caricarsi: i suoi due blocchi (più di mezzo secondo l'uno, misurati
  // in ottobre) cadevano sui loghi o sull'inizio dell'intro, se si sceglieva «Nuova partita» subito dopo la
  // dichiarazione (revisione 37, M7). Nell'uno e nell'altro caso, non oltre ATTESA_INTRO
  const [attesaFinita, setAttesaFinita] = useState(false);
  const motorePronto = passo === "pronto" || passo === MOTORE_FALLITO;
  useEffect(() => {
    if (!loghiPrima) return;
    setAttesaFinita(false);
    const t = setTimeout(() => {
      setIntroPronta(true);
      setAttesaFinita(true);
    }, ATTESA_INTRO);
    return () => clearTimeout(t);
  }, [loghiPrima]);
  const partitaSotto = useRef(false);
  const partitaDallIntro = useCallback(() => {
    if (partitaSotto.current) return;
    partitaSotto.current = true;
    setIntroSopra(true);
    gioca({ tipo: "nuova", seme: prova ? 1 : undefined });
  }, [gioca, prova]);
  const fineIntro = useCallback(() => {
    if (!partitaSotto.current) gioca({ tipo: "nuova", seme: prova ? 1 : undefined });
    partitaSotto.current = false;
    setIntroSopra(false);
  }, [gioca, prova]);

  const alMenu = useCallback(
    (esito: string, messaggio?: string) => {
      if (esito !== "invariata") setInCorso(esito === "in_corso");
      setScena(null);
      setSchermata({ tipo: "menu" });
      if (messaggio) mostraAvviso(messaggio, true);
    },
    [mostraAvviso],
  );

  /** il finale nel registro dei finali (la prima volta) */
  const segnaFinale = useCallback((finale: string, riga: string | null) => {
    const nuovo = conFinale(registroRef.current, finale, riga, new Date().toISOString());
    if (nuovo.length === registroRef.current.length) return;
    registroRef.current = nuovo;
    setRegistro(nuovo);
    registroDaScrivere.current = true;
    void scriviRegistro(nuovo).then(
      () => void (registroDaScrivere.current = false),
      () => undefined,
    );
  }, []);
  /** il registro dei finali non si è scritto: tornando al menu si riprova, e se non riesce si dice (revisione 44, DAT-8: il
   *  finale restava nel menu fino alla chiusura, e poi non c'era più) */
  const registroDaScrivere = useRef(false);
  useEffect(() => {
    if (schermata.tipo !== "menu" || !registroDaScrivere.current) return;
    void scriviRegistro(registroRef.current).then(
      () => void (registroDaScrivere.current = false),
      (e: unknown) => mostraAvviso(`Il registro dei finali non si scrive: ${String(e instanceof Error ? e.message : e)}`, true, true),
    );
  }, [schermata.tipo, mostraAvviso]);

  // dopo il cartello, la dichiarazione
  const dopoIlCartello = useCallback(() => setSchermata({ tipo: "dichiarazione" }), []);

  // il motore comincia a caricarsi finito il cartello (revisione 25, M1): l'importazione del ponte e la
  // compilazione sono chiamate sincrone di Pyodide, e fermavano per quasi un secondo i loghi che stavano qui
  // (e fermerebbero le dissolvenze del cartello). La dichiarazione è un testo fermo: regge l'attesa. Un attimo
  // dopo, perché la sua dissolvenza d'entrata cominci prima
  const versoIlMotore = schermata.tipo !== "nero" && schermata.tipo !== "cartello";
  useEffect(() => {
    if (!versoIlMotore) return;
    const t = setTimeout(() => void avviaMotore().catch(() => undefined), 300);
    return () => clearTimeout(t);
  }, [versoIlMotore]);

  // i titoli di coda: dopo un finale la partita è finita, e Continua non la riprende
  const aiTitoli = useCallback(() => {
    setInCorso(false);
    setScena(null);
    setSchermata({ tipo: "titoli" });
  }, []);

  // la demo dell'atto I (demo.ts): finita, la partita non si riprende; dalla lastra si va ai titoli
  const alFineDemo = useCallback(() => {
    setInCorso(false);
    setSchermata({ tipo: "finedemo" });
  }, []);

  // ---- il suono del menu (documento 21): un mondo sonoro suo, con la musica del menu e il
  // tocco dei pulsanti (l'intro e il gioco sfumano la musica: il gioco avvia un mondo suo;
  // i titoli suonano la loro nel mondo che trovano)
  const nelMenu = schermata.tipo === "menu";
  /** il motore audio suona davvero (c'è un dispositivo): se no, nell'intro le parole delle voci compaiono scritte */
  const [audioVivo, setAudioVivo] = useState(true);

  // ---- la scena del finale (documento 43): tutti e sei i finali, con la stiva 3D in apertura (non in «Due lettere», che non ha
  // il risveglio) e la carta che diventa cielo in chiusura.
  // L'ultimo turno la apre sopra il gioco; i titoli di coda salgono sul cielo dentro la scena stessa, e quando
  // finiscono si torna al menu con la partita chiusa. Se non si può fare (niente WebGL2, un testo che non conosce)
  // il finale resta com'era, scritto. I file della voce di William (compresa la riga del registro): finché è una
  // sintesi di prova non stanno nell'installatore, e allora le sue frasi si leggono.
  const vociDellaScena = useRef<{ william: Partial<Record<FinaleInScena, boolean>>; computer: boolean }>({ william: {}, computer: false });
  const nelGioco = schermata.tipo === "gioco";
  useEffect(() => {
    if (!nelGioco || prova !== undefined || DEMO) return;
    let vivo = true;
    // un finale parla se ci sono tutte le sue frasi: quelle dell'altro non contano
    for (const finale of CON_LA_SCENA)
      void vociDelFinale(frasiDi(finale).filter((f) => !DEL_COMPUTER.has(f.id)).map((f) => f.id)).then((si) => void (vivo && (vociDellaScena.current.william[finale] = si)));
    if (DEL_COMPUTER.size > 0) void vociDelFinale([...DEL_COMPUTER]).then((si) => void (vivo && (vociDellaScena.current.computer = si)));
    else vociDellaScena.current.computer = false;
    // il codice della scena si scarica adesso, perché alla fine non ci sia da aspettarlo
    void import("./finali/Finale").catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [nelGioco, prova]);
  const perLaScena = useRef({ opzioni, audioVivo });
  perLaScena.current = { opzioni, audioVivo };
  const alFinale = useCallback(
    (finale: string, riga: string | null, testo: string, aria: number | null): boolean => {
      segnaFinale(finale, riga);
      if (!haLaScena(finale) || prova !== undefined || DEMO) return false;
      const battute = battuteDelTesto(testo);
      if (!battute) return false;
      const { opzioni: o, audioVivo: vivo } = perLaScena.current;
      const parlato = dentroTauri() && vivo && o.volume > 0 && o.volumeParlato > 0;
      setScena({ finale, battute, voce: parlato && o.voceWilliam && !!vociDellaScena.current.william[finale], computer: parlato && vociDellaScena.current.computer, aria });
      return true;
    },
    [segnaFinale, prova],
  );
  // «Due lettere» è una partita persa: dopo i titoli la scena se ne va e restano i pulsanti della fine del gioco (annulla,
  // ricomincia, carica, titoli), come sempre. Gli altri finali tornano al menu con la partita chiusa
  const scenaInCorso = useRef(scena);
  scenaInCorso.current = scena;
  const scenaFinita = useCallback(() => (scenaInCorso.current?.finale === "due-lettere" ? setScena(null) : alMenu("finita")), [alMenu]);
  const scenaRinunciata = useCallback(() => {
    setScena(null);
    setScenaMancata((n) => n + 1);
  }, []);
  useEffect(() => {
    if (!nelMenu) return;
    avviaSuono(prova !== undefined);
    void menuSuono(true);
    let vivo = true;
    void suonoVivo().then((v) => vivo && setAudioVivo(v));
    return () => {
      vivo = false;
      void menuSuono(false);
    };
  }, [nelMenu, prova]);
  useEffect(() => {
    if (nelMenu && prova === undefined) void mixSuono(opzioni);
  }, [nelMenu, opzioni, prova]);

  // lo schermo intero: come dice l'opzione (l'app ci parte); F11 lo cambia, e l'opzione lo ricorda,
  // anche al processo Tauri, perché la finestra nasca così al prossimo avvio (revisione 25, L8)
  useEffect(() => {
    void schermoIntero(opzioni.schermoIntero);
    void ricordaSchermoIntero(opzioni.schermoIntero);
  }, [opzioni.schermoIntero]);
  // sotto l'intro che si apre, una scena o una domanda il gioco non ascolta i tasti: F11 allora lo tiene la pagina, se no
  // durante un finale, che dura minuti, non faceva niente (revisione 44, PAG-14)
  const giocoCoperto = introSopra || scena !== null || domandaDiUscita !== null;
  useEffect(() => {
    if (schermata.tipo === "gioco" && !giocoCoperto) return; // nel gioco F11 lo tiene Gioco.tsx
    const tasto = (e: KeyboardEvent) => {
      if (e.key !== "F11") return;
      e.preventDefault();
      void schermoIntero().then((v) => cambiaOpzioni({ schermoIntero: v }));
    };
    addEventListener("keydown", tasto);
    return () => removeEventListener("keydown", tasto);
  }, [schermata.tipo, giocoCoperto, cambiaOpzioni]);

  // la prova dei finali: la guida il pilota, dal DOM, come chi gioca con il mouse
  // (uno solo: nello sviluppo React esegue gli effetti due volte)
  const pilota = useRef(false);
  useEffect(() => {
    if (prova !== "finali" || pilota.current) return;
    pilota.current = true;
    (async () => {
      const { provaDeiFinali } = await import("./prova/finali");
      const r = await provaDeiFinali();
      const rapporto = { data: new Date().toISOString(), versione: VERSIONE, ...r };
      console.info("[prova dei finali]", rapporto);
      (window as unknown as Record<string, unknown>).__rapportoFinali = rapporto;
      if (!dentroTauri()) return;
      await comando("scrivi_rapporto", { nome: `prova-finali-${Date.now()}.json`, contenuto: JSON.stringify(rapporto, null, 2) });
      await comando("esci", { codice: r.ok ? 0 : 1 });
    })();
  }, [prova]);

  const giaChiesto = useRef(false);
  const chiediDiUscire = useCallback((u: Extract<Uscita, { esito: "no" }>) => {
    setDomandaDiUscita({
      testo: "La partita non si è salvata. Esci lo stesso?",
      sotto: `${maiuscola(u.motivo)}. Se esci, quello che hai fatto dall’ultimo cambio di stanza si perde.`,
      si: "Esci",
      no: "Resta",
      allora: () => void comando("esci", { codice: 0 }),
      altrimenti: () => void (giaChiesto.current = false),
    });
  }, []);

  // ---- uscire senza perdere niente (revisione 25, M6): chiudendo la finestra (la X, Alt+F4) la
  // partita in corso va nel posto automatico, e Continua la riprende. Le prove non salvano.
  useEffect(() => {
    if (!dentroTauri() || prova !== undefined) return;
    let via: (() => void) | null = null;
    let vivo = true;
    void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
      getCurrentWindow()
        .onCloseRequested(async (e) => {
          // la pagina ha sentito: il processo non deve chiudere senza di lei (lib.rs, DAT-7)
          void comando("chiusura_sentita").catch(() => undefined);
          if (giaChiesto.current) return;
          const u = await salvaUscendo();
          if (u.esito !== "no") return;
          // non si è salvata: lo si dice, e si chiede. Una volta sola: la seconda X chiude (revisione 44, PAG-4)
          e.preventDefault();
          giaChiesto.current = true;
          chiediDiUscire(u);
        })
        .then((u) => (vivo ? (via = u) : u())),
    );
    return () => {
      vivo = false;
      via?.();
    };
  }, [prova, chiediDiUscire]);

  // ---- l'aggiornamento: all'avvio in silenzio (se l'opzione lo vuole), dal menu a mano ----
  // Una ricerca per volta: chi la chiede mentre quella dell'avvio aspetta la rete ha la sua risposta. Due risposte facevano
  // due domande, e due scaricamenti (revisione 44, PAG-8)
  const ricerca = useRef<{ aMano: boolean } | null>(null);
  const cercaNuova = useCallback(
    async (aMano: boolean) => {
      if (aMano) {
        // l'avviso resta fino alla risposta: spariva dopo tre secondi, e con la rete lenta sembrava che non cercasse (PAG-11)
        chiudiAvviso();
        setCerco(true);
      }
      if (ricerca.current) {
        ricerca.current.aMano ||= aMano;
        return;
      }
      const questa = (ricerca.current = { aMano });
      const e = await cercaAggiornamento();
      ricerca.current = null;
      setCerco(false);
      if (e.tipo === "nuova") setTrovata({ nuova: e, aMano: questa.aMano });
      else if (questa.aMano)
        mostraAvviso(
          e.tipo === "aggiornato" ? "Il gioco è aggiornato." : e.tipo === "muto" ? "Il controllo non risponde: riprova più tardi." : "Non riesco a controllare: serve la rete.",
          e.tipo !== "aggiornato",
        );
    },
    [mostraAvviso, chiudiAvviso],
  );
  // la versione trovata si chiede quando non c'è altro davanti: arrivava sopra la domanda aperta, sotto il mouse di chi stava
  // andando su «Comincia», e il clic cadeva su «Aggiorna» (PAG-8). Se ha aspettato non risponde più a un gesto di chi gioca
  useEffect(() => {
    if (!trovata) return;
    if (schermata.tipo !== "menu" || pannello || domanda || aggiornamento || domandaDiUscita) {
      if (trovata.aMano) setTrovata({ ...trovata, aMano: false });
      return;
    }
    const { nuova, aMano } = trovata;
    setTrovata(null);
    setDomanda({
      testo: `È uscita la versione ${nuova.versione}.`,
      // le sue novità, dal corpo della release (le righe «Per chi gioca»; revisione 25, L15)
      righe: righeDalleNote(nuova.note),
      daSolo: !aMano,
      sotto: "Si scarica, si installa e il gioco si riapre. Una partita in corso si salva da sola nel posto automatico, e «Continua» la riprende.",
      si: "Aggiorna",
      no: "Più tardi",
      allora: () => {
        // il pannello con la barra, fino a quando il gioco si chiude per installare
        const segnale: Segnale = { annullato: false };
        setAggiornamento({ versione: nuova.versione, avanzamento: { fase: "prepara" }, errore: null, segnale });
        // uno scaricamento annullato va avanti da solo per un po': non muove la barra di un altro
        const nelSuo = (che: { avanzamento?: Avanzamento; errore?: string }) => setAggiornamento((s) => (s?.segnale === segnale && !s.errore ? { ...s, ...che } : s));
        void salvaUscendo()
          .then((u) => {
            // la domanda ha promesso che la partita si salva: se non riesce, l'aggiornamento non parte (PAG-4)
            if (u.esito === "no") throw new Error(`${PARTITA_NON_SALVATA}${u.motivo}`);
            return nuova.installa((avanzamento) => nelSuo({ avanzamento }), segnale);
          })
          .catch((err) => {
            const testo = String(err instanceof Error ? err.message : err);
            // annullato da chi gioca: il pannello è già chiuso, e non c'è niente da dire di più
            if (testo === ANNULLATO) return;
            nelSuo({
              errore: testo.startsWith(PARTITA_NON_SALVATA)
                ? `La partita in corso non si è salvata (${testo.slice(PARTITA_NON_SALVATA.length)}), e l’aggiornamento chiuderebbe il gioco: non l’ho cominciato.`
                : FIRMA.test(testo)
                  ? "L’aggiornamento non porta la firma dell’autore: non lo installo."
                  : testo === FERMO
                    ? "Lo scaricamento si è fermato: la rete non risponde. Il gioco resta com’era; puoi riprovare più tardi, da «Cerca aggiornamenti»."
                    : "L’aggiornamento non è andato a buon fine. Il gioco resta com’era.",
            });
          });
      },
    });
  }, [trovata, schermata.tipo, pannello, domanda, aggiornamento, domandaDiUscita]);
  // (dopo le novità: prima si legge che cosa è arrivato, poi si sente se c'è altro)
  const cercatoAvvio = useRef(false);
  useEffect(() => {
    if (schermata.tipo !== "menu" || cercatoAvvio.current || !opzioni.cercaAggiornamenti || !(dentroTauri() || FINTO) || prova !== undefined || DEMO) return;
    if (!novitaDecise || pannello === "novita") return;
    cercatoAvvio.current = true;
    void cercaNuova(false);
  }, [schermata.tipo, opzioni.cercaAggiornamenti, prova, cercaNuova, novitaDecise, pannello]);

  // ---- le voci del menu ---------------------------------------------------------
  const salvato = daContinuare(posti);
  const voci: VoceMenu[] = [];
  if (inCorso && !DEMO) voci.push({ id: "continua", etichetta: "Continua", dettaglio: "la partita in corso", azione: () => gioca({ tipo: "riprendi" }) });
  else if (salvato && !DEMO) voci.push({ id: "continua", etichetta: "Continua", dettaglio: dettaglioDi(salvato), azione: () => gioca({ tipo: "carica", posto: salvato.posto }) });
  voci.push({
    id: "nuova",
    etichetta: DEMO ? "Gioca" : "Nuova partita",
    azione: () =>
      void (async () => {
        const via = () => {
          setIntroPronta(false);
          setLoghiPrima(true);
          setSchermata({ tipo: "intro" });
        };
        // l'elenco dei salvataggi può metterci qualche secondo (un disco lento): senza, la partita di prima non si vedeva, e
        // non si chiedeva niente (revisione 44, PAG-4). Lo si aspetta, ma non più di due secondi
        if (postiRef.current === null && !DEMO) {
          mostraAvviso("Leggo i salvataggi…");
          await Promise.race([lettura.current, new Promise((fatto) => setTimeout(fatto, 2000))]);
        }
        // la partita di prima non si perde: la nuova prende il suo posto al primo cambio di stanza, e lei resta da parte
        // (salvataggi.rs; revisione 44, PAG-9). La domanda resta, per chi ha toccato la voce per sbaglio, e dice dov'è
        const automatico = DEMO ? null : automaticoDaPerdere(postiRef.current);
        if (inCorso)
          setDomanda({
            testo: "Cominciare una partita nuova?",
            sotto: DEMO ? "La partita in corso si perde." : sorteDellaPartita(mosseGiocate()),
            si: "Comincia",
            no: "Lascia stare",
            // quello che si è fatto nell'ultima stanza va nel posto automatico, prima che la partita nuova lo sposti
            allora: () =>
              void salvaUscendo().then((u) => {
                if (u.esito !== "no") return via();
                setDomanda({ testo: "La partita di adesso non si è salvata. Cominciare lo stesso?", sotto: `${maiuscola(u.motivo)}.`, si: "Comincia", no: "Lascia stare", allora: via });
              }),
          });
        else if (automatico)
          setDomanda({
            testo: "Cominciare una partita nuova?",
            sotto: `La partita di prima (${dettaglioDi(automatico)}) non si perde: la ritrovi in «Carica».`,
            si: "Comincia",
            no: "Lascia stare",
            allora: via,
          });
        else via();
      })(),
  });
  if (!DEMO) {
    if (posti?.some((p) => p.presente)) voci.push({ id: "carica", etichetta: "Carica", azione: () => setPannello("carica") });
    voci.push({ id: "opzioni", etichetta: "Opzioni", azione: () => setPannello("opzioni") });
    voci.push({ id: "registro", etichetta: "Registro dei finali", azione: () => setPannello("registro") });
    voci.push({ id: "riconoscimenti", etichetta: "Riconoscimenti", azione: () => setSchermata({ tipo: "titoli" }) });
    if (dentroTauri()) voci.push({ id: "aggiorna", etichetta: "Cerca aggiornamenti", azione: () => void cercaNuova(true) });
  } else {
    // la demo (documento 42), l'autore: «il menu deve avere solo gioca, vai al sito, esci»
    voci.push({ id: "sito", etichetta: "Vai al sito", dettaglio: "thesantamaria.it", azione: () => void comando("apri_sito").catch(() => mostraAvviso("Il sito non si apre: thesantamaria.it", true)) });
  }
  // uscendo, la partita in corso va nel posto automatico (M6): niente da confermare, Continua la riprende
  if (dentroTauri()) voci.push({ id: "esci", etichetta: "Esci", azione: () => void salvaUscendo().then((u) => (u.esito === "no" ? chiediDiUscire(u) : comando("esci", { codice: 0 }))) });

  // Esc chiude il pannello aperto sopra il menu
  useEffect(() => {
    if (schermata.tipo !== "menu" || !pannello || domanda) return;
    const tasto = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setPannello(null);
    };
    addEventListener("keydown", tasto);
    return () => removeEventListener("keydown", tasto);
  }, [schermata.tipo, pannello, domanda]);

  /** «La partita non si è salvata. Esci lo stesso?», sopra la schermata che c'è: anche il gioco, l'intro, una scena */
  const uscitaSopra = domandaDiUscita && (
    <div className="schermo tema relitto-app uscita-sopra" style={STILE} data-forma="membrana" {...attributiSchermo(opzioni, ridotto)}>
      <main className="palco-app">
        <Conferma domanda={domandaDiUscita} forma="membrana" chiudi={() => setDomandaDiUscita(null)} />
      </main>
    </div>
  );

  // ---- le schermate -------------------------------------------------------------
  if (schermata.tipo === "nero") return <div className="nero-avvio" aria-hidden="true" />;
  if (schermata.tipo === "cartello")
    return (
      <Suspense fallback={<div className="nero-avvio" aria-hidden="true" />}>
        <Cartello onFine={dopoIlCartello} />
      </Suspense>
    );
  // il gioco, e l'intro: alla fine dell'intro stanno insieme, l'intro sopra (la stessa posizione nell'albero,
  // perché l'intro non riparta quando sotto arriva il gioco)
  if (schermata.tipo === "gioco" || schermata.tipo === "intro")
    return (
      <Riparo alMenu={() => alMenu("invariata")}>
        {schermata.tipo === "gioco" ? (
          <Suspense key="gioco" fallback={null}>
            <Gioco
              key={schermata.chiave}
              prova={prova}
              inizio={schermata.inizio}
              alMenu={alMenu}
              alFinale={alFinale}
              scenaMancata={scenaMancata}
              aiTitoli={aiTitoli}
              alFineDemo={alFineDemo}
              coperto={giocoCoperto}
            />
          </Suspense>
        ) : null}
        {schermata.tipo === "gioco" && scena ? (
          <Suspense key="finale" fallback={null}>
            <Finale
              battute={scena.battute}
              ridotto={ridotto}
              grana={opzioni.grana}
              pellicola={opzioni.pellicola}
              voce={scena.voce}
              computer={scena.computer}
              aria={scena.aria ?? undefined}
              // «Sottotitoli delle cinematiche»: le parole della voce anche scritte (di base), e le didascalie dei suoni
              scritte={opzioni.sottotitoli !== "no"}
              sottotitoli={opzioni.sottotitoli === "suoni" || (dentroTauri() && (!audioVivo || opzioni.volume <= 0))}
              leggera={(() => {
                const q = qualitaDi(opzioni);
                return q === "leggera" || q === "essenziale";
              })()}
              carattere={opzioni.carattere}
              testoGrande={opzioni.testoGrande}
              apertura="stiva"
              chiusa="carta-stelle"
              onFine={scenaFinita}
              onRinuncia={scenaRinunciata}
            />
          </Suspense>
        ) : null}
        {schermata.tipo === "intro" || introSopra ? (
          <Suspense key="intro" fallback={null}>
            <Intro
              ridotto={ridotto}
              grana={opzioni.grana}
              pellicola={opzioni.pellicola}
              attesa={loghiPrima && schermata.tipo === "intro"}
              onPronta={pronteLeImmagini}
              // le parole delle voci compaiono scritte, di base (l'autore, 7 dicembre 2026); con «Sottotitoli delle
              // cinematiche: no» solo se le voci non si sentono (M8)
              voce={dentroTauri() && audioVivo && opzioni.volume > 0 && opzioni.volumeParlato > 0 && opzioni.sottotitoli === "no"}
              senzaWilliam={!opzioni.voceWilliam}
              sottotitoli={opzioni.sottotitoli === "suoni" || (dentroTauri() && (!audioVivo || opzioni.volume <= 0))}
              leggera={(() => {
                const q = qualitaDi(opzioni);
                return q === "leggera" || q === "essenziale";
              })()}
              carattere={opzioni.carattere}
              testoGrande={opzioni.testoGrande}
              onPartita={partitaDallIntro}
              onFine={fineIntro}
            />
          </Suspense>
        ) : null}
        {schermata.tipo === "intro" && loghiPrima ? (
          <Suspense key="loghi-intro" fallback={<div className="nero-avvio" aria-hidden="true" />}>
            <Loghi onFine={finitiILoghi} grana={opzioni.grana} pellicola={opzioni.pellicola} parti={introPronta && (motorePronto || attesaFinita)} ridotto={ridotto} volume={opzioni.volume} />
          </Suspense>
        ) : null}
        {uscitaSopra}
      </Riparo>
    );

  const caricamento = passo === "pronto" || passo === MOTORE_FALLITO ? null : passo.replace(/…$/, "").toLowerCase() + "…";
  return (
    <Riparo alMenu={schermata.tipo === "menu" ? undefined : () => alMenu("invariata")}>
    <div
      className="schermo tema relitto-app"
      style={STILE}
      data-forma="membrana"
      {...attributiSchermo(opzioni, ridotto)}
      onClickCapture={(e) => {
        // un doppio clic è un clic solo, come nel gioco: il secondo cadeva sulla domanda, o sulla schermata, appena comparsa
        if (clicDiTroppo(e)) {
          e.stopPropagation();
          e.preventDefault();
          return;
        }
        // il tocco sul pulsante, anche nel menu (bibbia sonora, §5.8): tutto membrana
        const g = gestoDelClic(e.target);
        if (g) void suonaTocco(g);
      }}
    >
      <main className="palco-app">
        {schermata.tipo === "menu" && (
          <>
            <Menu
              voci={voci}
              ridotto={ridotto}
              identita={`${DEMO ? "Demo dell’atto I · " : ""}${VERSIONE.gioco} · ${VERSIONE.commit} · Favella1 ${VERSIONE.motore}`}
              caricamento={caricamento}
              problema={passo === MOTORE_FALLITO ? "Il motore del gioco non è partito." : null}
              coperto={!!pannello || !!domanda || !!aggiornamento}
            />
            {pannello === "carica" && (
              <Salvataggi
                modo="carica"
                forma="membrana"
                posti={posti}
                dove={dove}
                errore={erroreDeiPosti}
                chiudi={() => setPannello(null)}
                scegli={(p) => {
                  const via = () => gioca({ tipo: "carica", posto: p.posto });
                  if (inCorso) setDomanda({ testo: domandaDiCarica(p.posto), sotto: sorteDellaPartita(mosseGiocate()), si: "Carica", no: "Lascia stare", allora: via });
                  else via();
                }}
              />
            )}
            {pannello === "opzioni" && <PannelloOpzioni forma="membrana" opzioni={opzioni} cambia={cambiaOpzioni} chiudi={() => setPannello(null)} />}
            {pannello === "registro" && <RegistroFinali registro={registro} chiudi={() => setPannello(null)} />}
            {pannello === "novita" && <FinestraNovita versioni={novita} chiudi={() => setPannello(null)} />}
            {domanda && <Conferma domanda={domanda} forma="membrana" chiudi={() => setDomanda(null)} />}
            {aggiornamento && (
              <Aggiornamento
                versione={aggiornamento.versione}
                avanzamento={aggiornamento.avanzamento}
                errore={aggiornamento.errore}
                chiudi={() => setAggiornamento(null)}
                annulla={() => {
                  aggiornamento.segnale.annullato = true;
                  setAggiornamento(null);
                  mostraAvviso("Aggiornamento annullato: il gioco resta com’era.");
                }}
              />
            )}
          </>
        )}
        {schermata.tipo === "titoli" && (
          <Suspense fallback={null}>
            <Titoli ridotto={ridotto} onFine={() => setSchermata({ tipo: "menu" })} />
          </Suspense>
        )}
        {schermata.tipo === "avvisodemo" && (
          <Suspense fallback={null}>
            <FineDemo quando="avvio" onFine={() => setSchermata({ tipo: "cartello" })} />
          </Suspense>
        )}
        {schermata.tipo === "finedemo" && (
          <Suspense fallback={null}>
            <FineDemo quando="fine" onFine={() => setSchermata({ tipo: "menu" })} />
          </Suspense>
        )}
        {schermata.tipo === "dichiarazione" && (
          <Suspense fallback={null}>
            <Dichiarazione onFine={() => setSchermata({ tipo: "menu" })} />
          </Suspense>
        )}
        {avviso ? <Avviso testo={avviso.testo} grave={avviso.grave} chiudi={avviso.resta ? chiudiAvviso : undefined} /> : cerco && <Avviso testo="Cerco una versione nuova…" />}
      </main>
    </div>
    {uscitaSopra}
    </Riparo>
  );
}
