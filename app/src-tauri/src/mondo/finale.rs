//! Il suono della scena di un finale (43-le-scene-dei-finali.md, §1, §2 e §5): la voce fuori campo di William,
//! frase per frase (la riga del registro, che porta il suo nome, la dice il computer di bordo con la voce di
//! servizio: la presa che il gioco ha già, e che nel gioco sta al livello di William); la musica della chiusura, che entra con la parte del finale e sta sotto la voce, ferma; e i
//! pochi suoni della nave, nelle inquadrature da dentro (il portello, i fermi del casco e il colpo d'aria, la
//! ventilazione, il tic del radar, i relè dei comandi, la mezza spinta). Fuori dalla nave non c'è suono.
//!
//! Come per l'intro (`intro.rs`), la pagina manda **i momenti** della scena (quelli di `datiPerIlSuono` in
//! `app/src/finali/regia.ts`: seguono le frasi di quella partita, varianti comprese) e il motore ne ricava una
//! partitura e la suona con il suo orologio. Il mondo del gioco, intanto, tace: lo ferma chi riceve il comando
//! (`Comando::Finale` in mod.rs), e quello che la regia aveva messo in programma al finale non arriva più.
//!
//! Tre uscite: i **suoni** della nave (il cursore degli effetti), la **musica** (un file: il cursore della
//! musica, al livello dei file) e la **voce** (il cursore del parlato, al livello di William nel gioco e sotto
//! il suo tetto).
//!
//! I suoni sono quelli che il gioco ha già, approvati dall'autore: nessuno nuovo. Il guanto che si apre e la penna
//! sulla pagina non hanno suono (dove un suono non è sicuro, meglio il silenzio: 43, §7), e il re del reattore
//! si sente solo dove il testo lo dice nel nero, prima che entri la musica: sotto una musica una nota tenuta si
//! sentirebbe come un'altra musica (l'autore sull'intro, 16 novembre 2026). L'eccezione è «La prima nota» (43, §19),
//! che di quello parla: il reattore riprende a cantare sotto la sua musica (`C2`, che ha la stessa fondamentale), la
//! musica arriva sulla stessa nota quando le due luci vanno a tempo, poi se ne va, e resta il reattore da solo.
//! «Mani vuote» (43, §24) non ha musica: dai due guanti alla riga del registro si sentono l'aria della plancia e la
//! nota bassa del reattore, ferme.
//!
//! La musica non si abbassa e non si alza a ogni frase (l'autore, 2 novembre 2026: «fa troppo radio»): entra sotto
//! la voce, sale una volta sola quando William ha finito e la nave se ne va, e torna sotto per la riga del
//! registro. Il brano dura 64,8 secondi e la parte del finale più di due minuti: ricomincia da capo, con la copia
//! di prima che esce mentre la nuova entra (come il tema nell'intro), e l'ultima volta parte quando serve perché
//! la sua coda vera cada sulla fine della scena.
//!
//! Se chi guarda salta alla riga del registro, la pagina rimanda i momenti con `da`: la voce tace subito, la
//! musica che suonava continua (e se non era ancora entrata, entra lì), e il resto riparte da quel secondo.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use super::brusio::Brusio;
use super::colpi::{self, Bus, Colpo, Corpo};
use super::dsp::{db, Biquad, Caso, Scorrevole};
use super::fiato::Fiato;
use super::fondi::{Ventilazione, Ventola};
use super::musica_file::{Biblioteca, Dopo, Lettore, Pezzo, Richiesta, REGISTRI_FP, VOCI_FP};
use super::re::Re;

/// Una frase della voce: la sua sigla (`FP-<sigla>.mp3`; anche la riga del registro, che dal 7 dicembre 2026 è di
/// William: `REGISTRI_FP` è vuota) e il secondo della scena in cui comincia.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct VoceDetta {
    pub sigla: String,
    pub t: f32,
}

/// Un tratto in cui si sente l'aria della nave: da quando a quando, in quanto entra e in quanto se ne va.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct Aria {
    pub da: f32,
    pub a: f32,
    pub entra: f32,
    pub esce: f32,
}

/// «La stiva piena»: il brusio del risuonatore va a un livello (dB; −120 tace), più o meno sordo (0 accanto a lui, 1 da dietro
/// le casse e le paratie), in tanti secondi.
#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct PuntoDelBrusio {
    pub t: f32,
    pub livello: f32,
    pub sordo: f32,
    #[serde(rename = "in")]
    pub in_: f32,
}

/// Quello che la pagina manda quando la scena comincia (o quando salta avanti): `datiPerIlSuono` in regia.ts.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatiFinale {
    /// la durata della scena
    pub durata: f32,
    /// le frasi di William con il loro file (nessuna: la voce non si sente, e la pagina le scrive)
    #[serde(default)]
    pub voci: Vec<VoceDetta>,
    /// il portello interno che si chiude, nel nero
    #[serde(default)]
    pub portello: Option<f32>,
    /// i fermi del casco
    #[serde(default)]
    pub fermi: Vec<f32>,
    /// «Mi strappo il casco»: il colpo d'aria
    #[serde(default)]
    pub casco: Option<f32>,
    /// dove si sente l'aria della nave: nella stiva fino al sonno, in plancia dal risveglio
    #[serde(default)]
    pub aria: Vec<Aria>,
    /// il reattore tiene il suo re (solo nelle partite in cui il testo lo dice): da quando a quando
    #[serde(default)]
    pub re: Option<[f32; 2]>,
    /// i tic del radar, uno a giro
    #[serde(default)]
    pub tic: Vec<f32>,
    /// entra la musica della chiusura
    #[serde(default)]
    pub musica: Option<f32>,
    /// quale musica: «C1» per «Vivi» (di base), «C2» per «La prima nota», «C3» per «La stiva piena», «C4» per
    /// «Doppio fondo», «C5» per «Due lettere»
    #[serde(default)]
    pub brano: Option<String>,
    /// «La prima nota»: quando le due luci vanno a tempo; lì la musica arriva sul suo re tenuto
    #[serde(default)]
    pub accordo: Option<f32>,
    /// «La prima nota», «La stiva piena» e «Doppio fondo»: la musica se ne va prima della fine, da quando a quando
    #[serde(default)]
    pub congeda: Option<[f32; 2]>,
    /// «La prima nota»: la nota del reattore; comincia, è piena, comincia ad andarsene, non c'è più
    #[serde(default)]
    pub canto: Option<[f32; 4]>,
    /// «Mani vuote»: senza musica, l'aria della plancia e la nota bassa del reattore; cominciano, sono piene, cominciano
    /// ad andarsene, non ci sono più
    #[serde(default)]
    pub quiete: Option<[f32; 4]>,
    /// «La stiva piena»: il brusio del risuonatore
    #[serde(default)]
    pub brusio: Vec<PuntoDelBrusio>,
    /// «La stiva piena»: la musica torna per il suo accordo finale
    #[serde(default)]
    pub chiude: Option<f32>,
    /// «Doppio fondo»: il cassetto comincia a scorrere, è chiuso
    #[serde(default)]
    pub cassetto: Option<[f32; 2]>,
    /// la musica sale, quando la voce ha finito e la nave se ne va: da quando a quando
    #[serde(default)]
    pub sale: Option<[f32; 2]>,
    /// i relè dei comandi
    #[serde(default)]
    pub rele: Vec<f32>,
    /// la mezza spinta di prua
    #[serde(default)]
    pub spinta: Option<f32>,
    /// «Due lettere»: la ventola della tuta suona dall'inizio, e qui rallenta e si ferma
    #[serde(default)]
    pub ventola: Option<f32>,
    /// «Due lettere»: da qui il fiato, con l'aria a zero; si fa lento, e poi l'ultimo, quando la ventola si ferma
    #[serde(default)]
    pub respiro: Option<f32>,
    /// «Due lettere»: la nave trema (un rombo nella struttura), e poi si muove (una nota bassa che scende)
    #[serde(default)]
    pub trema: Option<f32>,
    #[serde(default)]
    pub muove: Option<f32>,
    /// da che secondo si comincia (0 dall'inizio; dopo un salto, la riga del registro)
    #[serde(default)]
    pub da: f32,
}

/// Una cosa che la partitura fa a un dato secondo.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cue {
    /// una frase di William
    Voce(Pezzo),
    /// la musica entra, in tanti secondi
    Musica(f32),
    /// la musica ricomincia da capo: la copia che suonava esce mentre la nuova entra, in tanti secondi
    MusicaDaCapo(f32),
    /// la musica suona da un suo secondo, e quella che c'era esce intanto: (da che secondo del brano, secondi)
    MusicaDa(f32, f32),
    /// dopo un salto: la musica deve suonare; se suona già resta com'è, se no entra adesso
    MusicaRipresa,
    /// il livello della musica sopra quello che ha sotto la voce: (dB, secondi)
    Livello(f32, f32),
    /// la musica esce, in tanti secondi
    MusicaEsce(f32),
    /// l'aria della nave, la ventilazione: (livello dB, secondi); −120 la toglie
    Vent(f32, f32),
    /// il re del reattore: (livello dB, armonici 0–1, secondi)
    Re(f32, f32, f32),
    /// il brusio del risuonatore: (livello dB, quanto è sordo 0–1, secondi)
    Brusio(f32, f32, f32),
    /// un tic: (chiarezza, livello dB, posto)
    Tic(f32, f32, f32),
    /// un relè: (livello dB, posto)
    Rele(f32, f32),
    /// il portello interno: il colpo del metallo, e il sibilo corto della guarnizione
    Portello,
    /// un fermo del casco: (posto)
    Fermo(f32),
    /// il casco strappato prima che la pressione sia pareggiata: il colpo d'aria del gioco
    ColpoDAria,
    /// la mezza spinta, sentita da dentro: un colpo sordo nella struttura
    Spinta,
    /// il cassetto della plancia che scorre sulle guide, in tanti secondi
    Scorre(f32),
    /// il cassetto che si chiude: la lamiera, e il fermo
    Chiuso,
    /// «Due lettere»: la ventola della tuta entra (in tanti secondi)
    Ventola(f32),
    /// la ventola rallenta e si ferma
    VentolaFerma,
    /// il fiato comincia, con l'aria a zero
    Respiro,
    /// gli ultimi respiri
    Ultimi,
    /// la nave trema: il rombo nella struttura
    Trema,
    /// la nave si muove: la nota bassa che scende
    Muove,
    /// la fine della scena: tutto verso il silenzio, e poi smette di calcolare
    Fine(f32),
}

const SPENTO: f32 = -120.0;
const MAX_COLPI: usize = 24;
/// La voce sopra il livello a cui il lettore porta le parole di ogni frase (−27 dBFS): niente, qui; il livello di
/// William nel gioco (+9 dB, e il suo tetto) lo mette il mixer, che per lui ha già tutto (`LIV_WILLIAM`).
const LIV_VOCE: f32 = 0.0;
/// La musica sotto la voce: il lettore porta il file a −27 dBFS di valore efficace; quattro decibel sotto, tredici
/// sotto le parole di William (come il tema sotto il registro di bordo nell'intro).
const LIV_MUSICA_SOTTO: f32 = -4.0;
/// Quanto sale quando la voce ha finito e la nave se ne va, in dB, e in quanto sale e in quanto torna sotto.
const SALE: f32 = 5.0;
const SALE_IN: f32 = 4.5;
const SCENDE_IN: f32 = 3.0;
/// Il brano di «Vivi» (`C1`, «Homecoming Drone B»): quanto dura; quanto, dal suo inizio, resta pieno (poi cala da
/// solo: misurato, da 55 s in poi); da che secondo ricomincia quando torna da capo (i primi quattro sono il suo
/// attacco, quasi muto); in quanto si incrociano due copie.
const BRANO_DURA: f32 = 64.76;
const BRANO_PIENO: f32 = 55.0;
const DA_CAPO_DA: f32 = 4.0;
const INCROCIO: f32 = 8.0;
/// Quanto prima della fine della scena finisce il file dell'ultima copia: nel nero.
const CODA: f32 = 1.0;
/// Sotto questo tempo fra l'entrata e l'ultima copia non vale la pena di ricominciare: la copia che c'è basta.
const MIN_PER_RICOMINCIARE: f32 = 20.0;
/// Il brano di «La prima nota» (`C2`, «Sustained D bis»): da che suo secondo tiene il re, fino in fondo; e fino a quando
/// resta pieno (poi cala da solo, e a sessanta è finito). Misurati.
const C2_SUL_RE: f32 = 36.0;
const C2_PIENO: f32 = 52.5;
/// Il brano di «La stiva piena» (`C3`, «G-sharp Resonance»): fino a quando il coro resta pieno; da che suo secondo comincia
/// l'accordo con cui finisce, dopo un mezzo silenzio. Misurati.
const C3_PIENO: f32 = 56.0;
const C3_ACCORDO: f32 = 60.5;
/// Quante voci ha il brusio del risuonatore, e dove lo tagliano (in hertz) l'aria della stiva e, quando è sordo, le casse.
const VOCI_DEL_BRUSIO: f32 = 24.0;
const TAGLIO_BRUSIO: (f32, f32) = (4200.0, 620.0);
/// L'aria della nave e il re, in dB (0 dB di ogni strato vale circa −30 dBFS di valore efficace, come nell'intro).
const LIV_VENT_STIVA: f32 = -18.0;
const LIV_VENT_PLANCIA: f32 = -21.0;
const LIV_RE: f32 = -16.0;
const NORM_RE: f32 = 1.58;
/// La nota del reattore in «La prima nota», in dB e in armonici: sotto la musica, e poi da sola (forte come la musica che
/// se n'è andata: misurato). Con più armonici che nel nero della stiva: qui è quello che c'è da sentire, e 73 hertz da
/// soli non escono da un portatile.
const LIV_CANTO: (f32, f32) = (-20.0, 0.5);
const LIV_CANTO_SOLO: (f32, f32) = (-16.0, 0.65);
/// «Mani vuote»: la nota del reattore sotto l'aria della plancia (che è quella del risveglio), in dB e in armonici. Insieme
/// stanno circa quattordici decibel sotto le parole di William, come la musica negli altri finali (misurato).
const LIV_RE_QUIETE: (f32, f32) = (-22.0, 0.5);
/// «Due lettere»: la ventola della tuta e il fiato, ai livelli che hanno nel gioco (la ventola −17 e il suo canale −6, il
/// fiato il suo canale −10), meno i quattro decibel che il mixer dà ai suoni della scena; e il rombo della nave che trema e
/// che si muove, quattro decibel sotto il gioco (−6 e −8 nelle ossa): al livello del gioco arrivava quasi alla voce (misurato).
/// Nel casco passano per la stessa voce del casco del gioco (due picchi).
const LIV_VENTOLA: f32 = -27.0;
const LIV_FIATO: f32 = -14.0;
const LIV_TREMA: f32 = -14.0;
const LIV_MUOVE: f32 = -16.0;
/// Il brano di «Due lettere» (`C5`, «Below the Hull»): suona solo da questo suo secondo, fino in fondo (misurato: la sua
/// ultima frase, e il file che finisce); la pagina lo fa partire perché finisca con la scena. Se parte più tardi (la
/// chiusa è corta) comincia un poco più avanti, perché la sua fine cada comunque sulla fine della scena.
const C5_DA: f32 = 31.0;
const C5_FINE: f32 = 52.82;

/// La partitura della scena: (secondo, cue), in ordine. Pura: si prova senza il motore.
pub fn partitura(d: &DatiFinale) -> Vec<(f32, Cue)> {
    let mut c: Vec<(f32, Cue)> = Vec::new();
    let mut p = |t: f32, q: Cue| c.push((t.max(0.0), q));

    // ---- la voce: una frase per file, ognuna al suo secondo
    for v in &d.voci {
        if let Some(pezzo) = Pezzo::del_finale(&v.sigla) {
            p(v.t, Cue::Voce(pezzo));
        }
    }

    // ---- il nero: il portello, i fermi del casco, il colpo d'aria
    if let Some(t) = d.portello {
        p(t, Cue::Portello);
    }
    for (i, t) in d.fermi.iter().enumerate() {
        p(*t, Cue::Fermo(if i % 2 == 0 { -0.25 } else { 0.25 }));
    }
    if let Some(t) = d.casco {
        p(t, Cue::ColpoDAria);
    }
    // ---- l'aria della nave: la prima è quella della stiva (più vicina), le altre la ventilazione della plancia
    for (i, a) in d.aria.iter().enumerate() {
        p(a.da, Cue::Vent(if i == 0 && d.casco.is_some() { LIV_VENT_STIVA } else { LIV_VENT_PLANCIA }, a.entra));
        p(a.a, Cue::Vent(SPENTO, a.esce));
    }
    // ---- il re del reattore, dove il testo lo dice
    if let Some([a, b]) = d.re {
        p(a, Cue::Re(LIV_RE, 0.35, 3.5));
        p(b, Cue::Re(SPENTO, 0.0, 2.5));
    }
    if let Some([a, piena, b, via]) = d.canto {
        p(a, Cue::Re(LIV_CANTO.0, LIV_CANTO.1, (piena - a).max(0.5)));
        if let Some([m, n]) = d.congeda {
            p(m, Cue::Re(LIV_CANTO_SOLO.0, LIV_CANTO_SOLO.1, (n - m).max(0.5)));
        }
        p(b, Cue::Re(SPENTO, 0.0, (via - b).max(0.5)));
    }
    if let Some([a, piena, b, via]) = d.quiete {
        p(a, Cue::Vent(LIV_VENT_PLANCIA, (piena - a).max(0.5)));
        p(a, Cue::Re(LIV_RE_QUIETE.0, LIV_RE_QUIETE.1, (piena - a).max(0.5)));
        p(b, Cue::Vent(SPENTO, (via - b).max(0.5)));
        p(b, Cue::Re(SPENTO, 0.0, (via - b).max(0.5)));
    }
    for b in &d.brusio {
        p(b.t, Cue::Brusio(b.livello, b.sordo, b.in_));
    }
    // ---- la plancia: il radar, i comandi
    for t in &d.tic {
        p(*t, Cue::Tic(2000.0, -22.0, 0.25));
    }
    for (i, t) in d.rele.iter().enumerate() {
        p(*t, Cue::Rele(-18.0, if i % 2 == 0 { -0.3 } else { 0.3 }));
    }
    if let Some(t) = d.spinta {
        p(t, Cue::Spinta);
    }

    if let Some([a, b]) = d.cassetto {
        p(a, Cue::Scorre((b - a).max(0.4)));
        p(b - 0.04, Cue::Chiuso);
    }

    // ---- «Due lettere»: la tuta che muore, e la nave
    if let Some(t) = d.ventola {
        p(0.0, Cue::Ventola(1.5));
        p(t, Cue::VentolaFerma);
        p(t, Cue::Ultimi);
    }
    if let Some(t) = d.respiro {
        p(t, Cue::Respiro);
    }
    if let Some(t) = d.trema {
        p(t, Cue::Trema);
    }
    if let Some(t) = d.muove {
        p(t, Cue::Muove);
    }

    // ---- la musica. Quella di «La prima nota» si conta all'indietro: l'ultima copia parte quando serve perché il suo re
    // cada sulle due luci che vanno a tempo; prima di lei tante copie quante ne servono, ognuna da un punto che la fa
    // arrivare al suo calo mentre la seguente entra
    if let (Some(t0), Some(accordo)) = (d.musica, d.accordo) {
        let ultima = accordo - C2_SUL_RE;
        if ultima > t0 + 4.0 {
            let n = ((ultima - t0) / C2_PIENO).ceil().max(1.0);
            let passo = (ultima - t0) / n;
            for k in 0..n as usize {
                p(t0 + passo * k as f32, Cue::MusicaDa(C2_PIENO - passo, if k == 0 { 4.0 } else { INCROCIO }));
            }
            p(ultima, Cue::MusicaDa(0.0, INCROCIO));
        } else {
            p(t0, Cue::MusicaDa((t0 - ultima).clamp(0.0, C2_SUL_RE), 4.0));
        }
        let [via, muta] = d.congeda.unwrap_or([d.durata - 4.6, d.durata - 0.6]);
        p(via.max(t0 + 1.0), Cue::MusicaEsce((muta - via).max(0.5)));
    } else if let (Some(t0), Some(chiude)) = (d.musica, d.chiude) {
        // «La stiva piena»: una copia sola, che lascia il posto alla notte; poi il suo accordo finale
        p(t0, Cue::Musica(0.5));
        let [via, muta] = d.congeda.unwrap_or([t0 + C3_PIENO - 6.0, t0 + C3_PIENO]);
        p(via.max(t0 + 1.0), Cue::MusicaEsce((muta - via).max(0.5)));
        p(chiude.max(muta + 0.1), Cue::MusicaDa(C3_ACCORDO, 0.8));
    } else if let (Some(t0), Some("C5")) = (d.musica, d.brano.as_deref()) {
        // «Due lettere»: solo l'ultimo pezzo, che finisce con la scena
        let ritardo = (t0 + (C5_FINE - C5_DA) + 0.4 - d.durata).max(0.0);
        p(t0, Cue::MusicaDa((C5_DA + ritardo).min(C5_FINE - 6.0), 2.0));
    } else if let (Some(t0), Some("C4")) = (d.musica, d.brano.as_deref()) {
        // «Doppio fondo»: una copia sola, che non si risolve; se quando la teca va nel nero suona ancora, se ne va con lei
        p(t0, Cue::Musica(0.5));
        let [via, muta] = d.congeda.unwrap_or([d.durata - 4.6, d.durata - 0.6]);
        p(via.max(t0 + 1.0), Cue::MusicaEsce((muta - via).max(0.5)));
    } else if let Some(t0) = d.musica {
        p(t0, Cue::Musica(4.0));
        // l'ultima copia parte quando serve perché il file finisca con la scena; fra l'entrata e lei, tante copie
        // quante ne servono perché ognuna lasci il posto prima di calare
        let ultima = d.durata - CODA - (BRANO_DURA - DA_CAPO_DA);
        if ultima - t0 >= MIN_PER_RICOMINCIARE {
            let tiene = BRANO_PIENO - DA_CAPO_DA - INCROCIO;
            let n = ((ultima - t0) / tiene).ceil().max(1.0) as usize;
            for k in 1..=n {
                p(t0 + (ultima - t0) * k as f32 / n as f32, Cue::MusicaDaCapo(INCROCIO));
            }
        }
        if let Some([a, b]) = d.sale {
            if b - a > SALE_IN + SCENDE_IN {
                p(a, Cue::Livello(SALE, SALE_IN));
                p(b - SCENDE_IN, Cue::Livello(0.0, SCENDE_IN));
            }
        }
        p((d.durata - 4.6).max(t0 + 1.0), Cue::MusicaEsce(4.0));
    }
    p((d.durata - 1.2).max(0.0), Cue::Fine(1.2));
    c.sort_by(|a, b| a.0.total_cmp(&b.0));

    // ---- da un secondo che non è l'inizio (chi guarda è saltato alla riga del registro): quello che c'era prima
    // non suona, ma quello che a quel punto è acceso si riaccende subito
    if d.da > 0.0 {
        let (prima, dopo): (Vec<(f32, Cue)>, Vec<(f32, Cue)>) = c.into_iter().partition(|(t, _)| *t < d.da);
        let ultimo = |f: &dyn Fn(&Cue) -> bool| prima.iter().rev().map(|(_, q)| *q).find(|q| f(q));
        let mut ora: Vec<(f32, Cue)> = Vec::new();
        if let Some(Cue::Vent(l, _)) = ultimo(&|q| matches!(q, Cue::Vent(..))) {
            if l > SPENTO {
                ora.push((d.da, Cue::Vent(l, 0.6)));
            }
        }
        if let Some(Cue::Re(l, a, _)) = ultimo(&|q| matches!(q, Cue::Re(..))) {
            if l > SPENTO {
                ora.push((d.da, Cue::Re(l, a, 0.8)));
            }
        }
        if let Some(Cue::Brusio(l, s, _)) = ultimo(&|q| matches!(q, Cue::Brusio(..))) {
            ora.push((d.da, Cue::Brusio(l, s, 0.8)));
        }
        let uscita = prima.iter().any(|(_, q)| matches!(q, Cue::MusicaEsce(_)));
        if uscita {
            // a quel punto la musica se n'è già andata: se sta ancora suonando (si salta da prima), se ne va adesso
            ora.push((d.da, Cue::MusicaEsce(1.2)));
        } else if prima.iter().any(|(_, q)| matches!(q, Cue::Musica(_) | Cue::MusicaDaCapo(_) | Cue::MusicaDa(..))) {
            ora.push((d.da, Cue::MusicaRipresa));
            if let Some(Cue::Livello(l, _)) = ultimo(&|q| matches!(q, Cue::Livello(..))) {
                ora.push((d.da, Cue::Livello(l, 0.8)));
            } else {
                ora.push((d.da, Cue::Livello(0.0, 0.8)));
            }
        }
        // dopo il salto la musica non ricomincia più: quella che suona arriva alla fine, ed esce con la scena (l'accordo
        // finale di «La stiva piena» invece è ancora da sentire)
        let accordo = d.chiude.is_some() || d.brano.as_deref() == Some("C5");
        ora.extend(dopo.into_iter().filter(|(_, q)| !matches!(q, Cue::MusicaDaCapo(_)) && (accordo || !matches!(q, Cue::MusicaDa(..)))));
        c = ora;
    }
    c
}

/// Un campione della scena: le tre uscite, ognuna stereo, ognuna per il suo cursore.
#[derive(Clone, Copy, Debug, Default)]
pub struct Uscita {
    /// i suoni della nave: il cursore degli effetti
    pub suoni: (f32, f32),
    /// la musica, da file: il cursore della musica, al livello dei file
    pub musica: (f32, f32),
    /// la voce di William: il cursore del parlato
    pub voce: (f32, f32),
}

pub struct Finale {
    sr: f32,
    dt: f32,
    caso: Caso,
    attiva: bool,
    t: f32,
    cue: Vec<(f32, Cue)>,
    prossimo: usize,
    vent: Ventilazione,
    re: Re,
    /// «Due lettere»: la ventola della tuta e il fiato, nel casco (con i due picchi della voce del casco)
    ventola: Ventola,
    fiato: Fiato,
    fiato_g: Scorrevole,
    casco: [Biquad; 2],
    brusio: Brusio,
    brusio_g: Scorrevole,
    /// il brusio passa per due strade, aperta e sorda; quanto della seconda (0–1)
    brusio_sordo: Scorrevole,
    brusio_filtri: [Biquad; 3],
    colpi: Vec<Colpo>,
    /// le frasi di William e la musica: due lettori, perché vanno su due cursori
    voce: Lettore,
    musica: Lettore,
    /// quale musica suona questa scena
    brano: Pezzo,
    /// il livello della musica sopra quello che ha sotto la voce (lineare)
    liv: Scorrevole,
    /// il volume di tutta la scena (l'avvio e l'uscita)
    master: Scorrevole,
}

impl Finale {
    pub fn nuovo(sr: f32, seme: u64) -> Self {
        Finale {
            sr,
            dt: 1.0 / sr,
            caso: Caso::nuovo(seme ^ 0xF1A_A1E),
            attiva: false,
            t: 0.0,
            cue: Vec::new(),
            prossimo: 0,
            vent: Ventilazione::nuova(sr, seme ^ 0x7E27),
            re: Re::nuovo(sr, seme ^ 0x2E),
            ventola: Ventola::nuova(sr, seme ^ 0x7E0),
            fiato: Fiato::nuovo(sr, seme ^ 0xF1A7),
            fiato_g: Scorrevole::nuovo(1.0),
            casco: [Biquad::picco(700.0, 1.2, 4.0, sr), Biquad::picco(1500.0, 2.0, 3.0, sr)],
            brusio: Brusio::nuovo(sr, seme ^ 0xB005),
            brusio_g: Scorrevole::nuovo(0.0),
            brusio_sordo: Scorrevole::nuovo(0.0),
            brusio_filtri: [Biquad::passaalto(150.0, 0.7, sr), Biquad::passabasso(TAGLIO_BRUSIO.0, 0.7, sr), Biquad::passabasso(TAGLIO_BRUSIO.1, 0.7, sr)],
            colpi: Vec::with_capacity(MAX_COLPI),
            voce: Lettore::nuovo(sr),
            musica: Lettore::nuovo(sr),
            brano: Pezzo::C1,
            liv: Scorrevole::nuovo(1.0),
            master: Scorrevole::nuovo(0.0),
        }
    }

    /// Dove stanno i file (la cartella della musica). Va chiamata fuori dal thread audio.
    pub fn con_cartella(&mut self, cartella: PathBuf) {
        let frasi = (0..VOCI_FP.len()).map(|i| Pezzo::Fp(i as u8)).chain(REGISTRI_FP.iter().map(|(_, p)| *p));
        self.voce.biblioteca = Some(Biblioteca::nuova_con(cartella.clone(), frasi));
        self.musica.biblioteca = Some(Biblioteca::nuova_con(cartella, [Pezzo::C1, Pezzo::C2, Pezzo::C3, Pezzo::C4, Pezzo::C5].into_iter()));
    }

    pub fn attiva(&self) -> bool {
        self.attiva
    }

    /// La scena comincia, o salta avanti (`da`): la partitura si ricava dai momenti, e i file che servono
    /// cominciano a decodificarsi (la prima frase arriva dopo un paio di secondi, la musica dopo un minuto).
    pub fn avvia(&mut self, d: &DatiFinale) {
        let sr = self.sr;
        let salto = self.attiva && d.da > 0.0;
        self.cue = partitura(d);
        self.prossimo = 0;
        self.t = d.da.max(0.0);
        self.attiva = true;
        self.colpi.clear();
        self.vent.g.verso(0.0, 0.3, sr);
        self.re.g.verso(0.0, 0.3, sr);
        self.brusio_g.verso(0.0, 0.3, sr);
        if !salto {
            self.ventola.g.verso(0.0, 0.0, sr);
            self.ventola.giri.verso(1.0, 0.0, sr);
            self.fiato.acceso = false;
            self.fiato.riprendi();
            self.fiato_g = Scorrevole::nuovo(1.0);
        } else {
            // dopo il salto (alla chiusa) lui non respira più, e la ventola è ferma: anche il respiro cominciato sfuma, se
            // no si sentiva ancora sulla nave vista da fuori (revisione 44, MUS-6)
            self.ventola.g.verso(0.0, 0.3, sr);
            self.fiato.acceso = false;
            self.fiato_g.verso(0.0, 0.3, sr);
        }
        // la frase che si stava dicendo tace: dopo un salto non si riprende a metà
        self.voce.tace(0.15);
        if !salto {
            self.musica.tace(0.05);
            self.liv.v = 1.0;
            self.liv.verso(1.0, 0.0, sr);
        }
        for v in &d.voci {
            if let Some(p) = Pezzo::del_finale(&v.sigla) {
                self.voce.precarica(p);
            }
        }
        self.brano = match d.brano.as_deref() {
            Some("C2") => Pezzo::C2,
            Some("C3") => Pezzo::C3,
            Some("C4") => Pezzo::C4,
            Some("C5") => Pezzo::C5,
            _ => Pezzo::C1,
        };
        if d.musica.is_some() {
            self.musica.precarica(self.brano);
        }
        self.master.verso(1.0, 0.3, sr);
    }

    /// La scena finisce (o si salta ai titoli): sfuma e smette.
    pub fn ferma(&mut self, secondi: f32) {
        if !self.attiva {
            return;
        }
        self.cue.clear();
        self.prossimo = 0;
        self.esegui(Cue::Fine(secondi));
    }

    fn musica_da(&self, da: f32, entra: f32) -> Richiesta {
        Richiesta { pezzo: self.brano, da, a: None, entra, dopo: Dopo::Niente, incrocio: 0.0, esce: 0.0, livello: LIV_MUSICA_SOTTO }
    }

    fn esegui(&mut self, c: Cue) {
        let sr = self.sr;
        match c {
            Cue::Voce(pezzo) => self.voce.avvia(Richiesta { pezzo, da: 0.0, a: None, entra: 0.02, dopo: Dopo::Niente, incrocio: 0.0, esce: 0.0, livello: LIV_VOCE }),
            Cue::Musica(entra) => {
                let r = self.musica_da(0.0, entra);
                self.musica.avvia(r);
            }
            // la copia che suonava esce nello stesso tempo in cui la nuova entra: `avvia` da solo non la fermerebbe
            Cue::MusicaDaCapo(incrocio) => {
                self.musica.tace(incrocio);
                let r = self.musica_da(DA_CAPO_DA, incrocio);
                self.musica.avvia(r);
            }
            Cue::MusicaDa(da, entra) => {
                self.musica.tace(entra);
                let r = self.musica_da(da, entra);
                self.musica.avvia(r);
            }
            Cue::MusicaRipresa => {
                if !self.musica.vivo() {
                    let r = self.musica_da(DA_CAPO_DA, 2.5);
                    self.musica.avvia(r);
                }
            }
            Cue::Livello(liv, s) => self.liv.verso(db(liv), s, sr),
            Cue::MusicaEsce(s) => self.musica.tace(s),
            Cue::Vent(liv, s) => self.vent.g.verso(lin(liv), s, sr),
            Cue::Re(liv, alti, s) => {
                self.re.g.verso(lin(liv) * NORM_RE, s, sr);
                self.re.alti.verso(alti, s, sr);
            }
            Cue::Brusio(liv, sordo, s) => {
                if liv > SPENTO {
                    self.brusio.quanti.verso(VOCI_DEL_BRUSIO, s, sr);
                    self.brusio.guadagno.verso(1.0, 0.05, sr);
                    // se tace già, il taglio è subito quello del posto
                    self.brusio_sordo.verso(sordo, if self.brusio_g.v < 1e-5 { 0.0 } else { s }, sr);
                }
                self.brusio_g.verso(lin(liv), s, sr);
            }
            Cue::Tic(chiaro, liv, posto) => self.colpo(colpi::tic(chiaro, sr), liv, posto, 0.0),
            Cue::Rele(liv, posto) => {
                let c = colpi::rele(true, &mut self.caso, sr);
                self.colpo(c, liv, posto, 0.0);
            }
            Cue::Portello => {
                // gli stessi corpi del rientro nel gioco: il metallo del portello, e l'aria della guarnizione
                let c = colpi::arpione(&mut self.caso, sr);
                self.colpo(c, -20.0, 0.0, 0.0);
                let s = colpi::sibilo(1.1, &mut self.caso, sr);
                self.colpo(s, -27.0, 0.0, 0.22);
            }
            Cue::Fermo(posto) => {
                let c = colpi::scatto(&mut self.caso, sr);
                self.colpo(c, -19.0, posto, 0.0);
            }
            Cue::ColpoDAria => self.colpo(colpi::colpo_d_aria(sr), -14.0, 0.0, 0.0),
            Cue::Spinta => {
                let c = colpi::spinta(&mut self.caso, sr);
                self.colpo(c, -12.0, 0.0, 0.0);
            }
            Cue::Scorre(s) => {
                let c = colpi::cassetto(s, &mut self.caso, sr);
                self.colpo(c, -24.0, 0.0, 0.0);
            }
            Cue::Chiuso => {
                // i corpi che ci sono già: il tonfo corto della lamiera, e la chiusura della valigetta
                let l = colpi::stivale(true, &mut self.caso, sr);
                self.colpo(l, -13.0, 0.0, 0.0);
                let c = colpi::chiusura(&mut self.caso, sr);
                self.colpo(c, -15.0, 0.0, 0.012);
            }
            Cue::Ventola(s) => self.ventola.g.verso(db(LIV_VENTOLA), s, sr),
            // come nel gioco, «il visore non ha più niente da dirmi»
            Cue::VentolaFerma => {
                self.ventola.giri.verso(0.15, 5.0, sr);
                self.ventola.g.verso(0.0, 6.0, sr);
            }
            Cue::Respiro => {
                self.fiato.aria = 0.0;
                self.fiato.acceso = true;
            }
            Cue::Ultimi => self.fiato.ultimi(),
            Cue::Trema => {
                let c = colpi::crollo(&mut self.caso, sr);
                self.colpo(c, LIV_TREMA, 0.0, 0.0);
            }
            Cue::Muove => self.colpo(colpi::salita(28.0, 18.0, 6.0, 0.3, sr), LIV_MUOVE, 0.0, 0.0),
            Cue::Fine(s) => {
                self.ventola.g.verso(0.0, s.min(0.6), sr);
                self.fiato.acceso = false;
                self.vent.g.verso(0.0, s, sr);
                self.re.g.verso(0.0, s, sr);
                self.brusio_g.verso(0.0, s, sr);
                self.voce.tace(s);
                self.musica.tace(s);
                self.master.verso(0.0, s.max(0.05), sr);
            }
        }
    }

    fn colpo(&mut self, c: Corpo, liv: f32, posto: f32, ritardo: f32) {
        if self.colpi.len() < MAX_COLPI {
            self.colpi.push(Colpo::nuovo(c, Bus::Esterno, liv, posto, ritardo, self.sr));
        }
    }

    /// Il mondo è fermo e muto: le frasi e la musica decodificate lasciano la memoria.
    pub fn sgombra(&mut self) {
        self.voce.sgombra();
        self.musica.sgombra();
    }

    /// Fa andare il tempo della scena (a ogni blocco).
    pub fn passo(&mut self, dt: f32) {
        if !self.attiva {
            return;
        }
        self.t += dt;
        while self.prossimo < self.cue.len() && self.cue[self.prossimo].0 <= self.t {
            let c = self.cue[self.prossimo].1;
            self.prossimo += 1;
            self.esegui(c);
        }
        self.voce.passo(dt);
        self.musica.passo(dt);
        // finita: la partitura è esaurita, il volume è a zero
        if self.prossimo >= self.cue.len() && self.master.v < 1e-4 && self.master.meta() == 0.0 {
            self.attiva = false;
            self.colpi.clear();
            self.voce.tace(0.02);
            self.musica.tace(0.02);
        }
    }

    /// Un campione: le tre uscite, stereo.
    #[inline]
    pub fn campione(&mut self) -> Uscita {
        if !self.attiva {
            return Uscita::default();
        }
        let g = self.master.passo();
        let mut l = 0.0f32;
        let mut r = 0.0f32;
        // l'aria della nave
        if self.vent.g.v > 1e-6 || self.vent.g.meta() > 0.0 {
            let (vl, vr) = self.vent.campione();
            l += vl;
            r += vr;
        }
        // la ventola della tuta e il fiato, al centro, nel casco
        let k = self.ventola.campione() + self.fiato.campione() * db(LIV_FIATO) * self.fiato_g.passo();
        if k != 0.0 {
            let k = self.casco[0].elabora(k, 0);
            let k = self.casco[1].elabora(k, 0);
            l += k;
            r += k;
        }
        // il re del reattore
        if self.re.g.v > 1e-6 || self.re.g.meta() > 0.0 {
            let (rl, rr) = self.re.campione(self.dt as f64);
            l += rl;
            r += rr;
        }
        // il brusio del risuonatore
        let bg = self.brusio_g.passo();
        if bg > 1e-6 {
            let sordo = self.brusio_sordo.passo();
            let (bl, br) = self.brusio.campione();
            for (lato, (x, uscita)) in [(bl, &mut l), (br, &mut r)].into_iter().enumerate() {
                let x = self.brusio_filtri[0].elabora(x, lato);
                let aperto = self.brusio_filtri[1].elabora(x, lato);
                let chiuso = self.brusio_filtri[2].elabora(x, lato);
                *uscita += (aperto * (1.0 - sordo) + chiuso * sordo) * bg;
            }
        }
        // i colpi
        let mut k = 0;
        while k < self.colpi.len() {
            match self.colpi[k].campione(&mut self.caso) {
                Some((a, b)) => {
                    l += a;
                    r += b;
                    k += 1;
                }
                None => {
                    self.colpi.swap_remove(k);
                }
            }
        }
        let liv = self.liv.passo();
        let (ml, mr) = self.musica.campione();
        let (pl, pr) = self.voce.campione();
        Uscita { suoni: (l * g, r * g), musica: (ml * liv * g, mr * liv * g), voce: (pl * g, pr * g) }
    }
}

fn lin(x: f32) -> f32 {
    if x <= -100.0 {
        0.0
    } else {
        db(x)
    }
}

#[cfg(test)]
mod prove {
    use super::*;

    /// I momenti di «Vivi» con la voce, come li manda la pagina (non gli stessi di regia.ts: le prove non devono
    /// seguire ogni ritocco).
    fn momenti_di_prova() -> DatiFinale {
        let json = r#"{"durata": 211.7,
            "voci": [{"sigla": "R1", "t": 2.4}, {"sigla": "R2", "t": 6.9}, {"sigla": "R4", "t": 19.2}, {"sigla": "R5", "t": 27.7},
                     {"sigla": "V1", "t": 72.5}, {"sigla": "V15", "t": 165.7}, {"sigla": "V16", "t": 191.2}],
            "portello": 0.5, "fermi": [6.28, 6.6], "casco": 8.26, "re": null,
            "aria": [{"da": 11.2, "a": 21.6, "entra": 1.2, "esce": 2.6}, {"da": 26.2, "a": 43.8, "entra": 3.5, "esce": 0.08}],
            "tic": [36.6, 39.6, 42.6], "musica": 70.3, "sale": [173.7, 189.0], "rele": [156.3, 158.1], "spinta": 160.5}"#;
        serde_json::from_str(json).expect("i momenti di prova sono scritti male")
    }

    fn quando(p: &[(f32, Cue)], f: &dyn Fn(&Cue) -> bool) -> Vec<f32> {
        p.iter().filter(|(_, c)| f(c)).map(|(t, _)| *t).collect()
    }

    #[test]
    fn la_stiva_piena_ha_il_brusio_e_il_suo_accordo_anche_dopo_un_salto() {
        let json = r#"{"durata": 150.0, "brano": "C3", "musica": 60.0, "congeda": [92.0, 96.0], "chiude": 139.0,
            "brusio": [{"t": 52.0, "livello": -19.0, "sordo": 0.15, "in": 5.0}, {"t": 62.0, "livello": -13.0, "sordo": 0.0, "in": 2.5},
                       {"t": 66.0, "livello": -120.0, "sordo": 1.0, "in": 3.0}, {"t": 118.0, "livello": -23.0, "sordo": 1.0, "in": 2.5},
                       {"t": 139.0, "livello": -120.0, "sordo": 1.0, "in": 3.0}]}"#;
        let mut d: DatiFinale = serde_json::from_str(json).expect("i momenti di prova sono scritti male");
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Brusio(..))).len(), 5);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Musica(_))), vec![60.0], "una copia sola");
        assert!(quando(&p, &|c| matches!(c, Cue::MusicaDaCapo(_))).is_empty());
        assert_eq!(quando(&p, &|c| *c == Cue::MusicaDa(C3_ACCORDO, 0.8)), vec![139.0]);
        // il brusio si sente davvero, e tace quando deve
        let mut f = Finale::nuovo(48000.0, 7);
        f.avvia(&d);
        let mut livello = |da: f32, a: f32| {
            let mut somma = 0.0f64;
            let mut n = 0u32;
            while f.t < a {
                f.passo(64.0 / 48000.0);
                for _ in 0..64 {
                    let u = f.campione().suoni;
                    if f.t >= da {
                        somma += (u.0 * u.0 + u.1 * u.1) as f64 / 2.0;
                        n += 1;
                    }
                }
            }
            10.0 * ((somma / n.max(1) as f64) + 1e-12).log10()
        };
        let (prima, pieno, dopo) = (livello(48.0, 51.5), livello(64.6, 66.0), livello(72.0, 75.0));
        assert!(prima < -100.0 && dopo < -100.0, "il brusio si sente dove non c'è: {prima:.1}, {dopo:.1}");
        assert!((-42.0..-30.0).contains(&pieno), "il brusio pieno è a {pieno:.1} dBFS");
        // chi salta alla riga del registro ritrova il brusio lontano, e l'accordo alla fine
        d.da = 120.0;
        let p = partitura(&d);
        assert!(p.contains(&(120.0, Cue::Brusio(-23.0, 1.0, 0.8))));
        assert_eq!(quando(&p, &|c| matches!(c, Cue::MusicaDa(..))), vec![139.0]);
        assert!(quando(&p, &|c| matches!(c, Cue::MusicaRipresa)).is_empty());
    }

    #[test]
    fn doppio_fondo_ha_una_musica_sola_e_il_cassetto_che_si_chiude() {
        let json = r#"{"durata": 170.9, "brano": "C4", "musica": 90.2, "congeda": [139.7, 142.7], "cassetto": [107.7, 110.9]}"#;
        let mut d: DatiFinale = serde_json::from_str(json).expect("i momenti di prova sono scritti male");
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Musica(_))), vec![90.2], "una copia sola");
        assert!(quando(&p, &|c| matches!(c, Cue::MusicaDaCapo(_) | Cue::MusicaDa(..))).is_empty());
        assert_eq!(quando(&p, &|c| matches!(c, Cue::MusicaEsce(_))), vec![139.7]);
        let mut f = Finale::nuovo(48000.0, 7);
        f.avvia(&d);
        let mut picco = |da: f32, a: f32| {
            let mut alto = 0.0f32;
            while f.t < a {
                f.passo(64.0 / 48000.0);
                for _ in 0..64 {
                    let u = f.campione().suoni;
                    if f.t >= da {
                        alto = alto.max(u.0.abs()).max(u.1.abs());
                    }
                }
            }
            20.0 * (alto + 1e-9).log10()
        };
        let (prima, scorre, chiuso, dopo) = (picco(100.0, 107.5), picco(108.5, 110.6), picco(110.8, 111.2), picco(114.0, 116.0));
        println!("il cassetto: scorre {scorre:.1}, si chiude {chiuso:.1} dBFS di picco");
        assert!(prima < -100.0 && dopo < -80.0, "si sente dove non c'è: {prima:.1}, {dopo:.1}");
        assert!((-36.0..-18.0).contains(&scorre) && (-26.0..-10.0).contains(&chiuso) && chiuso > scorre, "scorre a {scorre:.1}, si chiude a {chiuso:.1}");
        // chi salta alla riga del registro non sente la musica ricominciare
        d.da = 143.0;
        let p = partitura(&d);
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::Musica(_) | Cue::MusicaRipresa | Cue::Scorre(_) | Cue::Chiuso)));
    }

    #[test]
    fn due_lettere_ha_la_ventola_che_si_ferma_gli_ultimi_respiri_e_la_nave_che_trema() {
        let json = r#"{"durata": 150.0, "brano": "C5", "musica": 127.7, "ventola": 8.0, "respiro": 0.2, "trema": 100.0, "muove": 103.0, "portello": null}"#;
        let mut d: DatiFinale = serde_json::from_str(json).expect("i momenti di prova sono scritti male");
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| *c == Cue::MusicaDa(C5_DA, 2.0)), vec![127.7], "solo l'ultimo pezzo del brano");
        // in una scena più corta il brano comincia più avanti, e finisce comunque con lei
        let corta: DatiFinale = serde_json::from_str(r#"{"durata": 56.16, "brano": "C5", "musica": 37.66}"#).unwrap();
        let da = partitura(&corta).iter().find_map(|(_, c)| if let Cue::MusicaDa(da, _) = c { Some(*da) } else { None }).unwrap();
        assert!((37.66 + (C5_FINE - da) + 0.4 - 56.16).abs() < 0.01, "da {da}");
        assert!(quando(&p, &|c| matches!(c, Cue::Musica(_) | Cue::MusicaDaCapo(_) | Cue::MusicaEsce(_) | Cue::Portello)).is_empty());
        assert_eq!(quando(&p, &|c| *c == Cue::VentolaFerma), vec![8.0]);
        assert_eq!(quando(&p, &|c| *c == Cue::Ultimi), vec![8.0]);
        assert_eq!(quando(&p, &|c| *c == Cue::Trema), vec![100.0]);
        let mut f = Finale::nuovo(48000.0, 11);
        f.avvia(&d);
        let mut picco = |da: f32, a: f32| {
            let mut alto = 0.0f32;
            while f.t < a {
                f.passo(64.0 / 48000.0);
                for _ in 0..64 {
                    let u = f.campione().suoni;
                    if f.t >= da {
                        alto = alto.max(u.0.abs()).max(u.1.abs());
                    }
                }
            }
            20.0 * (alto + 1e-9).log10()
        };
        let (casco, fermo, rombo) = (picco(3.0, 7.5), picco(60.0, 95.0), picco(100.0, 106.0));
        println!("«Due lettere»: nel casco {casco:.1}, dopo gli ultimi respiri {fermo:.1}, il rombo {rombo:.1} dBFS di picco");
        assert!((-40.0..-8.0).contains(&casco), "la ventola e il fiato a {casco:.1}");
        assert!(fermo < -90.0, "dopo gli ultimi respiri si sente ancora qualcosa: {fermo:.1}");
        assert!((-30.0..-4.0).contains(&rombo), "il rombo a {rombo:.1}");
        // chi salta alla chiusa sente ancora il brano, dal suo pezzo, e non la ventola
        d.da = 95.0;
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| *c == Cue::MusicaDa(C5_DA, 2.0)), vec![127.7]);
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::Ventola(_) | Cue::Respiro | Cue::MusicaRipresa)));
    }

    #[test]
    fn la_partitura_e_in_ordine_e_ogni_momento_ha_il_suo_suono() {
        let d = momenti_di_prova();
        let p = partitura(&d);
        assert!(p.windows(2).all(|w| w[0].0 <= w[1].0), "la partitura non è in ordine");
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Voce(_))).len(), 7, "le frasi della voce");
        assert_eq!(quando(&p, &|c| *c == Cue::Voce(Pezzo::del_finale("R1").unwrap())), vec![2.4], "la prima frase al suo secondo");
        assert_eq!(quando(&p, &|c| *c == Cue::Portello), vec![0.5]);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Fermo(_))).len(), 2, "i due fermi del casco");
        assert_eq!(quando(&p, &|c| *c == Cue::ColpoDAria), vec![8.26]);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Tic(..))).len(), 3, "un tic a giro");
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Rele(..))).len(), 2, "i due relè dei comandi");
        assert_eq!(quando(&p, &|c| *c == Cue::Spinta), vec![160.5]);
        // senza la frase del reattore il re non suona
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::Re(..))), "il re suona senza che il testo lo dica");
        // l'ultima cosa è la fine
        assert!(matches!(p.last(), Some((t, Cue::Fine(_))) if *t > d.durata - 2.0 && *t < d.durata));
    }

    #[test]
    fn fuori_dalla_nave_non_c_e_suono() {
        // 43, §2: dal muso della nave (43,8 s) al pugno (70,3 s) si è fuori; e alla partenza (164,1–189,4)
        let d = momenti_di_prova();
        let p = partitura(&d);
        let nave = |c: &Cue| matches!(c, Cue::Tic(..) | Cue::Rele(..) | Cue::Portello | Cue::Fermo(_) | Cue::ColpoDAria | Cue::Spinta | Cue::Re(..));
        assert!(!p.iter().any(|(t, c)| *t > 43.8 && *t < 70.3 && nave(c)), "un suono della nave nelle riprese da fuori");
        assert!(!p.iter().any(|(t, c)| *t >= 164.1 && *t < 189.4 && nave(c)), "un suono della nave alla partenza");
        // la ventilazione si spegne allo stacco, di colpo, e non torna più
        let vent: Vec<(f32, f32, f32)> = p.iter().filter_map(|(t, c)| if let Cue::Vent(l, s) = c { Some((*t, *l, *s)) } else { None }).collect();
        assert_eq!(vent.len(), 4, "{vent:?}");
        assert!(vent[1].1 <= SPENTO && vent[1].0 < 26.0, "l'aria della stiva non se ne va con il sonno: {vent:?}");
        assert!(vent[3] == (43.8, SPENTO, 0.08), "la ventilazione non si ferma allo stacco: {vent:?}");
    }

    #[test]
    fn la_musica_entra_con_il_pugno_ricomincia_e_finisce_con_la_scena() {
        let d = momenti_di_prova();
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Musica(_))), vec![70.3], "la musica entra con la parte del finale");
        let capo = quando(&p, &|c| matches!(c, Cue::MusicaDaCapo(_)));
        assert!(!capo.is_empty(), "un brano di un minuto non basta a due minuti e venti: deve ricominciare");
        // nessuna copia suona oltre il punto in cui cala da sola prima che la successiva sia entrata
        let mut inizio = (70.3f32, 0.0f32); // (quando è partita, da che secondo del file)
        for t in &capo {
            let nel_file = inizio.1 + (t - inizio.0) + INCROCIO;
            assert!(nel_file <= BRANO_PIENO + 0.5, "a {t:.1} s la copia di prima è già alla coda ({nel_file:.1} s del file)");
            inizio = (*t, DA_CAPO_DA);
        }
        // l'ultima copia finisce il suo file nell'ultimo secondo della scena
        let fine_del_file = inizio.0 + (BRANO_DURA - inizio.1);
        assert!((fine_del_file - (d.durata - CODA)).abs() < 0.05, "il file finisce a {fine_del_file:.1} s, la scena a {:.1}", d.durata);
        // il livello: sale una volta sola, quando la voce ha finito, e torna sotto prima della riga del registro
        let mosse: Vec<(f32, f32)> = p.iter().filter_map(|(t, c)| if let Cue::Livello(l, _) = c { Some((*t, *l)) } else { None }).collect();
        assert_eq!(mosse.len(), 2, "la musica sale e scende a ogni frase: {mosse:?}");
        assert!(mosse[0].1 > 0.0 && mosse[0].0 >= 173.0, "non sale quando la voce ha finito: {mosse:?}");
        assert!(mosse[1].1 == 0.0 && mosse[1].0 + SCENDE_IN <= 189.01, "non è tornata sotto per la riga del registro: {mosse:?}");
        // senza la musica (un finale che non ne ha) non parte niente
        let mut senza = momenti_di_prova();
        senza.musica = None;
        assert!(!partitura(&senza).iter().any(|(_, c)| matches!(c, Cue::Musica(_) | Cue::MusicaDaCapo(_) | Cue::Livello(..) | Cue::MusicaEsce(_))));
    }

    #[test]
    fn saltando_due_lettere_anche_il_respiro_cominciato_tace() {
        // in qualunque momento si salti, sulla nave vista da fuori non si sente più respirare (revisione 44, MUS-6)
        for k in 0..16 {
            let mut d: DatiFinale = serde_json::from_str(r#"{"durata": 150.0, "ventola": 8.0, "respiro": 0.2, "trema": 100.0, "muove": 103.0}"#).unwrap();
            let mut f = Finale::nuovo(48000.0, 11);
            f.avvia(&d);
            let suona = |f: &mut Finale, secondi: f32| {
                let mut alto = 0.0f32;
                for _ in 0..(secondi * 750.0) as usize {
                    f.passo(64.0 / 48000.0);
                    for _ in 0..64 {
                        let u = f.campione().suoni;
                        alto = alto.max(u.0.abs()).max(u.1.abs());
                    }
                }
                20.0 * (alto + 1e-9).log10()
            };
            let prima = suona(&mut f, 1.0 + 0.45 * k as f32);
            assert!(prima > -40.0, "la prova che lo scenario è quello vero: {prima:.1}");
            d.da = 110.0;
            f.avvia(&d);
            suona(&mut f, 0.5);
            let dopo = suona(&mut f, 4.0);
            assert!(dopo < -75.0, "saltando a {:.1} s si sente ancora respirare: {dopo:.1} dBFS", 1.0 + 0.45 * k as f32);
        }
    }

    #[test]
    fn dopo_un_salto_resta_la_musica_e_il_resto_riparte_da_li() {
        let mut d = momenti_di_prova();
        d.da = 189.4;
        let p = partitura(&d);
        assert!(p.iter().all(|(t, _)| *t >= 189.4), "qualcosa di prima del salto suona ancora: {p:?}");
        assert_eq!(quando(&p, &|c| *c == Cue::MusicaRipresa), vec![189.4], "la musica non resta");
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::MusicaDaCapo(_) | Cue::Musica(_))), "dopo il salto la musica ricomincia");
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Voce(_))), vec![191.2], "resta solo la riga del registro");
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::Vent(l, _) if *l > SPENTO)), "la ventilazione torna sotto la pagina");
        // saltando dal nero, prima che la musica sia entrata, entra lì lo stesso (la pagina del registro ha la sua musica)
        assert!(p.iter().any(|(_, c)| matches!(c, Cue::MusicaEsce(_))), "la musica non esce con la scena");
        // un salto dentro la plancia, dove la ventilazione c'è: si riaccende subito
        d.da = 30.0;
        let p = partitura(&d);
        assert!(matches!(p.first(), Some((t, Cue::Vent(l, _))) if *t == 30.0 && *l > SPENTO), "{:?}", p.first());
        assert!(!p.iter().any(|(_, c)| *c == Cue::MusicaRipresa), "la musica non è ancora entrata");
    }

    #[test]
    fn con_la_frase_del_reattore_il_re_suona_nel_nero_e_tace_prima_della_musica() {
        let mut d = momenti_di_prova();
        d.re = Some([19.0, 34.0]);
        let p = partitura(&d);
        let re: Vec<(f32, f32)> = p.iter().filter_map(|(t, c)| if let Cue::Re(l, _, _) = c { Some((*t, *l)) } else { None }).collect();
        assert_eq!(re.len(), 2);
        assert!(re[0].1 > SPENTO && re[1].1 <= SPENTO && re[1].0 < d.musica.unwrap(), "{re:?}");
    }

    /// I momenti di «La prima nota» (`node strumenti/finali/momenti.mjs --finale prima-nota --chiusa carta-stelle`).
    fn prima_nota_di_prova() -> DatiFinale {
        let mut d = momenti_di_prova();
        d.durata = 211.9;
        d.voci = vec![
            VoceDetta { sigla: "V1".into(), t: 72.5 },
            VoceDetta { sigla: "N1".into(), t: 143.8 },
            VoceDetta { sigla: "N2".into(), t: 159.0 },
            VoceDetta { sigla: "N3".into(), t: 167.0 },
            VoceDetta { sigla: "N4".into(), t: 175.3 },
            VoceDetta { sigla: "V16".into(), t: 186.4 },
        ];
        d.rele = vec![134.5, 136.2];
        d.spinta = Some(138.6);
        d.musica = Some(70.25);
        d.sale = None;
        d.brano = Some("C2".into());
        d.accordo = Some(158.5);
        d.congeda = Some([170.0, 177.0]);
        d.canto = Some([144.7, 148.9, 200.8, 205.2]);
        d
    }

    #[test]
    fn la_prima_nota_arriva_sul_re_con_le_due_luci_e_poi_resta_il_reattore() {
        let mut d = prima_nota_di_prova();
        // l'entrata vicina, com'è con la voce, e più lontana, come quando le frasi si leggono
        for musica in [70.25, 63.0, 20.0] {
            d.musica = Some(musica);
            let p = partitura(&d);
            let copie: Vec<(f32, f32)> = p.iter().filter_map(|(t, c)| if let Cue::MusicaDa(da, _) = c { Some((*t, *da)) } else { None }).collect();
            assert_eq!(copie[0].0, musica);
            let (t, da) = *copie.last().unwrap();
            assert!((t + C2_SUL_RE - da - 158.5).abs() < 0.01, "il re non cade con le due luci: {copie:?}");
            // ogni copia lascia il posto prima di finire, e non prima di essere arrivata dove comincia a calare
            for w in copie.windows(2) {
                assert!(w[0].1 >= 0.0 && (w[0].1 + w[1].0 - w[0].0 - C2_PIENO).abs() < 0.01, "{copie:?}");
            }
            assert!(!p.iter().any(|(_, c)| matches!(c, Cue::Musica(_) | Cue::MusicaDaCapo(_))), "suona anche la musica di «Vivi»");
            assert_eq!(quando(&p, &|c| matches!(c, Cue::MusicaEsce(_))), vec![170.0]);
        }
        // saltando alla riga del registro: la musica se ne va, la nota del reattore c'è
        d.da = 184.8;
        let p = partitura(&d);
        assert_eq!(quando(&p, &|c| matches!(c, Cue::MusicaEsce(_))), vec![184.8]);
        assert!(p.iter().any(|(t, c)| *t == 184.8 && matches!(c, Cue::Re(l, _, _) if *l > SPENTO)));
        assert!(!p.iter().any(|(_, c)| matches!(c, Cue::MusicaRipresa | Cue::MusicaDa(..))));
    }

    #[test]
    fn la_prima_nota_suona_dai_file() {
        let (mut f, sr) = con_i_file();
        let d = prima_nota_di_prova();
        f.avvia(&d);
        for _ in 0..600 {
            f.musica.passo(0.0);
            if f.musica.biblioteca.as_ref().is_some_and(|b| b.pronto(Pezzo::C2).is_some()) {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
        let sez = rendi(&mut f, d.durata + 2.0, sr);
        // dall'entrata al congedo nessun buco; poi niente musica, e la nota da sola, forte più o meno come lei
        let mut s = 76.0;
        while s < 168.0 {
            assert!(media(&sez, s, s + 2.0, 1) > -52.0, "un buco nella musica a {s:.0} s ({:.1} dB)", media(&sez, s, s + 2.0, 1));
            s += 2.0;
        }
        assert!(media(&sez, 179.0, 200.0, 1) < -90.0, "la musica non se n'è andata ({:.1} dB)", media(&sez, 179.0, 200.0, 1));
        let (sotto, sola) = (media(&sez, 150.0, 168.0, 0), media(&sez, 179.0, 199.0, 0));
        assert!(sola > sotto + 2.0 && sotto > -60.0, "la nota del reattore: {sotto:.1} dB sotto la musica, {sola:.1} da sola");
        assert!(media(&sez, 207.5, 211.0, 0) < sola - 28.0, "sulle stelle si sente ancora il reattore ({:.1} dB)", media(&sez, 207.5, 211.0, 0));
        assert!(!f.attiva());
    }

    /// I momenti di «Mani vuote» (`node strumenti/finali/momenti.mjs --finale mani-vuote --chiusa carta-stelle`).
    fn mani_vuote_di_prova() -> DatiFinale {
        let mut d = momenti_di_prova();
        d.durata = 148.0;
        d.voci = vec![
            VoceDetta { sigla: "M1".into(), t: 72.7 },
            VoceDetta { sigla: "M9".into(), t: 109.2 },
            VoceDetta { sigla: "M11".into(), t: 124.2 },
        ];
        d.rele = vec![];
        d.spinta = None;
        d.musica = None;
        d.sale = None;
        d.quiete = Some([70.3, 74.3, 136.9, 141.3]);
        d
    }

    #[test]
    fn in_mani_vuote_non_c_e_musica_e_resta_l_aria_della_plancia() {
        let mut d = mani_vuote_di_prova();
        let musica = |c: &Cue| matches!(c, Cue::Musica(_) | Cue::MusicaDa(..) | Cue::MusicaDaCapo(_) | Cue::MusicaRipresa);
        let p = partitura(&d);
        assert!(!p.iter().any(|(_, c)| musica(c)), "suona una musica");
        assert_eq!(quando(&p, &|c| matches!(c, Cue::Voce(_))).len(), 3, "le frasi di «Mani vuote» non sono nella tabella");
        for (nome, acceso, spento) in [
            ("l'aria", quando(&p, &|c| matches!(c, Cue::Vent(l, _) if *l > SPENTO)), quando(&p, &|c| matches!(c, Cue::Vent(l, _) if *l <= SPENTO))),
            ("il reattore", quando(&p, &|c| matches!(c, Cue::Re(l, ..) if *l > SPENTO)), quando(&p, &|c| matches!(c, Cue::Re(l, ..) if *l <= SPENTO))),
        ] {
            assert_eq!((*acceso.last().unwrap(), *spento.last().unwrap()), (70.3, 136.9), "{nome}: {acceso:?} {spento:?}");
        }
        // saltando alla riga del registro, si riaccendono lì tutti e due
        d.da = 122.6;
        let p = partitura(&d);
        assert!(p.iter().any(|(t, c)| *t == 122.6 && matches!(c, Cue::Vent(l, _) if *l > SPENTO)));
        assert!(p.iter().any(|(t, c)| *t == 122.6 && matches!(c, Cue::Re(l, ..) if *l > SPENTO)));
        assert!(!p.iter().any(|(_, c)| musica(c)));
    }

    fn rendi(f: &mut Finale, secondi: f32, sr: f32) -> Vec<(f32, f32, f32, f32)> {
        // (secondo, suoni, musica, voce): la potenza di ogni blocco
        let mut sez = Vec::new();
        let mut t = 0.0f32;
        while t < secondi {
            f.passo(128.0 / sr);
            let (mut s, mut m, mut v) = (0.0f32, 0.0f32, 0.0f32);
            for _ in 0..128 {
                let u = f.campione();
                for x in [u.suoni.0, u.suoni.1, u.musica.0, u.musica.1, u.voce.0, u.voce.1] {
                    assert!(x.is_finite(), "campione non finito a {t:.1} s");
                }
                s += u.suoni.0 * u.suoni.0;
                m += u.musica.0 * u.musica.0;
                v += u.voce.0 * u.voce.0;
            }
            sez.push((t, s / 128.0, m / 128.0, v / 128.0));
            t += 128.0 / sr;
        }
        sez
    }

    fn media(sez: &[(f32, f32, f32, f32)], da: f32, a: f32, k: usize) -> f32 {
        let v: Vec<f32> = sez.iter().filter(|s| s.0 >= da && s.0 < a).map(|s| [s.1, s.2, s.3][k]).collect();
        10.0 * (v.iter().sum::<f32>() / v.len().max(1) as f32 + 1e-20).log10()
    }

    #[test]
    fn la_scena_suona_tace_dove_deve_e_finisce() {
        // senza i file (nessuna cartella): la voce e la musica non ci sono, i suoni della nave sì
        let sr = 24000.0;
        let mut f = Finale::nuovo(sr, 9);
        let d = momenti_di_prova();
        f.avvia(&d);
        let sez = rendi(&mut f, d.durata + 3.0, sr);
        assert!(media(&sez, 0.4, 2.0, 0) > -75.0, "il portello non si sente ({:.1} dB)", media(&sez, 0.4, 2.0, 0));
        assert!(media(&sez, 13.0, 20.0, 0) > -80.0, "l'aria della stiva non si sente ({:.1} dB)", media(&sez, 13.0, 20.0, 0));
        // l'aria se ne va con lui, piano (una coda esponenziale): tre secondi dopo è trenta decibel sotto, cioè niente
        assert!(media(&sez, 24.6, 26.0, 0) < media(&sez, 13.0, 20.0, 0) - 28.0, "nel sonno non c'è silenzio ({:.1} dB)", media(&sez, 24.6, 26.0, 0));
        assert!(media(&sez, 32.0, 43.0, 0) > -80.0, "la plancia è muta ({:.1} dB)", media(&sez, 32.0, 43.0, 0));
        assert!(media(&sez, 45.0, 70.0, 0) < -100.0, "fuori dalla nave si sente qualcosa ({:.1} dB)", media(&sez, 45.0, 70.0, 0));
        assert!(media(&sez, 156.2, 158.0, 0) > -80.0, "i relè dei comandi non si sentono ({:.1} dB)", media(&sez, 156.2, 158.0, 0));
        assert!(media(&sez, 165.0, 189.0, 0) < -100.0, "alla partenza, da fuori, si sente qualcosa ({:.1} dB)", media(&sez, 165.0, 189.0, 0));
        assert!(!f.attiva(), "la scena non è finita");
        assert!(media(&sez, d.durata + 1.0, d.durata + 3.0, 0) < -100.0, "dopo la fine suona ancora");
    }

    #[test]
    fn saltarla_la_spegne_senza_scatti() {
        let sr = 24000.0;
        let mut f = Finale::nuovo(sr, 3);
        f.avvia(&momenti_di_prova());
        let prima = rendi(&mut f, 16.0, sr);
        assert!(media(&prima, 13.0, 16.0, 0) > -80.0);
        f.ferma(0.5);
        let dopo = rendi(&mut f, 2.0, sr);
        assert!(media(&dopo, 1.5, 2.0, 0) < -100.0, "dopo lo stop suona ancora ({:.1} dB)", media(&dopo, 1.5, 2.0, 0));
        assert!(!f.attiva(), "dopo lo stop la scena è ancora attiva");
    }

    /// La cartella dei file veri. La musica dei finali è in git; la voce provvisoria no (è una sintesi di prova), e senza di
    /// lei queste prove uscivano alla prima riga: su GitHub risultavano passate senza aver provato niente (revisione 44,
    /// PRO-3). Dove non c'è, al suo posto una presa vera di William, la stessa per ogni frase, in una cartella che si butta.
    fn con_i_file() -> (Finale, f32) {
        let sr = 24000.0;
        let mut f = Finale::nuovo(sr, 11);
        let vera = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../audio/musica-ia");
        if vera.join("FP").join("FP-R1.mp3").is_file() && std::env::var_os("CI").is_none() {
            f.con_cartella(vera);
            return (f, sr);
        }
        static CARTELLA: std::sync::OnceLock<std::path::PathBuf> = std::sync::OnceLock::new();
        let finta = CARTELLA.get_or_init(|| {
            let dir = std::env::temp_dir().join(format!("relitto-finale-prova-{}", std::process::id()));
            std::fs::create_dir_all(&dir).unwrap();
            for brano in ["C1", "C2"] {
                for file in std::fs::read_dir(vera.join(brano)).expect("manca la musica dei finali").flatten().map(|x| x.path()) {
                    if file.extension().is_some_and(|x| x == "mp3") {
                        std::fs::copy(&file, dir.join(file.file_name().unwrap())).unwrap();
                    }
                }
            }
            for (_, nome) in VOCI_FP {
                std::fs::copy(vera.join("WI").join("WI-CO-007.mp3"), dir.join(nome)).expect("manca la presa CO-007");
            }
            dir
        });
        f.con_cartella(finta.clone());
        (f, sr)
    }

    fn aspetta_i_file(f: &mut Finale, d: &DatiFinale) {
        for _ in 0..600 {
            f.voce.passo(0.0);
            f.musica.passo(0.0);
            let voci = d.voci.iter().all(|v| Pezzo::del_finale(&v.sigla).is_some_and(|p| f.voce.biblioteca.as_ref().is_some_and(|b| b.pronto(p).is_some())));
            if voci && f.musica.biblioteca.as_ref().is_some_and(|b| b.pronto(Pezzo::C1).is_some()) {
                return;
            }
            std::thread::sleep(std::time::Duration::from_millis(50));
        }
    }

    #[test]
    fn la_voce_e_la_musica_suonano_dai_file() {
        let (mut f, sr) = con_i_file();
        let d = momenti_di_prova();
        f.avvia(&d);
        aspetta_i_file(&mut f, &d);
        let sez = rendi(&mut f, d.durata + 2.0, sr);
        assert!(media(&sez, 0.0, 2.3, 2) < -100.0, "la voce parla prima della sua frase ({:.1} dB)", media(&sez, 0.0, 2.3, 2));
        assert!(media(&sez, 2.6, 5.0, 2) > -45.0, "la prima frase non si sente ({:.1} dB)", media(&sez, 2.6, 5.0, 2));
        assert!(media(&sez, 60.0, 70.0, 1) < -100.0, "la musica entra prima del pugno ({:.1} dB)", media(&sez, 60.0, 70.0, 1));
        assert!(media(&sez, 80.0, 100.0, 1) > -50.0, "la musica non entra con il pugno ({:.1} dB)", media(&sez, 80.0, 100.0, 1));
        // sotto la voce sta più bassa di quando la nave se ne va; e in mezzo non ha buchi
        let (sotto, sola) = (media(&sez, 150.0, 170.0, 1), media(&sez, 179.0, 186.0, 1));
        assert!(sola > sotto + 2.5, "la musica non sale quando la voce ha finito ({sola:.1} contro {sotto:.1} dB)");
        let mut s = 76.0;
        while s < d.durata - 8.0 {
            assert!(media(&sez, s, s + 2.0, 1) > -52.0, "un buco nella musica a {s:.0} s ({:.1} dB)", media(&sez, s, s + 2.0, 1));
            s += 2.0;
        }
        assert!(media(&sez, d.durata + 0.5, d.durata + 2.0, 1) < -90.0, "la musica suona oltre la scena");
        assert!(!f.attiva());
    }

    #[test]
    fn saltando_alla_riga_la_voce_tace_e_la_musica_continua() {
        let (mut f, sr) = con_i_file();
        let mut d = momenti_di_prova();
        f.avvia(&d);
        aspetta_i_file(&mut f, &d);
        // fino a metà della frase del pugno: la voce parla, la musica suona
        let prima = rendi(&mut f, 74.0, sr);
        assert!(media(&prima, 72.8, 74.0, 2) > -45.0 && media(&prima, 72.0, 74.0, 1) > -70.0);
        // chi guarda salta: la pagina rimanda i momenti dalla riga del registro
        d.da = 189.4;
        f.avvia(&d);
        let dopo = rendi(&mut f, d.durata - d.da + 2.0, sr);
        assert!(media(&dopo, 0.5, 1.7, 2) < -80.0, "la frase del pugno continua dopo il salto ({:.1} dB)", media(&dopo, 0.5, 1.7, 2));
        assert!(media(&dopo, 2.0, 6.0, 2) > -45.0, "la riga del registro non si sente ({:.1} dB)", media(&dopo, 2.0, 6.0, 2));
        assert!(media(&dopo, 0.0, 10.0, 1) > -55.0, "la musica è caduta al salto ({:.1} dB)", media(&dopo, 0.0, 10.0, 1));
        assert!(!f.attiva(), "dopo il salto la scena non finisce");
    }
}
